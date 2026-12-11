//! Manual, network-backed checks. Ignored by default so `cargo test` stays offline (the brief
//! asks for tests "sin red"); run them explicitly with `-- --ignored` when validating the real
//! Groq key. They never print or return the key (L4.1).

use std::sync::Arc;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use tower::ServiceExt;

use llm::{router, GroqProvider, LlmProvider, LlmState, DEFAULT_CHAT_MODEL};

fn live_state() -> LlmState {
    let provider = GroqProvider::from_env().expect("GROQ_API_KEY or the keychain key is required");
    LlmState::new(
        "live-token-0123456789",
        DEFAULT_CHAT_MODEL,
        Arc::new(provider),
    )
    .expect("valid token")
}

#[tokio::test]
#[ignore = "network: hits Groq with the real key; run with -- --ignored"]
async fn live_provider_probe_connects() {
    let provider = GroqProvider::from_env().expect("a key must be configured");
    provider
        .probe()
        .await
        .expect("the provider must accept the key");
}

#[tokio::test]
#[ignore = "network: hits Groq with the real key; run with -- --ignored"]
async fn live_assistant_test_route_reports_connected() {
    let response = router(live_state())
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/assistant/test")
                .header("host", "127.0.0.1:8765")
                .header("x-orbit-token", "live-token-0123456789")
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes).expect("json");
    assert_eq!(json["connected"], serde_json::Value::Bool(true));
}

#[tokio::test]
#[ignore = "network + a local audio file: set ORBIT_TEST_AUDIO; run with -- --ignored"]
async fn live_transcribes_spanish_audio() {
    let path =
        std::env::var("ORBIT_TEST_AUDIO").expect("set ORBIT_TEST_AUDIO to a .wav/.webm path");
    let audio = std::fs::read(&path).expect("the audio file must exist");
    let mime = if path.ends_with(".wav") {
        "audio/wav"
    } else {
        "audio/webm"
    };

    let response = router(live_state())
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/assistant/transcribe?language=es")
                .header("host", "127.0.0.1:8765")
                .header("x-orbit-token", "live-token-0123456789")
                .header("content-type", mime)
                .body(Body::from(audio))
                .expect("request"),
        )
        .await
        .expect("response");

    assert_eq!(response.status(), StatusCode::OK);
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes).expect("json");
    let text = json["text"].as_str().expect("text").trim().to_string();
    assert!(!text.is_empty(), "the transcript must not be empty");
    eprintln!("live transcript (not a secret): {text}");
}
