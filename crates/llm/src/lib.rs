//! `llm` — the assistant's bridge to the model provider.
//!
//! This crate exists for one security reason (L1.1, L4.12): the model key must not leave the
//! core. The webview never sees it. It exposes an axum [`router`] with four routes under
//! `/api/assistant/*`:
//!
//! - `POST /api/assistant/chat` — forwards messages + tool definitions to Groq and returns the
//!   response unchanged. The agent loop lives in the TypeScript app.
//! - `POST /api/assistant/transcribe` — raw audio → text with Groq Whisper.
//! - `GET  /api/assistant/status` — `{ connected, model }` for the "modelo conectado" indicator.
//! - `POST /api/assistant/test` — a minimal call that proves the key and connection work.
//!
//! Every route enforces the local-only rules of `.team/CONTRATOS.md` §3 and L4.4: `127.0.0.1`
//! bind is the host's job, and here the token, `Host` and `Origin` are checked per request.
//! Provider calls are behind [`LlmProvider`], so the tests run with no network.
//!
//! Decision D10 chose Groq for chat with tools and Whisper; `CONTRATOS.md` §13b allows any
//! OpenAI-compatible provider, and the key is read from the OS keychain (service `orbit`) with a
//! `.env` fallback for development (D13).

mod error;
mod provider;
mod routes;
pub mod secrets;

use std::sync::Arc;

use axum::extract::DefaultBodyLimit;
use axum::middleware;
use axum::routing::{get, post};
use axum::Router;

pub use error::LlmError;
pub use provider::{
    AudioInput, BoxFuture, ChatRequest, GroqProvider, LlmProvider, NoModelProvider,
    DEFAULT_CHAT_MODEL, DEFAULT_GROQ_BASE_URL, DEFAULT_TRANSCRIBE_MODEL,
};

/// Shared state of the assistant routes.
///
/// The host API builds it with its own local token (so both sides agree) and the provider it
/// wants. [`LlmState::from_env`] is the zero-config path: token from `ORBIT_API_TOKEN`
/// (or `ORBIT_TOKEN`) and a Groq provider when a key exists.
#[derive(Clone)]
pub struct LlmState {
    /// Local token required in `X-Orbit-Token` (L4.4). Never sent back to the client.
    pub token: String,
    /// Name shown in the "modelo conectado" indicator (§13b).
    pub chat_model: String,
    provider: Arc<dyn LlmProvider>,
}

impl LlmState {
    /// Builds the state explicitly. Used by the host API and by the tests.
    pub fn new(
        token: impl Into<String>,
        chat_model: impl Into<String>,
        provider: Arc<dyn LlmProvider>,
    ) -> Self {
        Self {
            token: token.into(),
            chat_model: chat_model.into(),
            provider,
        }
    }

    /// Builds the state from the environment. Requires a local token so the routes are never
    /// mounted unprotected (L4.4). Without a model key it falls back to [`NoModelProvider`].
    pub fn from_env() -> Result<Self, LlmError> {
        let token = std::env::var("ORBIT_API_TOKEN")
            .or_else(|_| std::env::var("ORBIT_TOKEN"))
            .map_err(|_| {
                LlmError::BadRequest(
                    "Falta ORBIT_API_TOKEN: la API local no se monta sin token.".to_string(),
                )
            })?;

        let chat_model =
            std::env::var("ORBIT_LLM_MODEL").unwrap_or_else(|_| DEFAULT_CHAT_MODEL.to_string());

        let provider: Arc<dyn LlmProvider> = match GroqProvider::from_env() {
            Ok(provider) => Arc::new(provider),
            Err(LlmError::MissingKey) => Arc::new(NoModelProvider),
            Err(error) => return Err(error),
        };

        Ok(Self {
            token,
            chat_model,
            provider,
        })
    }

    /// Exposes the provider to the host when it needs to check the connection itself.
    pub fn provider(&self) -> &Arc<dyn LlmProvider> {
        &self.provider
    }
}

/// Mounts the assistant routes on a fresh [`Router`].
///
/// The host API merges this with `Router::merge` (or nests it) and serves it on `127.0.0.1`.
/// The guard here is self-contained so the routes are safe even if the host forgets its own.
pub fn router(state: LlmState) -> Router {
    Router::new()
        .route("/api/assistant/chat", post(routes::chat))
        .route(
            "/api/assistant/transcribe",
            post(routes::transcribe).layer(DefaultBodyLimit::max(routes::MAX_AUDIO_BYTES)),
        )
        .route("/api/assistant/status", get(routes::status))
        .route("/api/assistant/test", post(routes::test))
        .layer(middleware::from_fn_with_state(state.clone(), routes::guard))
        .with_state(state)
}
