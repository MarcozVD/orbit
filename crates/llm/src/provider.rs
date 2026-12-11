//! Provider abstraction so the HTTP client is injectable in tests (no network).
//!
//! The only real provider is Groq (D10), which is OpenAI-compatible: chat completions with tool
//! calling and Whisper for transcription. The generic trait lets tests drive the router with a
//! scripted [`FakeProvider`][fake] and never touch the internet.

use std::future::Future;
use std::pin::Pin;

use std::time::Duration;

use axum::http::StatusCode;
use reqwest::multipart::{Form, Part};
use serde_json::{json, Value};

use crate::error::LlmError;
use crate::secrets::load_api_key;

/// A boxed future keeps the trait object-safe without pulling `async_trait` (not preapproved).
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Default chat model: GPT-OSS 120B is a production Groq model with tool calling support
/// (`console.groq.com/docs/models`, checked 2026-12: 131k context). On the **free** plan the
/// per-minute limit is 8 000 tokens and every text model is capped there
/// (`console.groq.com/docs/rate-limits`, checked 2026-12-11); on the Developer plan it is 250K.
/// GPT-OSS models also support Groq's automatic prompt cache, whose cached tokens do not count
/// towards the limit. See T37.
pub const DEFAULT_CHAT_MODEL: &str = "openai/gpt-oss-120b";

/// Default transcription model: Whisper Large V3 (multilingual, best accuracy for Spanish and
/// legal vocabulary). `whisper-large-v3-turbo` is the cheaper, lower-latency alternative.
pub const DEFAULT_TRANSCRIBE_MODEL: &str = "whisper-large-v3";

/// Groq's OpenAI-compatible base URL.
pub const DEFAULT_GROQ_BASE_URL: &str = "https://api.groq.com/openai/v1";

/// Accepts a custom base URL only when it is HTTPS, or an explicit loopback endpoint used for
/// local tests. Anything else is ignored and the default is used, so the key never travels in
/// clear text to an arbitrary host (L4.12).
fn safe_base_url(candidate: Option<String>) -> String {
    match candidate {
        Some(url) if is_safe_base_url(&url) => url.trim_end_matches('/').to_string(),
        _ => DEFAULT_GROQ_BASE_URL.to_string(),
    }
}

/// Accepts HTTPS anywhere, or an explicit loopback endpoint with an optional port. Shared with
/// the settings screen (T43), so the rule lives in one place.
pub(crate) fn is_safe_base_url(url: &str) -> bool {
    let url = url.trim_end_matches('/');
    if url.starts_with("https://") {
        return true;
    }
    for prefix in ["http://127.0.0.1", "http://localhost"] {
        if let Some(rest) = url.strip_prefix(prefix) {
            if rest.is_empty() {
                return true;
            }
            if let Some(rest) = rest.strip_prefix(':') {
                let port = rest.split('/').next().unwrap_or("");
                return !port.is_empty() && port.chars().all(|c| c.is_ascii_digit());
            }
            if rest.starts_with('/') {
                return true;
            }
        }
    }
    false
}

/// A short unique suffix for temporary files, without pulling a random-number crate.
pub(crate) fn random_suffix() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    format!("{nanos:x}{:x}", std::process::id())
}

/// A chat-completions request, forwarded to the provider as-is when valid.
#[derive(Debug, Clone)]
pub struct ChatRequest {
    /// The OpenAI-style `messages` array. Already validated as an array by the route.
    pub messages: Value,
    /// Tool definitions (`[{ type: "function", function: { ... } }]`), optional.
    pub tools: Option<Value>,
    /// Sampling temperature; the route defaults it to a low value for tool calling.
    pub temperature: Option<f64>,
}

/// One audio clip to transcribe.
#[derive(Debug, Clone)]
pub struct AudioInput {
    pub bytes: Vec<u8>,
    /// File name required by the multipart endpoint (`audio.webm`, `audio.wav`, …).
    pub filename: String,
    /// MIME type taken from the upload's `Content-Type`.
    pub mime: String,
    /// ISO-639-1 language hint; the assistant speaks Spanish.
    pub language: String,
}

/// Everything the router needs from a model provider.
pub trait LlmProvider: Send + Sync {
    /// Sends a chat-completions request and returns the provider response unchanged.
    fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>>;
    /// Transcribes audio and returns the plain text.
    fn transcribe<'a>(&'a self, audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>>;
    /// Makes a minimal call to prove the provider is reachable and the key works.
    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>>;
    /// Whether a key is configured (no network). Powers the "modelo conectado" indicator.
    fn has_key(&self) -> bool;
}

/// The real Groq client. Holds the key in memory only for the lifetime of the process.
pub struct GroqProvider {
    http: reqwest::Client,
    api_key: String,
    base_url: String,
    chat_model: String,
    transcribe_model: String,
    /// Optional second model on the same provider, tried once the primary stays limited (T41).
    fallback_model: Option<String>,
}

impl GroqProvider {
    /// Builds a provider from an explicit key. Used by tests and by the settings screen.
    pub fn new(
        api_key: impl Into<String>,
        base_url: impl Into<String>,
        chat_model: impl Into<String>,
        transcribe_model: impl Into<String>,
    ) -> Result<Self, LlmError> {
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(120))
            .build()
            .map_err(|_| LlmError::Http)?;
        Ok(Self {
            http,
            api_key: api_key.into(),
            base_url: base_url.into(),
            chat_model: chat_model.into(),
            transcribe_model: transcribe_model.into(),
            fallback_model: None,
        })
    }

    /// Sets the second model tried when the primary keeps answering 429/5xx (T41). An empty name
    /// disables the fallback; the same key and base URL are reused, so nothing new leaves the app.
    pub fn with_fallback(mut self, model: Option<String>) -> Self {
        self.fallback_model = model.filter(|value| !value.trim().is_empty());
        self
    }

    /// Reads the key (keychain first, `.env` fallback) and the optional model overrides.
    pub fn from_env() -> Result<Self, LlmError> {
        let key = load_api_key().ok_or(LlmError::MissingKey)?;
        Ok(Self::new(
            key,
            safe_base_url(std::env::var("ORBIT_LLM_BASE_URL").ok()),
            std::env::var("ORBIT_LLM_MODEL").unwrap_or_else(|_| DEFAULT_CHAT_MODEL.to_string()),
            std::env::var("ORBIT_LLM_TRANSCRIBE_MODEL")
                .unwrap_or_else(|_| DEFAULT_TRANSCRIBE_MODEL.to_string()),
        )?
        .with_fallback(std::env::var("ORBIT_LLM_FALLBACK_MODEL").ok()))
    }

    /// The configured chat model, shown in `GET /api/assistant/status`.
    pub fn chat_model(&self) -> &str {
        &self.chat_model
    }

    /// Maps an upstream status to a local error. Never exposes the provider body (L4.1).
    fn upstream_error(status: StatusCode) -> LlmError {
        LlmError::Upstream(status.as_u16())
    }
}

/// Short waits between a 429 and the retry; the provider's `Retry-After` wins when shorter.
const RETRY_DELAYS_MS: [u64; 2] = [700, 1_800];

fn retry_delay_ms(response: &reqwest::Response, attempt: usize) -> u64 {
    response
        .headers()
        .get("retry-after")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<u64>().ok())
        .map(|seconds| seconds.saturating_mul(1_000).clamp(250, 2_500))
        .unwrap_or(RETRY_DELAYS_MS[attempt.min(RETRY_DELAYS_MS.len() - 1)])
}

impl LlmProvider for GroqProvider {
    fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async move {
            // The primary model first; the configured fallback (same key and base URL) only after
            // the primary stays limited or temporarily down (T41). Each model keeps the 429 retry.
            let mut models: Vec<String> = vec![self.chat_model.clone()];
            if let Some(fallback) = &self.fallback_model {
                if fallback != &self.chat_model {
                    models.push(fallback.clone());
                }
            }

            let mut last_status = StatusCode::BAD_GATEWAY;
            for (index, model) in models.iter().enumerate() {
                let mut payload = json!({
                    "model": model,
                    "messages": request.messages,
                    "tool_choice": "auto",
                    "temperature": request.temperature.unwrap_or(0.2),
                });
                if let Some(tools) = &request.tools {
                    payload["tools"] = tools.clone();
                }
                // GPT-OSS reasons before answering and its reasoning tokens count as completion
                // tokens against the per-minute limit. Tool calls here are short, so low reasoning
                // keeps the demo inside the free plan's 8K TPM without changing the answer quality.
                // Other OpenAI-compatible providers may reject the field, so it is sent only when
                // the model is a GPT-OSS one (T37).
                if model.contains("gpt-oss") {
                    payload["reasoning_effort"] = json!("low");
                }

                let mut attempt = 0;
                let response = loop {
                    let response = self
                        .http
                        .post(format!("{}/chat/completions", self.base_url))
                        .bearer_auth(&self.api_key)
                        .json(&payload)
                        .send()
                        .await
                        .map_err(|_| LlmError::Http)?;
                    if response.status() == StatusCode::TOO_MANY_REQUESTS
                        && attempt < RETRY_DELAYS_MS.len()
                    {
                        let wait = retry_delay_ms(&response, attempt);
                        attempt += 1;
                        tracing::warn!(
                            attempt,
                            wait_ms = wait,
                            "model provider rate limited; retrying"
                        );
                        tokio::time::sleep(Duration::from_millis(wait)).await;
                        continue;
                    }
                    break response;
                };

                let status = response.status();
                if status.is_success() {
                    let mut body = response
                        .json::<Value>()
                        .await
                        .map_err(|_| LlmError::BadResponse)?;
                    if index > 0 {
                        // Tell the app which model answered, so it can say so in plain Spanish.
                        body["orbit_fallback"] = json!(model);
                    }
                    return Ok(body);
                }

                last_status = status;
                let retryable = status == StatusCode::TOO_MANY_REQUESTS || status.is_server_error();
                if !retryable || index + 1 == models.len() {
                    break;
                }
                tracing::warn!(model = %model, status = status.as_u16(), "model unavailable; trying the fallback");
            }

            Err(Self::upstream_error(last_status))
        })
    }

    fn transcribe<'a>(&'a self, audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async move {
            let mime = if audio.mime.is_empty() {
                "application/octet-stream".to_string()
            } else {
                audio.mime.clone()
            };

            let mut attempt = 0;
            let response = loop {
                let response = self
                    .http
                    .post(format!("{}/audio/transcriptions", self.base_url))
                    .bearer_auth(&self.api_key)
                    .multipart(
                        Form::new()
                            .part(
                                "file",
                                Part::bytes(audio.bytes.clone())
                                    .file_name(audio.filename.clone())
                                    .mime_str(&mime)
                                    .map_err(|_| {
                                        LlmError::BadRequest(
                                            "Tipo de audio no soportado.".to_string(),
                                        )
                                    })?,
                            )
                            .text("model", self.transcribe_model.clone())
                            .text("language", audio.language.clone())
                            .text("response_format", "json"),
                    )
                    .send()
                    .await
                    .map_err(|_| LlmError::Http)?;
                if response.status() == StatusCode::TOO_MANY_REQUESTS
                    && attempt < RETRY_DELAYS_MS.len()
                {
                    let wait = retry_delay_ms(&response, attempt);
                    attempt += 1;
                    tracing::warn!(
                        attempt,
                        wait_ms = wait,
                        "transcription rate limited; retrying"
                    );
                    tokio::time::sleep(Duration::from_millis(wait)).await;
                    continue;
                }
                break response;
            };

            let status = response.status();
            if !status.is_success() {
                return Err(Self::upstream_error(status));
            }

            let body = response
                .json::<Value>()
                .await
                .map_err(|_| LlmError::BadResponse)?;
            body.get("text")
                .and_then(Value::as_str)
                .map(str::to_string)
                .ok_or(LlmError::BadResponse)
        })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async move {
            let response = self
                .http
                .get(format!("{}/models", self.base_url))
                .bearer_auth(&self.api_key)
                .send()
                .await
                .map_err(|_| LlmError::Http)?;

            let status = response.status();
            if !status.is_success() {
                return Err(Self::upstream_error(status));
            }
            Ok(())
        })
    }

    fn has_key(&self) -> bool {
        !self.api_key.trim().is_empty()
    }
}

/// Provider used while no key is configured: the assistant is off, but the app never breaks
/// (§13b). Status reports `connected: false` and every model call explains what to do.
pub struct NoModelProvider;

impl LlmProvider for NoModelProvider {
    fn chat<'a>(&'a self, _request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async { Err(LlmError::MissingKey) })
    }

    fn transcribe<'a>(&'a self, _audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async { Err(LlmError::MissingKey) })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async { Err(LlmError::MissingKey) })
    }

    fn has_key(&self) -> bool {
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn https_base_urls_are_accepted() {
        assert!(is_safe_base_url("https://api.groq.com/openai/v1"));
        assert!(is_safe_base_url("https://proxy.example.com/v1/"));
    }

    #[test]
    fn plain_http_to_a_foreign_host_is_rejected() {
        assert!(!is_safe_base_url("http://evil.example.com/v1"));
        assert!(!is_safe_base_url("http://api.groq.com/openai/v1"));
    }

    #[test]
    fn loopback_http_is_allowed_for_tests() {
        assert!(is_safe_base_url("http://127.0.0.1:9999"));
        assert!(is_safe_base_url("http://localhost:9999/v1"));
        assert!(is_safe_base_url("http://127.0.0.1"));
    }

    #[test]
    fn an_unsafe_override_falls_back_to_the_default() {
        assert_eq!(
            safe_base_url(Some("http://evil.example.com".to_string())),
            DEFAULT_GROQ_BASE_URL
        );
        assert_eq!(safe_base_url(None), DEFAULT_GROQ_BASE_URL);
    }
}
