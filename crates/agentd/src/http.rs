//! HTTP surface of `agentd`: `POST /v1/run` (SSE), `POST /v1/chat`, `GET /healthz` and
//! `GET /metrics`.
//!
//! Every route except `/healthz` needs a signed token from Vercel (layer 4). The body is capped at
//! 1 MiB. Errors go out as `{ "error": "<frase honesta en español>" }` with the right status; no
//! provider body and no key ever reach the caller.

use std::sync::Arc;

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
use tokio_stream::wrappers::UnboundedReceiverStream;
use tokio_stream::StreamExt;

use crate::auth::{AuthError, Principal};
use crate::orchestrator::{self, ChatRequest, Event, RunRequest};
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
    Router::new()
        .route("/healthz", get(healthz))
        .route("/metrics", get(metrics))
        .route("/v1/run", post(run))
        .route("/v1/chat", post(chat))
        .layer(DefaultBodyLimit::max(1_048_576))
        .with_state(state)
}

/// Nothing secret: which levels have a model, prompt versions, today's spend.
async fn healthz(State(state): State<Arc<AppState>>) -> Json<Value> {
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
    Json(json!({
        "status": "ok",
        "ready": ready,
        "missing_levels": missing,
        "models": levels,
        "prompts": prompts,
        "limits": {
            "global_day_spend_cap_usd": state.quotas.global_cap_usd(),
            "spent_today_usd": state.quotas.spent_today(),
        },
        "cache_entries": state.cache.len(),
    }))
}

/// Counters for `apps/cloud`, guarded by its own token so the agent token cannot read them.
async fn metrics(State(state): State<Arc<AppState>>, headers: HeaderMap) -> Response {
    let Some(env_name) = state.config.metrics_token_env.as_deref() else {
        return error_response(404, "Las métricas no están configuradas en este servidor.");
    };
    let expected = match std::env::var(env_name) {
        Ok(value) if !value.is_empty() => value,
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
        "today": {
            "spent_usd": state.quotas.spent_today(),
            "cap_usd": state.quotas.global_cap_usd(),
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
    if let Err(error) = orchestrator::check_run(&state, &principal, &request) {
        return error_response(error.status(), &error.message());
    }
    let (sender, receiver) = mpsc::unbounded_channel::<Event>();
    tokio::spawn(async move {
        // The final or error event is sent by `run_chain`; dropping the sender ends the stream.
        let _ = orchestrator::run_chain(state, principal, request, sender).await;
    });
    let stream = UnboundedReceiverStream::new(receiver).map(|event| {
        match SseEvent::default().json_data(event) {
            Ok(event) => Ok::<_, std::convert::Infallible>(event),
            Err(_) => Ok(SseEvent::default().event("error").data(
                "{\"type\":\"error\",\"message\":\"No se pudo enviar el evento.\",\"status\":500}",
            )),
        }
    });
    Sse::new(stream)
        .keep_alive(KeepAlive::new().interval(std::time::Duration::from_secs(15)))
        .into_response()
}

/// `POST /v1/chat`: one round with the Conversador.
async fn chat(
    State(state): State<Arc<AppState>>,
    Authenticated(principal): Authenticated,
    body: Result<Json<ChatRequest>, JsonRejection>,
) -> Response {
    let Json(request) = match body {
        Ok(body) => body,
        Err(rejection) => return body_error(rejection),
    };
    match orchestrator::run_chat(state, principal, request).await {
        Ok(outcome) => Json(outcome).into_response(),
        Err(error) => error_response(error.status(), &error.message()),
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
    use tower::ServiceExt;

    const SECRET: &[u8] = b"a-test-secret-with-at-least-32-bytes!";

    fn state(provider: Arc<ScriptedProvider>, config: Config) -> Arc<AppState> {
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
            Verifier::hs256(SECRET, None, None),
        ))
    }

    fn token(plan: &str) -> String {
        let claims = json!({
            "sub": "user-1",
            "plan": plan,
            "exp": chrono::Utc::now().timestamp() + 600,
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
    async fn healthz_says_which_levels_are_ready_without_revealing_keys() {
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
        assert!(text.contains("\"ready\":true"), "{text}");
        assert!(!text.to_ascii_lowercase().contains("api_key"));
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
        let app = router(state(ScriptedProvider::new(vec![]), Config::default()));
        let (status, _, body) = send(
            app,
            post(
                "/v1/run",
                json!({"profile":"abogado","text":"hola"}),
                Some(&token("enterprise")),
            ),
        )
        .await;
        assert_eq!(status, StatusCode::FORBIDDEN);
        assert!(body.contains("plan"));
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
    async fn metrics_need_their_own_token() {
        let config = Config {
            metrics_token_env: Some("AGENTD_TEST_METRICS_TOKEN".into()),
            ..Config::default()
        };
        std::env::set_var("AGENTD_TEST_METRICS_TOKEN", "metrics-secret");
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
                    .header("x-metrics-token", "metrics-secret")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        std::env::remove_var("AGENTD_TEST_METRICS_TOKEN");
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
