//! `llm` — the assistant's bridge to the model provider.
//!
//! This crate exists for one security reason (L1.1, L4.12): the model key must not leave the
//! core. The webview never sees it. It exposes an axum [`router`] under `/api/assistant/*`:
//!
//! - `POST /api/assistant/chat` — forwards messages + tool definitions to the connected provider
//!   and returns the response in the OpenAI shape. The agent loop lives in the TypeScript app.
//! - `POST /api/assistant/transcribe` — raw audio → text (Groq Whisper or any compatible).
//! - `GET  /api/assistant/status` — `{ connected, model, kind, has_key, limits, tool_calls }`.
//! - `POST /api/assistant/test` — a minimal call that proves the key and connection work and
//!   detects whether the model accepts tools (T43).
//! - `GET  /api/assistant/config` — the saved provider without the key (T43).
//! - `PUT  /api/assistant/config` — saves kind, base URL, model, fallback and limits (T43).
//! - `POST /api/assistant/key` / `DELETE /api/assistant/key` — key in the OS keychain (T43).
//!
//! Every route enforces the local-only rules of `.team/CONTRATOS.md` §3 and L4.4: `127.0.0.1`
//! bind is the host's job, and here the token, `Host` and `Origin` are checked per request.
//! Provider calls are behind [`LlmProvider`], so the tests run with no network.
//!
//! Decision D10 chose Groq for the demo; `CONTRATOS.md` §13b allows any OpenAI-compatible
//! provider and Anthropic (D64). The key is read from the OS keychain (service `orbit`) with a
//! `.env` fallback for development (D13). The configuration file never holds the key.

mod anthropic;
mod config;
mod error;
mod limit;
mod provider;
mod routes;
pub mod secrets;
mod transcription;

use std::path::PathBuf;
use std::sync::{Arc, RwLock};

use axum::extract::DefaultBodyLimit;
use axum::middleware;
use axum::routing::{get, post};
use axum::Router;

pub use anthropic::AnthropicProvider;
pub use config::load as load_provider_config;
pub use config::{default_path, Limits, ProviderConfig, ProviderKind};
pub use error::LlmError;
pub use provider::{
    AudioInput, BoxFuture, ChatRequest, GroqProvider, LlmProvider, NoModelProvider,
    DEFAULT_CHAT_MODEL, DEFAULT_GROQ_BASE_URL, DEFAULT_TRANSCRIBE_MODEL,
};

/// Minimum length of the local token accepted by the assistant routes (L4.4). The host API
/// issues a 64-char hex token; anything shorter than this is treated as a misconfiguration.
pub const MIN_TOKEN_BYTES: usize = 16;

/// What the routes use on each call: the saved configuration and the provider built from it.
/// Swapped atomically when the person saves settings, so an in-flight request keeps the provider
/// it started with and the next one sees the new model (T43).
struct Settings {
    config: ProviderConfig,
    provider: Arc<dyn LlmProvider>,
}

/// Shared state of the assistant routes.
///
/// The host API builds it with its own local token (so both sides agree) and the provider it
/// wants. [`LlmState::from_env`] is the zero-config path: token from `ORBIT_API_TOKEN`
/// (or `ORBIT_TOKEN`) and the saved provider (or Groq when a key exists). `new` and `from_env`
/// reject an empty or too-short token, so the guard can never be opened by `""`.
#[derive(Clone)]
pub struct LlmState {
    /// Local token required in `X-Orbit-Token` (L4.4). Never sent back to the client.
    pub token: String,
    settings: Arc<RwLock<Settings>>,
    /// Where the JSON config lives; `None` means the platform path at save time.
    config_path: Option<PathBuf>,
    use_system_credentials: bool,
    /// Pace of the assistant routes, in this app process (H12).
    limits: Arc<limit::RateLimit>,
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
        let config = ProviderConfig {
            model: chat_model.into(),
            ..ProviderConfig::default()
        };
        Ok(Self {
            token: validate_token(token.into())?,
            settings: Arc::new(RwLock::new(Settings { config, provider })),
            config_path: None,
            use_system_credentials: false,
            limits: Arc::new(limit::RateLimit::new()),
        })
    }

    /// Builds the state for an already-validated host token (the API's 64-hex token), reading
    /// the saved configuration and the key from the OS keychain. Falls back to
    /// [`NoModelProvider`] when there is no key.
    pub fn for_token(token: impl Into<String>) -> Result<Self, LlmError> {
        let path = config::default_path();
        let mut config = config::load(&path);
        // The demo and portable runs may pin the second model by environment (T41/T47); it wins
        // over the file so a fresh install needs no manual edit.
        if let Ok(model) = std::env::var("ORBIT_LLM_FALLBACK_MODEL") {
            if !model.trim().is_empty() {
                config.fallback_model = Some(model.trim().to_string());
            }
        }
        Ok(Self {
            token: validate_token(token.into())?,
            settings: Arc::new(RwLock::new(Settings {
                provider: provider_for(&config)?,
                config,
            })),
            config_path: Some(path),
            use_system_credentials: true,
            limits: Arc::new(limit::RateLimit::new()),
        })
    }

    /// Builds the state from the environment. Requires a local token so the routes are never
    /// mounted unprotected (L4.4).
    pub fn from_env() -> Result<Self, LlmError> {
        let token = std::env::var("ORBIT_API_TOKEN")
            .or_else(|_| std::env::var("ORBIT_TOKEN"))
            .map_err(|_| {
                LlmError::BadRequest(
                    "Falta ORBIT_API_TOKEN: la API local no se monta sin token.".to_string(),
                )
            })?;
        Self::for_token(token)
    }

    /// Tests and portable installs point the config at a temporary file.
    pub fn with_config_path(mut self, path: impl Into<PathBuf>) -> Self {
        self.config_path = Some(path.into());
        self
    }

    /// The saved configuration, without the key.
    pub fn config(&self) -> ProviderConfig {
        self.settings
            .read()
            .map(|settings| settings.config.clone())
            .unwrap_or_default()
    }

    /// A snapshot of the current provider, so the caller does not hold the lock across `.await`.
    pub fn provider(&self) -> Arc<dyn LlmProvider> {
        self.settings
            .read()
            .map(|settings| settings.provider.clone())
            .unwrap_or_else(|_| Arc::new(NoModelProvider))
    }

    /// Local pace of the assistant routes (H12); the guard middleware uses it per request.
    pub(crate) fn rate_limit(&self) -> &limit::RateLimit {
        &self.limits
    }

    fn key_hint(&self, kind: ProviderKind) -> Option<String> {
        if self.use_system_credentials {
            secrets::key_hint(kind)
        } else {
            None
        }
    }

    /// Saves the configuration (validated by the route), rebuilds the provider and persists it.
    /// The key is not part of the config: it is already in the keychain.
    pub fn apply(&self, config: ProviderConfig) -> Result<ProviderConfig, LlmError> {
        config.validate()?;
        let previous = self.config();
        let host_changed = crate::provider::base_host(&previous.base_url)
            != crate::provider::base_host(&config.base_url);
        if self.use_system_credentials && host_changed {
            // A key belongs to the service it was given for. Moving the base URL to another host
            // must not hand that key (keychain or `.env`) to the new one: it is forgotten and the
            // person types it again (T43 security review).
            secrets::delete_key(previous.kind)?;
        }
        let provider = if host_changed {
            Arc::new(NoModelProvider)
        } else if !self.use_system_credentials {
            self.provider()
        } else {
            provider_for(&config)?
        };
        if let Some(path) = &self.config_path {
            config::save(path, &config)?;
        }
        *self.settings.write().map_err(|_| LlmError::Config)? = Settings {
            config: config.clone(),
            provider,
        };
        Ok(config)
    }

    /// Writes the key of the current provider in the OS keychain and rebuilds the provider, so
    /// the next call uses it. A blank key is rejected here: forgetting the key has its own path.
    pub fn save_key(&self, key: &str) -> Result<ProviderConfig, LlmError> {
        if key.trim().is_empty() {
            return Err(LlmError::BadRequest(
                "La clave del modelo no puede estar vacía.".to_string(),
            ));
        }
        if !self.use_system_credentials {
            return Err(LlmError::Keychain);
        }
        let config = self.config();
        secrets::store_key(config.kind, key)?;
        let provider = provider_for(&config)?;
        *self.settings.write().map_err(|_| LlmError::Config)? = Settings {
            config: config.clone(),
            provider,
        };
        Ok(config)
    }

    /// Forgets the key of the current provider (T43). A missing entry is not an error.
    pub fn forget_key(&self) -> Result<ProviderConfig, LlmError> {
        if !self.use_system_credentials {
            return Err(LlmError::Keychain);
        }
        let config = self.config();
        secrets::delete_key(config.kind)?;
        let provider = provider_for(&config)?;
        *self.settings.write().map_err(|_| LlmError::Config)? = Settings {
            config: config.clone(),
            provider,
        };
        Ok(config)
    }

    /// Records the result of a connection test (tool support) without touching the key.
    fn set_tool_calls(
        &self,
        tested: &Arc<dyn LlmProvider>,
        supported: bool,
    ) -> Result<ProviderConfig, LlmError> {
        let mut settings = self.settings.write().map_err(|_| LlmError::Config)?;
        if !Arc::ptr_eq(tested, &settings.provider) {
            return Err(LlmError::BadRequest(
                "El proveedor cambió durante la prueba. Vuelve a probar la conexión.".into(),
            ));
        }
        let mut config = settings.config.clone();
        config.tool_calls = supported;
        if let Some(path) = &self.config_path {
            config::save(path, &config)?;
        }
        settings.config = config.clone();
        Ok(config)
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

/// Builds the provider the configuration asks for. Without a key it is the no-model provider:
/// the assistant is off but the app never breaks (§13b).
fn provider_for(config: &ProviderConfig) -> Result<Arc<dyn LlmProvider>, LlmError> {
    let key = secrets::load_key(config.kind).or_else(|| {
        if config.kind != ProviderKind::Groq
            || config.base_url.trim_end_matches('/') != DEFAULT_GROQ_BASE_URL
        {
            return None;
        }
        let directory = secrets::agent_config_directory()?;
        secrets::read_agent_keys(&directory)
            .ok()?
            .remove("GROQ_API_KEY")
    });
    let Some(key) = key else {
        return Ok(Arc::new(NoModelProvider));
    };
    match config.kind {
        ProviderKind::Groq | ProviderKind::OpenAi => Ok(Arc::new(
            GroqProvider::new(
                key,
                config.base_url.clone(),
                config.model.clone(),
                transcription_model(config, std::env::var("ORBIT_LLM_TRANSCRIBE_MODEL").ok()),
            )?
            .with_fallback(config.fallback_model.clone()),
        )),
        ProviderKind::Anthropic => Ok(Arc::new(AnthropicProvider::new(
            key,
            config.base_url.clone(),
            config.model.clone(),
            config.fallback_model.clone(),
        ))),
    }
}

fn transcription_model(config: &ProviderConfig, configured: Option<String>) -> String {
    if let Some(model) = configured
        .map(|model| model.trim().to_owned())
        .filter(|model| {
            !model.is_empty() && model.len() <= 120 && !model.chars().any(char::is_control)
        })
    {
        return model;
    }
    if config.kind == ProviderKind::OpenAi
        && crate::provider::base_host(&config.base_url).as_deref() == Some("api.openai.com")
    {
        return "gpt-transcribe".into();
    }
    DEFAULT_TRANSCRIBE_MODEL.into()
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
        .route(
            "/api/assistant/config",
            get(routes::config_get).put(routes::config_put),
        )
        .route(
            "/api/assistant/key",
            post(routes::key_save).delete(routes::key_delete),
        )
        .layer(middleware::from_fn_with_state(
            state.clone(),
            routes::limited,
        ))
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

    #[test]
    fn the_state_keeps_the_model_it_was_built_with() {
        let state = LlmState::new("a".repeat(MIN_TOKEN_BYTES), "model", provider()).expect("state");
        assert_eq!(state.config().model, "model");
        assert!(!state.provider().has_key());
    }

    #[test]
    fn transcription_model_matches_the_endpoint_and_accepts_an_override() {
        let groq = ProviderConfig::default();
        let openai = ProviderConfig::for_kind(ProviderKind::OpenAi);
        assert_eq!(transcription_model(&groq, None), DEFAULT_TRANSCRIBE_MODEL);
        assert_eq!(transcription_model(&openai, None), "gpt-transcribe");
        assert_eq!(
            transcription_model(&openai, Some(" another-model ".into())),
            "another-model"
        );
    }

    #[test]
    fn an_explicit_provider_never_has_access_to_the_system_credentials() {
        let state = LlmState::new("a".repeat(MIN_TOKEN_BYTES), "model", provider()).expect("state");
        assert!(matches!(
            state.save_key("fictitious-test-key"),
            Err(LlmError::Keychain)
        ));
        assert!(matches!(state.forget_key(), Err(LlmError::Keychain)));
    }
}
