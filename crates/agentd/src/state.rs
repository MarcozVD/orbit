//! Everything one request needs, built once at startup.
//!
//! [`AppState::build`] is the production path: it reads keys from the environment, the JWT
//! verification material and the prompts. [`AppState::from_parts`] is the seam the tests use to
//! inject a scripted router and an HS256 verifier — no network and no key.

use crate::agents::PromptBook;
use crate::auth::{AuthError, Verifier};
use crate::cache::Cache;
use crate::config::Config;
use crate::limits::{Concurrency, Quotas};
use crate::observability::Recorder;
use crate::router::Router;
use crate::secrets::{SecretError, Secrets};

/// Why the server refused to start.
#[derive(Debug, thiserror::Error)]
pub enum StartupError {
    #[error("invalid key configuration: {0}")]
    Secrets(#[from] SecretError),
    #[error("invalid token configuration: {0}")]
    Auth(#[from] AuthError),
    #[error("invalid configuration: {0}")]
    Config(String),
}

/// Shared state of the agent routes.
pub struct AppState {
    pub config: Config,
    pub router: Router,
    pub verifier: Verifier,
    pub quotas: Quotas,
    pub concurrency: Concurrency,
    pub cache: Cache,
    pub recorder: Recorder,
    pub prompts: PromptBook,
    /// Kept only to redact anything that could carry a key before it is logged.
    pub secrets: Secrets,
}

impl AppState {
    /// Production builder. Reads the key variables named by the configuration, verifies the JWT
    /// material and loads the prompts.
    pub fn build(config: Config) -> Result<Self, StartupError> {
        let mut names = Vec::new();
        for (_, pair) in config.model_pairs() {
            names.push(pair.primary.key_env.clone());
            if let Some(fallback) = &pair.fallback {
                names.push(fallback.key_env.clone());
            }
        }
        names.sort();
        names.dedup();
        let secrets = Secrets::from_env(names)?;
        let verifier = Verifier::from_config(&config.auth)?;
        Ok(Self::with_credentials(config, verifier, secrets))
    }

    pub(crate) fn with_credentials(config: Config, verifier: Verifier, secrets: Secrets) -> Self {
        let router = Router::from_config(&config, &secrets);
        Self::assemble(config, router, verifier, secrets)
    }

    /// Test seam: the caller brings the router (scripted) and the verifier.
    pub fn from_parts(config: Config, router: Router, verifier: Verifier) -> Self {
        Self::assemble(config, router, verifier, Secrets::default())
    }

    fn assemble(config: Config, router: Router, verifier: Verifier, secrets: Secrets) -> Self {
        let quotas = Quotas::new(config.limits.clone(), config.global.clone());
        let concurrency = Concurrency::new(
            config.guards.concurrency_per_account,
            config.guards.concurrency_global,
        );
        let cache = Cache::new(config.cache.ttl_seconds, config.cache.max_entries);
        let recorder = Recorder::new(config.records_file.clone());
        let prompts = PromptBook::load(&config.prompts_dir);
        Self {
            config,
            router,
            verifier,
            quotas,
            concurrency,
            cache,
            recorder,
            prompts,
            secrets,
        }
    }

    /// Levels that have no usable key, for `/healthz`. Names only, never values.
    pub fn missing_models(&self) -> Vec<String> {
        self.router
            .status()
            .into_iter()
            .filter(|level| !level.ready)
            .map(|level| level.level.to_string())
            .collect()
    }
}
