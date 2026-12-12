//! Router tests with an injected provider: no network is touched.
//!
//! They prove the local-only guard (L4.4) and that the four routes validate input, forward the
//! chat payload unchanged and map provider failures to Spanish messages.

use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

use llm::{router, AudioInput, BoxFuture, ChatRequest, LlmError, LlmProvider, LlmState};

/// Records what the routes asked the provider, so the test can assert forwarding.
struct FakeProvider {
    chat_response: Value,
    transcription: String,
    probe_ok: bool,
    key: bool,
    seen: Mutex<Vec<String>>,
}

impl FakeProvider {
    fn new(probe_ok: bool, key: bool) -> Self {
        Self {
            chat_response: json!({
                "choices": [{
                    "message": { "role": "assistant", "content": "listo" }
                }]
            }),
            transcription: "me notificaron un auto".to_string(),
            probe_ok,
            key,
            seen: Mutex::new(Vec::new()),
        }
    }

    fn seen(&self) -> Vec<String> {
        self.seen.lock().expect("seen lock").clone()
    }
}

impl LlmProvider for FakeProvider {
    fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async move {
            self.seen.lock().expect("seen lock").push(format!(
                "chat:{}",
                request.messages.as_array().map_or(0, Vec::len)
            ));
            Ok(self.chat_response.clone())
        })
    }

    fn transcribe<'a>(&'a self, audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async move {
            self.seen
                .lock()
                .expect("seen lock")
                .push(format!("transcribe:{}", audio.language));
            Ok(self.transcription.clone())
        })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async move {
            if self.probe_ok {
                Ok(())
            } else {
                Err(LlmError::Upstream(401))
            }
        })
    }

    fn has_key(&self) -> bool {
        self.key
    }
}

const TOKEN: &str = "test-token-0123456789";

fn state(provider: Arc<FakeProvider>) -> LlmState {
    LlmState::new(TOKEN, "openai/gpt-oss-120b", provider).expect("valid test token")
}

fn post(uri: &str, token: Option<&str>, body: Body) -> Request<Body> {
    let mut builder = Request::builder()
        .method("POST")
        .uri(uri)
        .header("host", "127.0.0.1:8765")
        .header("content-type", "application/json");
    if let Some(token) = token {
        builder = builder.header("x-orbit-token", token);
    }
    builder.body(body).expect("request")
}

fn get(uri: &str, token: Option<&str>) -> Request<Body> {
    let mut builder = Request::builder()
        .method("GET")
        .uri(uri)
        .header("host", "localhost:8765");
    if let Some(token) = token {
        builder = builder.header("x-orbit-token", token);
    }
    builder.body(Body::empty()).expect("request")
}

async fn json_body(response: axum::response::Response) -> Value {
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    serde_json::from_slice(&bytes).expect("json body")
}

#[tokio::test]
async fn missing_token_is_rejected() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider))
        .oneshot(get("/api/assistant/status", None))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn foreign_host_and_origin_are_rejected() {
    let provider = Arc::new(FakeProvider::new(true, true));

    let foreign_host = Request::builder()
        .method("GET")
        .uri("/api/assistant/status")
        .header("host", "evil.example.com")
        .header("x-orbit-token", TOKEN)
        .body(Body::empty())
        .expect("request");
    let response = router(state(provider.clone()))
        .oneshot(foreign_host)
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::FORBIDDEN);

    let foreign_origin = Request::builder()
        .method("GET")
        .uri("/api/assistant/status")
        .header("host", "127.0.0.1:8765")
        .header("origin", "https://evil.example.com")
        .header("x-orbit-token", TOKEN)
        .body(Body::empty())
        .expect("request");
    let response = router(state(provider))
        .oneshot(foreign_origin)
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn status_reports_connection_without_the_key() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider))
        .oneshot(get("/api/assistant/status", Some(TOKEN)))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);
    let body = json_body(response).await;
    assert_eq!(body["connected"], json!(true));
    assert_eq!(body["model"], json!("openai/gpt-oss-120b"));
    assert!(body.get("token").is_none(), "the token is never returned");
}

#[tokio::test]
async fn test_route_probes_the_provider() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider))
        .oneshot(post("/api/assistant/test", Some(TOKEN), Body::empty()))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);
    let body = json_body(response).await;
    assert_eq!(body["connected"], json!(true));
}

#[tokio::test]
async fn test_route_reports_a_bad_key_in_spanish() {
    let provider = Arc::new(FakeProvider::new(false, true));
    let response = router(state(provider))
        .oneshot(post("/api/assistant/test", Some(TOKEN), Body::empty()))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::BAD_GATEWAY);
    let body = json_body(response).await;
    assert!(body["error"]
        .as_str()
        .expect("error string")
        .contains("clave"));
}

#[tokio::test]
async fn chat_forwards_messages_and_returns_the_provider_payload() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let payload = json!({
        "messages": [
            { "role": "user", "content": "hola" }
        ],
        "tools": [{
            "type": "function",
            "function": { "name": "find_project", "description": "", "parameters": {} }
        }]
    });

    let response = router(state(provider.clone()))
        .oneshot(post(
            "/api/assistant/chat",
            Some(TOKEN),
            Body::from(payload.to_string()),
        ))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);
    let body = json_body(response).await;
    assert_eq!(body["choices"][0]["message"]["content"], json!("listo"));
    assert_eq!(provider.seen(), vec!["chat:1".to_string()]);
}

#[tokio::test]
async fn chat_rejects_a_non_array_messages_field() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider))
        .oneshot(post(
            "/api/assistant/chat",
            Some(TOKEN),
            Body::from(json!({ "messages": "hola" }).to_string()),
        ))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn transcribe_returns_text() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider.clone()))
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/assistant/transcribe?language=es")
                .header("host", "127.0.0.1:8765")
                .header("x-orbit-token", TOKEN)
                .header("content-type", "audio/webm")
                .body(Body::from(vec![0u8, 1, 2, 3]))
                .expect("request"),
        )
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);
    let body = json_body(response).await;
    assert_eq!(body["text"], json!("me notificaron un auto"));
    assert_eq!(provider.seen(), vec!["transcribe:es".to_string()]);
}

#[tokio::test]
async fn transcribe_rejects_an_empty_body() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider))
        .oneshot(post(
            "/api/assistant/transcribe",
            Some(TOKEN),
            Body::empty(),
        ))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
}

/// A temporary config path so tests never touch the real `%APPDATA%\orbit\llm.json`.
fn temp_config() -> std::path::PathBuf {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    std::env::temp_dir()
        .join(format!("orbit-llm-test-{nanos}"))
        .join("llm.json")
}

fn put(uri: &str, token: Option<&str>, body: Body) -> Request<Body> {
    let mut builder = Request::builder()
        .method("PUT")
        .uri(uri)
        .header("host", "127.0.0.1:8765")
        .header("content-type", "application/json");
    if let Some(token) = token {
        builder = builder.header("x-orbit-token", token);
    }
    builder.body(body).expect("request")
}

#[tokio::test]
async fn the_config_round_trips_and_never_carries_the_key() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let path = temp_config();
    let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", provider)
        .expect("valid test token")
        .with_config_path(path.clone());

    // Keep the host unchanged. Switching hosts deletes the previous provider's key, which
    // would touch the real OS keychain during this configuration round-trip test.
    let payload = json!({
        "kind": "openai",
        "base_url": "https://api.groq.com/v1",
        "model": "qwen3",
        "fallback_model": "qwen3-small",
        "requests_per_minute": 60,
        "tokens_per_minute": 20_000
    });
    let response = router(state.clone())
        .oneshot(put(
            "/api/assistant/config",
            Some(TOKEN),
            Body::from(payload.to_string()),
        ))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::OK);
    let saved = json_body(response).await;
    assert_eq!(saved["kind"], json!("openai"));
    assert_eq!(saved["model"], json!("qwen3"));
    assert_eq!(saved["tokens_per_minute"], json!(20_000));
    assert!(
        saved.get("key").is_none(),
        "the key is never part of the config"
    );

    let response = router(state)
        .oneshot(get("/api/assistant/config", Some(TOKEN)))
        .await
        .expect("response");
    let current = json_body(response).await;
    assert_eq!(current["base_url"], json!("https://api.groq.com/v1"));
    assert_eq!(current["fallback_model"], json!("qwen3-small"));
    assert!(current.get("key").is_none());

    let text = std::fs::read_to_string(&path).expect("config written");
    assert!(text.contains("qwen3"), "the saved file holds the model");
    let _ = std::fs::remove_dir_all(path.parent().expect("parent"));
}

#[tokio::test]
async fn the_config_rejects_a_plain_http_endpoint_on_a_foreign_host() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", provider)
        .expect("valid test token")
        .with_config_path(temp_config());
    let payload =
        json!({ "kind": "openai", "base_url": "http://evil.example.com/v1", "model": "x" });
    let response = router(state)
        .oneshot(put(
            "/api/assistant/config",
            Some(TOKEN),
            Body::from(payload.to_string()),
        ))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    let body = json_body(response).await;
    assert!(body["error"].as_str().expect("error").contains("https"));
}

#[tokio::test]
async fn the_config_rejects_private_and_metadata_addresses() {
    for base_url in [
        "https://169.254.169.254/latest/meta-data",
        "https://10.1.2.3/v1",
        "https://192.168.0.10/v1",
        "https://metadata.google.internal/v1",
    ] {
        let provider = Arc::new(FakeProvider::new(true, true));
        let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", provider)
            .expect("valid test token")
            .with_config_path(temp_config());
        let payload = json!({ "kind": "openai", "base_url": base_url, "model": "x" });
        let response = router(state)
            .oneshot(put(
                "/api/assistant/config",
                Some(TOKEN),
                Body::from(payload.to_string()),
            ))
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::BAD_REQUEST, "{base_url}");
    }
}

#[tokio::test]
async fn the_config_rejects_an_unknown_provider() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", provider)
        .expect("valid test token")
        .with_config_path(temp_config());
    let payload = json!({ "kind": "mystery", "base_url": "https://x.example/v1", "model": "x" });
    let response = router(state)
        .oneshot(put(
            "/api/assistant/config",
            Some(TOKEN),
            Body::from(payload.to_string()),
        ))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn a_blank_key_is_rejected_before_the_keychain() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", provider)
        .expect("valid test token")
        .with_config_path(temp_config());
    let response = router(state)
        .oneshot(post(
            "/api/assistant/key",
            Some(TOKEN),
            Body::from(json!({ "key": "   " }).to_string()),
        ))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    let body = json_body(response).await;
    assert!(body["error"].as_str().expect("error").contains("clave"));
}

#[tokio::test]
async fn status_carries_the_limits_the_queue_uses() {
    let provider = Arc::new(FakeProvider::new(true, true));
    let response = router(state(provider))
        .oneshot(get("/api/assistant/status", Some(TOKEN)))
        .await
        .expect("response");
    let body = json_body(response).await;
    assert_eq!(body["requests_per_minute"], json!(1_000));
    assert_eq!(body["tokens_per_minute"], json!(8_000));
    assert_eq!(body["tool_calls"], json!(true));
    assert_eq!(body["kind"], json!("groq"));
}

#[tokio::test]
async fn chat_without_a_model_is_unavailable_but_safe() {
    // `NoModelProvider` is what the app mounts when there is no key (§13b): the route explains
    // the situation in Spanish and never panics.
    let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", Arc::new(llm::NoModelProvider))
        .expect("valid test token");
    let response = router(state)
        .oneshot(post(
            "/api/assistant/chat",
            Some(TOKEN),
            Body::from(json!({ "messages": [{ "role": "user", "content": "hola" }] }).to_string()),
        ))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
    let body = json_body(response).await;
    assert!(body["error"].as_str().expect("error").contains("modelo"));
}

/// Provider that answers like a used-up daily allowance, to prove the honest 429 (T47).
struct QuotaProvider;

impl LlmProvider for QuotaProvider {
    fn chat<'a>(&'a self, _request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async { Err(LlmError::DailyQuota) })
    }

    fn transcribe<'a>(&'a self, _audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async { Err(LlmError::DailyQuota) })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async { Err(LlmError::DailyQuota) })
    }

    fn has_key(&self) -> bool {
        true
    }
}

#[tokio::test]
async fn a_used_up_daily_quota_answers_once_with_an_honest_message() {
    let state = LlmState::new(TOKEN, "openai/gpt-oss-120b", Arc::new(QuotaProvider))
        .expect("valid test token");
    let response = router(state)
        .oneshot(post(
            "/api/assistant/chat",
            Some(TOKEN),
            Body::from(json!({ "messages": [{ "role": "user", "content": "hola" }] }).to_string()),
        ))
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::TOO_MANY_REQUESTS);
    let body = json_body(response).await;
    let message = body["error"].as_str().expect("error");
    assert!(message.contains("cupo de hoy"), "{message}");
    assert!(message.contains("Configuración"), "{message}");
}

/// H12: the webview holds the token that spends the provider quota, so a loop of chat calls is
/// cut off after the local window, with `Retry-After` and an honest message. Other routes keep
/// their own pace.
#[tokio::test]
async fn a_loop_of_chat_requests_is_cut_off_after_the_local_limit() {
    let app = router(state(Arc::new(FakeProvider::new(true, true))));
    let chat =
        || Body::from(json!({ "messages": [{ "role": "user", "content": "hola" }] }).to_string());
    let limit = 120;

    for call in 0..limit {
        let response = app
            .clone()
            .oneshot(post("/api/assistant/chat", Some(TOKEN), chat()))
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK, "call {call}");
    }

    let response = app
        .clone()
        .oneshot(post("/api/assistant/chat", Some(TOKEN), chat()))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::TOO_MANY_REQUESTS);
    let retry = response
        .headers()
        .get("retry-after")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<u64>().ok())
        .expect("a numeric Retry-After");
    assert!((1..=60).contains(&retry), "{retry}");
    let body = json_body(response).await;
    let message = body["error"].as_str().expect("error");
    assert!(message.contains("Demasiadas solicitudes"), "{message}");

    let status = app
        .oneshot(get("/api/assistant/status", Some(TOKEN)))
        .await
        .expect("response");
    assert_eq!(
        status.status(),
        StatusCode::OK,
        "another route keeps its window"
    );
}

/// P2 of #68: the real use must never hit the local limit. One minute of live dictation (a
/// chunk every 1.5 s = 40 uploads) and two demo runs back to back (step 3 + step 5 twice, ~40
/// chat turns) pass; the take would abort on the first 429.
#[tokio::test]
async fn live_dictation_and_two_demo_runs_are_never_limited() {
    let app = router(state(Arc::new(FakeProvider::new(true, true))));
    let chat =
        || Body::from(json!({ "messages": [{ "role": "user", "content": "hola" }] }).to_string());
    let audio = || Body::from(vec![0u8; 1_024]);

    for chunk in 0..40 {
        let response = app
            .clone()
            .oneshot(post("/api/assistant/transcribe", Some(TOKEN), audio()))
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK, "dictation chunk {chunk}");
    }
    for turn in 0..40 {
        let response = app
            .clone()
            .oneshot(post("/api/assistant/chat", Some(TOKEN), chat()))
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK, "demo turn {turn}");
    }
}

/// The guard runs first: a wrong token never spends the person's pace (H12 + L4.4).
#[tokio::test]
async fn rejected_tokens_do_not_consume_the_local_pace() {
    let app = router(state(Arc::new(FakeProvider::new(true, true))));
    let chat =
        || Body::from(json!({ "messages": [{ "role": "user", "content": "hola" }] }).to_string());
    let wrong = "wrong-token-0123456789";

    for _ in 0..40 {
        let response = app
            .clone()
            .oneshot(post("/api/assistant/chat", Some(wrong), chat()))
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    let response = app
        .oneshot(post("/api/assistant/chat", Some(TOKEN), chat()))
        .await
        .expect("response");
    assert_eq!(response.status(), StatusCode::OK);
}
