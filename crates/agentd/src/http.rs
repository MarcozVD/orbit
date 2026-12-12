//! HTTP surface of `agentd`: `POST /v1/run` (SSE), `POST /v1/chat`, `GET /healthz` and
//! `GET /metrics`.
//!
//! Model routes require a Vercel token. Metrics require a separate token. The body is capped at
//! 1 MiB. Errors go out as `{ "error": "<frase honesta en español>" }` with the right status; no
//! provider body and no key ever reach the caller.

use std::sync::Arc;
use std::time::Duration;

use axum::extract::rejection::JsonRejection;
use axum::extract::{DefaultBodyLimit, FromRequestParts, State};
use axum::http::request::Parts;
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::sse::{Event as SseEvent, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{json, Value};
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;
use tokio_stream::StreamExt;
use tower_http::timeout::TimeoutLayer;

use crate::auth::{AuthError, Principal};
use crate::limits::LimitError;
use crate::orchestrator::{self, ChainError, ChatRequest, Event, RunRequest};
use crate::state::AppState;

/// A verified token, ready to use in a handler.
pub struct Authenticated(pub Principal);

impl FromRequestParts<Arc<AppState>> for Authenticated {
    type Rejection = Response;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &Arc<AppState>,
    ) -> Result<Self, Self::Rejection> {
        let header = parts
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| {
                value
                    .strip_prefix("Bearer ")
                    .or_else(|| value.strip_prefix("bearer "))
            });
        let Some(token) = header else {
            return Err(auth_error(AuthError::Missing));
        };
        match state.verifier.verify(token) {
            Ok(principal) => Ok(Authenticated(principal)),
            Err(error) => Err(auth_error(error)),
        }
    }
}

fn auth_error(error: AuthError) -> Response {
    let status = match error {
        AuthError::Config(_) => StatusCode::INTERNAL_SERVER_ERROR,
        _ => StatusCode::UNAUTHORIZED,
    };
    (status, Json(json!({ "error": error.message() }))).into_response()
}

fn error_response(status: u16, message: &str) -> Response {
    let status = StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    let mut response = (status, Json(json!({ "error": message }))).into_response();
    if status == StatusCode::TOO_MANY_REQUESTS {
        // The quota resets at UTC midnight.
        response.headers_mut().insert(
            header::RETRY_AFTER,
            header::HeaderValue::from_static("3600"),
        );
    }
    response
}

fn chain_error_response(error: ChainError) -> Response {
    let mut response = error_response(error.status(), &error.message());
    if matches!(error, ChainError::Limit(LimitError::Busy)) {
        response
            .headers_mut()
            .insert(header::RETRY_AFTER, header::HeaderValue::from_static("1"));
    }
    response
}

fn body_error(rejection: JsonRejection) -> Response {
    error_response(
        400,
        &format!(
            "La petición no tiene el formato esperado ({}).",
            rejection.body_text()
        ),
    )
}

/// The four routes.
pub fn router(state: Arc<AppState>) -> Router {
    let timeout = Duration::from_secs(state.config.guards.total_timeout_seconds);
    Router::new()
        .route("/healthz", get(healthz))
        .route("/metrics", get(metrics))
        .route("/v1/run", post(run))
        .route("/v1/chat", post(chat))
        .layer(DefaultBodyLimit::max(1_048_576))
        // This bounds reading the request and generating headers. SSE has its own deadline.
        .layer(TimeoutLayer::with_status_code(
            StatusCode::GATEWAY_TIMEOUT,
            timeout,
        ))
        .with_state(state)
}

async fn healthz() -> Json<Value> {
    Json(json!({"status": "ok"}))
}

fn diagnostics(state: &AppState) -> Value {
    let levels = state.router.status();
    let ready = levels.iter().all(|level| level.ready);
    let prompts: Vec<Value> = state
        .prompts
        .report()
        .into_iter()
        .map(|(agent, version, source)| {
            json!({ "agent": agent, "version": version, "source": source })
        })
        .collect();
    let missing: Vec<&str> = levels
        .iter()
        .filter(|level| !level.ready)
        .map(|level| level.level)
        .collect();
    json!({
        "ready": ready,
        "missing_levels": missing,
        "models": levels,
        "prompts": prompts,
        "limits": {
            "global_day_spend_cap_usd": state.quotas.global_cap_usd(),
            "spent_today_usd": state.quotas.spent_today(),
        },
        "cache_entries": state.cache.len(),
    })
}

/// Counters for `apps/cloud`, guarded by its own token so the agent token cannot read them.
async fn metrics(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    let Some(env_name) = state.config.metrics_token_env.as_deref() else {
        return error_response(404, "Las métricas no están configuradas en este servidor.");
    };
    let expected = match std::env::var(env_name) {
        Ok(value) if value.trim().chars().count() >= 32 => value,
        _ => return error_response(503, "Las métricas no están disponibles ahora mismo."),
    };
    let provided = headers
        .get("x-metrics-token")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    if !constant_time_eq(provided.as_bytes(), expected.as_bytes()) {
        return error_response(401, "Falta el token de métricas.");
    }
    Json(json!({
        "metrics": state.recorder.metrics().snapshot(),
        "diagnostics": diagnostics(&state),
        "today": {
            "spent_usd": state.quotas.spent_today(),
            "cap_usd": state.quotas.global_cap_usd(),
            "tokens": state.quotas.global_tokens_today(),
            "cap_tokens": state.quotas.global_tokens_cap(),
        },
    }))
    .into_response()
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    use subtle::ConstantTimeEq;
    left.len() == right.len() && bool::from(left.ct_eq(right))
}

/// `POST /v1/run`: streams the chain as SSE, ending with the proposed actions.
async fn run(
    State(state): State<Arc<AppState>>,
    Authenticated(principal): Authenticated,
    body: Result<Json<RunRequest>, JsonRejection>,
) -> Response {
    let Json(request) = match body {
        Ok(body) => body,
        Err(rejection) => return body_error(rejection),
    };
    // Plan and input are checked before the stream opens: a wrong plan or an oversized document
    // gets a plain 4xx, not a 200 with an error event.
    let admission = match orchestrator::check_run(&state, &principal, &request) {
        Ok(admission) => admission,
        Err(error) => return chain_error_response(error),
    };
    let (sender, receiver) = mpsc::channel::<Event>(orchestrator::RUN_EVENT_CAPACITY);
    tokio::spawn(async move {
        // The final or error event is sent by `run_chain`; dropping the sender ends the stream.
        let _ = orchestrator::run_chain(state, principal, request, sender, admission).await;
    });
    event_stream(receiver)
}

fn event_stream(receiver: mpsc::Receiver<Event>) -> Response {
    let stream =
        ReceiverStream::new(receiver).map(|event| match SseEvent::default().json_data(event) {
            Ok(event) => Ok::<_, std::convert::Infallible>(event),
            Err(_) => Ok(SseEvent::default().event("error").data(
                "{\"type\":\"error\",\"message\":\"No se pudo enviar el evento.\",\"status\":500}",
            )),
        });
    Sse::new(stream)
        .keep_alive(KeepAlive::new().interval(std::time::Duration::from_secs(15)))
        .into_response()
}

/// `POST /v1/chat`: one round with the Conversador.
async fn chat(
    State(state): State<Arc<AppState>>,
    Authenticated(principal): Authenticated,
    headers: HeaderMap,
    body: Result<Json<ChatRequest>, JsonRejection>,
) -> Response {
    let Json(request) = match body {
        Ok(body) => body,
        Err(rejection) => return body_error(rejection),
    };
    if headers
        .get(header::ACCEPT)
        .is_some_and(|value| value == "text/event-stream")
    {
        let (sender, receiver) = mpsc::channel::<Event>(orchestrator::RUN_EVENT_CAPACITY);
        tokio::spawn(async move {
            let started = std::time::Instant::now();
            let outcome = tokio::select! {
                biased;
                _ = sender.closed() => return,
                outcome = orchestrator::run_chat_with_events(state, principal, request, Some(&sender)) => outcome,
            };
            let event = match outcome {
                Ok(outcome) => Event::Final(orchestrator::FinalEvent {
                    request_id: crate::observability::request_id(),
                    result: json!({ "respuesta": outcome.reply }),
                    actions: Vec::new(),
                    tokens_in: outcome.tokens_in,
                    tokens_out: outcome.tokens_out,
                    cost_usd: outcome.cost_usd,
                    cached_steps: u8::from(outcome.cached),
                    ms: started.elapsed().as_millis() as u64,
                }),
                Err(error) => Event::Error {
                    status: error.status(),
                    message: error.message(),
                },
            };
            let _ = sender.try_send(event);
        });
        return event_stream(receiver);
    }
    match orchestrator::run_chat(state, principal, request).await {
        Ok(outcome) => Json(outcome).into_response(),
        Err(error) => chain_error_response(error),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::Verifier;
    use crate::config::Config;
    use crate::router::test_support::{answer, ScriptedProvider};
    use crate::router::{Level, Router as ModelRouter, Slot};
    use axum::body::Body;
    use axum::http::Request;
    use http_body_util::BodyExt;
    use jsonwebtoken::{encode, Algorithm, EncodingKey, Header};
    use llm::{BoxFuture, LlmError, LlmProvider};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::sync::Notify;
    use tower::ServiceExt;

    const SECRET: &[u8] = b"a-test-secret-with-at-least-32-bytes!";

    fn state(provider: Arc<dyn LlmProvider>, config: Config) -> Arc<AppState> {
        let router = ModelRouter::from_slots([
            (
                Level::Fast,
                vec![Slot::new(provider.clone(), "mock", "fast")],
            ),
            (
                Level::Medium,
                vec![Slot::new(provider.clone(), "mock", "medium")],
            ),
            (
                Level::Long,
                vec![Slot::new(provider.clone(), "mock", "long")],
            ),
            (
                Level::Strong,
                vec![Slot::new(provider.clone(), "mock", "strong")],
            ),
        ]);
        Arc::new(AppState::from_parts(
            config,
            router,
            Verifier::hs256(SECRET, "orbit", "agentd"),
        ))
    }

    fn token(plan: &str) -> String {
        let claims = json!({
            "sub": "user-1",
            "plan": plan,
            "exp": chrono::Utc::now().timestamp() + 600,
            "iat": chrono::Utc::now().timestamp(),
            "iss": "orbit",
            "aud": "agentd",
        });
        encode(
            &Header::new(Algorithm::HS256),
            &claims,
            &EncodingKey::from_secret(SECRET),
        )
        .expect("token")
    }

    fn post(path: &str, body: Value, bearer: Option<&str>) -> Request<Body> {
        let mut builder = Request::builder()
            .method("POST")
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json");
        if let Some(bearer) = bearer {
            builder = builder.header(header::AUTHORIZATION, format!("Bearer {bearer}"));
        }
        builder.body(Body::from(body.to_string())).expect("request")
    }

    async fn send(app: axum::Router, request: Request<Body>) -> (StatusCode, HeaderMap, String) {
        let response = app.oneshot(request).await.expect("response");
        let status = response.status();
        let headers = response.headers().clone();
        let bytes = response
            .into_body()
            .collect()
            .await
            .expect("body")
            .to_bytes();
        (status, headers, String::from_utf8_lossy(&bytes).to_string())
    }

    #[derive(Default)]
    struct PendingProvider {
        started: Notify,
        dropped: Notify,
    }

    struct DropSignal<'a>(&'a Notify);

    impl Drop for DropSignal<'_> {
        fn drop(&mut self) {
            self.0.notify_one();
        }
    }

    impl LlmProvider for PendingProvider {
        fn chat(&self, request: llm::ChatRequest) -> BoxFuture<'_, Result<Value, LlmError>> {
            Box::pin(async move {
                assert_eq!(request.max_tokens, Some(1_500));
                let _signal = DropSignal(&self.dropped);
                self.started.notify_one();
                std::future::pending().await
            })
        }

        fn transcribe(&self, _: llm::AudioInput) -> BoxFuture<'_, Result<String, LlmError>> {
            Box::pin(async { unreachable!() })
        }

        fn probe(&self) -> BoxFuture<'_, Result<(), LlmError>> {
            Box::pin(async { unreachable!() })
        }

        fn has_key(&self) -> bool {
            true
        }
    }

    fn chain_answers() -> Vec<Result<Value, llm::LlmError>> {
        vec![
            Ok(answer("{\"hechos\":[],\"fechas\":[],\"citas\":[]}")),
            Ok(answer(
                "{\"resumen\":\"ok\",\"puntos_clave\":[],\"riesgos\":[]}",
            )),
            Ok(answer(
                "{\"tipo\":\"caso\",\"urgencia\":\"baja\",\"temas\":[]}",
            )),
            Ok(answer("{\"acciones\":[],\"respuesta\":\"Listo.\"}")),
        ]
    }

    #[tokio::test]
    async fn public_healthz_only_reports_liveness() {
        let app = router(state(ScriptedProvider::new(vec![]), Config::default()));
        let response = app
            .oneshot(
                Request::builder()
                    .uri("/healthz")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let body = response
            .into_body()
            .collect()
            .await
            .expect("body")
            .to_bytes();
        let text = String::from_utf8_lossy(&body);
        assert_eq!(text, r#"{"status":"ok"}"#);
    }

    #[tokio::test]
    async fn run_without_a_token_is_unauthorized() {
        let app = router(state(ScriptedProvider::new(vec![]), Config::default()));
        let (status, _, body) = send(
            app,
            post("/v1/run", json!({"profile":"abogado","text":"hola"}), None),
        )
        .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert!(body.contains("token"));
    }

    #[tokio::test]
    async fn run_with_a_tampered_token_is_unauthorized() {
        let app = router(state(ScriptedProvider::new(vec![]), Config::default()));
        let (status, _, _) = send(
            app,
            post(
                "/v1/run",
                json!({"profile":"abogado","text":"hola"}),
                Some("not.a.token"),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn an_unknown_plan_is_forbidden() {
        let mut config = Config::default();
        config.guards.concurrency_global = 1;
        let state = state(ScriptedProvider::new(vec![]), config);
        let _occupied = state.concurrency.admit("another-account").unwrap();
        let app = router(state);
        for (route, body) in [
            ("/v1/run", json!({"profile":"abogado","text":"hola"})),
            ("/v1/chat", json!({"profile":"abogado","message":"hola"})),
        ] {
            let request = post(route, body, Some(&token("enterprise")));
            let (status, _, body) = send(app.clone(), request).await;
            assert_eq!(status, StatusCode::FORBIDDEN);
            assert!(body.contains("plan"));
        }
    }

    #[tokio::test]
    async fn a_valid_run_streams_the_steps_and_the_final_event() {
        let app = router(state(
            ScriptedProvider::new(chain_answers()),
            Config::default(),
        ));
        let (status, headers, body) = send(
            app,
            post(
                "/v1/run",
                json!({"profile":"abogado","document":"Notificaron por estado un auto."}),
                Some(&token("free")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            headers
                .get(header::CONTENT_TYPE)
                .and_then(|value| value.to_str().ok()),
            Some("text/event-stream")
        );
        assert!(body.contains("\"type\":\"step\""), "{body}");
        assert!(body.contains("\"agent\":\"lector\""));
        assert!(body.contains("\"agent\":\"planificador\""));
        assert!(body.contains("\"type\":\"final\""));
    }

    #[tokio::test]
    async fn a_document_request_with_instruction_shows_all_five_agents() {
        let mut answers = vec![Ok(answer("Extraer fechas y riesgos del documento."))];
        answers.extend(chain_answers());
        answers[4] = Ok(answer(
            r#"{"acciones":[{"herramienta":"create_item","argumentos":{"title":"Preparar entrega","space_id":"perfil-activo"}}],"respuesta":"Ya creé la tarea."}"#,
        ));
        let provider = ScriptedProvider::new(answers);
        let app = router(state(provider, Config::default()));
        let (status, _, body) = send(app, post(
            "/v1/run",
            json!({"profile":"student","instruction":"Propón tareas","document":"Entrega el lunes."}),
            Some(&token("free")),
        )).await;
        assert_eq!(status, StatusCode::OK);
        let mut completion_order = Vec::new();
        for data in body.lines().filter_map(|line| line.strip_prefix("data: ")) {
            let event: Value = serde_json::from_str(data).expect("SSE JSON");
            if event["status"] == "done" {
                completion_order.push(event["agent"].as_str().expect("agent").to_string());
            }
        }
        assert_eq!(
            completion_order,
            [
                "conversador",
                "lector",
                "sintetizador",
                "clasificador",
                "planificador"
            ]
        );
        assert!(body.contains("\"type\":\"final\""));
        assert!(body.contains("\"clasificacion\""));
        assert!(body.contains("Preparé una propuesta"));
        assert!(!body.contains("Ya creé la tarea."));
    }

    #[tokio::test]
    async fn chat_streams_when_requested_and_still_accepts_the_json_client() {
        let answers = vec![Ok(answer("Hola.")), Ok(answer("Hola otra vez."))];
        let app = router(state(ScriptedProvider::new(answers), Config::default()));
        let jwt = token("free");
        let mut stream = post(
            "/v1/chat",
            json!({"profile":"student","message":"Hola"}),
            Some(&jwt),
        );
        stream
            .headers_mut()
            .insert(header::ACCEPT, "text/event-stream".parse().expect("header"));
        let (status, headers, body) = send(app.clone(), stream).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(headers[header::CONTENT_TYPE], "text/event-stream");
        assert!(body.contains("\"agent\":\"conversador\""));
        assert!(body.contains("\"respuesta\":\"Hola.\""));
        let (status, _, body) = send(
            app,
            post(
                "/v1/chat",
                json!({"profile":"student","message":"Hola de nuevo"}),
                Some(&jwt),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            serde_json::from_str::<Value>(&body).unwrap()["reply"],
            "Hola otra vez."
        );
    }

    #[tokio::test(start_paused = true)]
    async fn sse_deadline_cancels_the_provider_and_reports_504() {
        let provider = Arc::new(PendingProvider::default());
        let mut config = Config::default();
        config.guards.total_timeout_seconds = 1;
        config.guards.concurrency_per_account = 1;
        let state = state(provider.clone(), config);
        let (status, _, body) = send(
            router(state.clone()),
            post(
                "/v1/run",
                json!({"profile":"abogado","text":"hola"}),
                Some(&token("free")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert!(body.contains(r#""status":504"#), "{body}");
        assert!(
            tokio::time::timeout(Duration::ZERO, provider.dropped.notified())
                .await
                .is_ok()
        );
        assert!(state.quotas.used_today("user-1") > 0);
        assert!(state.concurrency.admit("user-1").is_ok());
    }

    #[tokio::test(start_paused = true)]
    async fn chat_timeout_bounds_the_model_and_a_stalled_request_body() {
        let provider = Arc::new(PendingProvider::default());
        let mut config = Config::default();
        config.guards.total_timeout_seconds = 1;
        let app = router(state(provider.clone(), config));
        let (status, _, _) = send(
            app.clone(),
            post(
                "/v1/chat",
                json!({"profile":"abogado","message":"hola"}),
                Some(&token("free")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::GATEWAY_TIMEOUT);
        assert!(
            tokio::time::timeout(Duration::ZERO, provider.dropped.notified())
                .await
                .is_ok()
        );

        let mut request = post("/v1/chat", json!({}), Some(&token("free")));
        *request.body_mut() =
            Body::from_stream(tokio_stream::pending::<Result<String, std::io::Error>>());
        let (status, _, _) = send(app, request).await;
        assert_eq!(status, StatusCode::GATEWAY_TIMEOUT);
    }

    #[tokio::test]
    async fn sse_socket_disconnect_drops_the_provider_and_frees_admission() {
        let provider = Arc::new(PendingProvider::default());
        let mut config = Config::default();
        config.guards.concurrency_per_account = 1;
        config.guards.concurrency_global = 1;
        let state = state(provider.clone(), config);
        let app = router(state.clone());
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let mut socket = tokio::net::TcpStream::connect(listener.local_addr().unwrap())
            .await
            .unwrap();
        let server = tokio::spawn(async { axum::serve(listener, app).await.unwrap() });

        let request = r#"{"profile":"abogado","text":"hola"}"#;
        socket.write_all(format!(
            "POST /v1/run HTTP/1.1\r\nHost: localhost\r\nAuthorization: Bearer {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{}",
            token("free"), request.len(), request,
        ).as_bytes()).await.unwrap();
        let mut bytes = [0; 4096];
        let read = tokio::time::timeout(Duration::from_secs(5), socket.read(&mut bytes))
            .await
            .expect("SSE response")
            .unwrap();
        assert!(bytes[..read].starts_with(b"HTTP/1.1 200"));
        tokio::time::timeout(Duration::from_secs(5), provider.started.notified())
            .await
            .expect("provider started");

        let app = router(state.clone());
        let (status, headers, _) = send(
            app,
            post(
                "/v1/chat",
                json!({"profile":"abogado","message":"hola"}),
                Some(&token("free")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::TOO_MANY_REQUESTS);
        assert_eq!(headers[header::RETRY_AFTER], "1");

        drop(socket);
        tokio::time::timeout(Duration::from_secs(5), provider.dropped.notified())
            .await
            .expect("disconnect cancels the provider");
        assert!(state.concurrency.admit("user-1").is_ok());
        assert!(state.quotas.used_today("user-1") > 0);
        server.abort();
    }

    #[tokio::test]
    async fn metrics_need_their_own_token() {
        let config = Config {
            metrics_token_env: Some("AGENTD_TEST_METRICS_TOKEN".into()),
            ..Config::default()
        };
        std::env::set_var(
            "AGENTD_TEST_METRICS_TOKEN",
            "test-metrics-token-at-least-32-chars",
        );
        let app = router(state(ScriptedProvider::new(vec![]), config));
        let response = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/metrics")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);

        let response = app
            .oneshot(
                Request::builder()
                    .uri("/metrics")
                    .header("x-metrics-token", "test-metrics-token-at-least-32-chars")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        std::env::remove_var("AGENTD_TEST_METRICS_TOKEN");
    }

    #[tokio::test]
    async fn a_short_metrics_token_disables_metrics() {
        let config = Config {
            metrics_token_env: Some("AGENTD_TEST_SHORT_METRICS_TOKEN".into()),
            ..Config::default()
        };
        std::env::set_var("AGENTD_TEST_SHORT_METRICS_TOKEN", "short-token");
        let app = router(state(ScriptedProvider::new(vec![]), config));
        let (status, _, body) = send(
            app,
            Request::builder()
                .uri("/metrics")
                .header("x-metrics-token", "short-token")
                .body(Body::empty())
                .unwrap(),
        )
        .await;
        std::env::remove_var("AGENTD_TEST_SHORT_METRICS_TOKEN");
        assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
        assert!(!body.contains("diagnostics"));
    }

    #[tokio::test]
    async fn a_body_that_is_not_json_is_a_clear_400() {
        let app = router(state(ScriptedProvider::new(vec![]), Config::default()));
        let request = Request::builder()
            .method("POST")
            .uri("/v1/chat")
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::AUTHORIZATION, format!("Bearer {}", token("free")))
            .body(Body::from("{not json"))
            .expect("request");
        let (status, _, body) = send(app, request).await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert!(body.contains("formato"));
    }
}
