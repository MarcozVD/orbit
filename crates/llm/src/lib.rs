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

/// Minimum length of the local token accepted by the assistant routes (L4.4). The host API
/// issues a 64-char hex token; anything shorter than this is treated as a misconfiguration.
pub const MIN_TOKEN_BYTES: usize = 16;

/// Shared state of the assistant routes.
///
/// The host API builds it with its own local token (so both sides agree) and the provider it
/// wants. [`LlmState::from_env`] is the zero-config path: token from `ORBIT_API_TOKEN`
/// (or `ORBIT_TOKEN`) and a Groq provider when a key exists. `new` and `from_env` reject an
/// empty or too-short token, so the guard can never be opened by `""`.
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
    ///
    /// Returns [`LlmError::BadRequest`] when the token is empty or shorter than
    /// [`MIN_TOKEN_BYTES`], so the routes are never mounted with a token that opens the guard.
    pub fn new(
        token: impl Into<String>,
        chat_model: impl Into<String>,
        provider: Arc<dyn LlmProvider>,
    ) -> Result<Self, LlmError> {
        Ok(Self {
            token: validate_token(token.into())?,
            chat_model: chat_model.into(),
            provider,
        })
    }

    /// Builds the state for an already-validated host token (the API's 64-hex token), reading the
    /// key and models from the environment. Falls back to [`NoModelProvider`] when there is no key.
    pub fn for_token(token: impl Into<String>) -> Result<Self, LlmError> {
        let chat_model =
            std::env::var("ORBIT_LLM_MODEL").unwrap_or_else(|_| DEFAULT_CHAT_MODEL.to_string());
        Ok(Self {
            token: validate_token(token.into())?,
            chat_model,
            provider: provider_from_env()?,
        })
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

        Ok(Self {
            token: validate_token(token)?,
            chat_model,
            provider: provider_from_env()?,
        })
    }

    /// Exposes the provider to the host when it needs to check the connection itself.
    pub fn provider(&self) -> &Arc<dyn LlmProvider> {
        &self.provider
    }
}

/// Rejects an empty, too-short or whitespace-bearing token (L4.4).
fn validate_token(token: String) -> Result<String, LlmError> {
    if token.len() < MIN_TOKEN_BYTES
        || token
            .chars()
            .any(|character| character.is_whitespace() || character.is_control())
    {
        return Err(LlmError::BadRequest(
            "El token local falta o es demasiado corto: no se montan las rutas del asistente."
                .to_string(),
        ));
    }
    Ok(token)
}

/// Reads the key from the keychain/`.env` (D13) and builds the Groq provider, or the no-model
/// provider when there is no key (§13b).
fn provider_from_env() -> Result<Arc<dyn LlmProvider>, LlmError> {
    match GroqProvider::from_env() {
        Ok(provider) => Ok(Arc::new(provider)),
        Err(LlmError::MissingKey) => Ok(Arc::new(NoModelProvider)),
        Err(error) => Err(error),
    }
}

/// Mounts the assistant routes on a fresh [`Router`].
///
/// The host API merges this with `Router::merge` and serves it on `127.0.0.1`. The guard here is
/// self-contained so the routes are safe even if the host forgets its own.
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

#[cfg(test)]
mod tests {
    use super::*;

    fn provider() -> Arc<dyn LlmProvider> {
        Arc::new(NoModelProvider)
    }

    #[test]
    fn empty_token_is_rejected() {
        assert!(LlmState::new("", "model", provider()).is_err());
    }

    #[test]
    fn short_token_is_rejected() {
        assert!(LlmState::new("short", "model", provider()).is_err());
    }

    #[test]
    fn whitespace_in_token_is_rejected() {
        assert!(LlmState::new("aaaaaaaa aaaaaaaa", "model", provider()).is_err());
    }

    #[test]
    fn a_long_token_is_accepted() {
        assert!(LlmState::new("a".repeat(MIN_TOKEN_BYTES), "model", provider()).is_ok());
    }
}
