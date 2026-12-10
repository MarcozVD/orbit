//! Provider abstraction so the HTTP client is injectable in tests (no network).
//!
//! The only real provider is Groq (D10), which is OpenAI-compatible: chat completions with tool
//! calling and Whisper for transcription. The generic trait lets tests drive the router with a
//! scripted [`FakeProvider`][fake] and never touch the internet.

use std::future::Future;
use std::pin::Pin;

use axum::http::StatusCode;
use reqwest::multipart::{Form, Part};
use serde_json::{json, Value};

use crate::error::LlmError;
use crate::secrets::load_api_key;

/// A boxed future keeps the trait object-safe without pulling `async_trait` (not preapproved).
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Default chat model: GPT-OSS 120B is a production Groq model with tool calling support
/// (`console.groq.com/docs/models`, checked 2026-12: 131k context, 250K TPM on the dev plan).
pub const DEFAULT_CHAT_MODEL: &str = "openai/gpt-oss-120b";

/// Default transcription model: Whisper Large V3 (multilingual, best accuracy for Spanish and
/// legal vocabulary). `whisper-large-v3-turbo` is the cheaper, lower-latency alternative.
pub const DEFAULT_TRANSCRIBE_MODEL: &str = "whisper-large-v3";

/// Groq's OpenAI-compatible base URL.
pub const DEFAULT_GROQ_BASE_URL: &str = "https://api.groq.com/openai/v1";

/// A chat-completions request, forwarded to the provider as-is when valid.
#[derive(Debug, Clone)]
pub struct ChatRequest {
    /// The OpenAI-style `messages` array. Already validated as an array by the route.
    pub messages: Value,
    /// Tool definitions (`[{ type: "function", function: { ... } }]`), optional.
    pub tools: Option<Value>,
    /// Sampling temperature; the route defaults it to a low value for tool calling.
    pub temperature: Option<f64>,
    /// Per-request model override; falls back to the configured chat model.
    pub model: Option<String>,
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
        })
    }

    /// Reads the key (keychain first, `.env` fallback) and the optional model overrides.
    pub fn from_env() -> Result<Self, LlmError> {
        let key = load_api_key().ok_or(LlmError::MissingKey)?;
        Self::new(
            key,
            std::env::var("ORBIT_LLM_BASE_URL").unwrap_or_else(|_| DEFAULT_GROQ_BASE_URL.to_string()),
            std::env::var("ORBIT_LLM_MODEL").unwrap_or_else(|_| DEFAULT_CHAT_MODEL.to_string()),
            std::env::var("ORBIT_LLM_TRANSCRIBE_MODEL")
                .unwrap_or_else(|_| DEFAULT_TRANSCRIBE_MODEL.to_string()),
        )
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

impl LlmProvider for GroqProvider {
    fn chat<'a>(&'a self, mut request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async move {
            let model = request.model.take().unwrap_or_else(|| self.chat_model.clone());
            let mut payload = json!({
                "model": model,
                "messages": request.messages,
                "tool_choice": "auto",
                "temperature": request.temperature.unwrap_or(0.2),
            });
            if let Some(tools) = request.tools {
                payload["tools"] = tools;
            }

            let response = self
                .http
                .post(format!("{}/chat/completions", self.base_url))
                .bearer_auth(&self.api_key)
                .json(&payload)
                .send()
                .await
                .map_err(|_| LlmError::Http)?;

            let status = response.status();
            if !status.is_success() {
                return Err(Self::upstream_error(status));
            }

            response.json::<Value>().await.map_err(|_| LlmError::BadResponse)
        })
    }

    fn transcribe<'a>(&'a self, audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async move {
            let mime = if audio.mime.is_empty() {
                "application/octet-stream".to_string()
            } else {
                audio.mime.clone()
            };

            let part = Part::bytes(audio.bytes)
                .file_name(audio.filename)
                .mime_str(&mime)
                .map_err(|_| LlmError::BadRequest("Tipo de audio no soportado.".to_string()))?;

            let form = Form::new()
                .part("file", part)
                .text("model", self.transcribe_model.clone())
                .text("language", audio.language)
                .text("response_format", "json");

            let response = self
                .http
                .post(format!("{}/audio/transcriptions", self.base_url))
                .bearer_auth(&self.api_key)
                .multipart(form)
                .send()
                .await
                .map_err(|_| LlmError::Http)?;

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
