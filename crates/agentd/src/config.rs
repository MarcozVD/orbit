//! Server-side configuration of `agentd` (D80, D81). Everything is data in a file the person
//! keeps on their server; nothing about models, limits or prices is compiled in.
//!
//! Keys are **never** in this file: a target names the environment variable that holds its key
//! (`key_env`), so a configuration file can be shared or backed up without leaking anything.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use serde::Deserialize;

/// A configured model call: where it goes, which model and which environment variable holds the
/// key. `provider` is only a label for logs and metrics.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Target {
    pub provider: String,
    pub base_url: String,
    pub model: String,
    /// Name of the environment variable with the key. Never the key itself.
    pub key_env: String,
    /// USD per million input tokens, to estimate cost in the record. Optional.
    // HUECO: unknown for Tokenharbor/TokenRouter/Groq, so it defaults to 0.0 and every record says
    // `cost_usd: 0.0`; fill it in `agentd.toml` (or ship a price table) or the global spend cap
    // never triggers.
    #[serde(default)]
    pub input_cost_per_mtok: f64,
    /// USD per million output tokens.
    #[serde(default)]
    pub output_cost_per_mtok: f64,
}

/// Principal and fallback for one level (D81).
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct ModelPair {
    pub primary: Target,
    pub fallback: Option<Target>,
}

/// The three levels of D81. `long` shares the medium model but keeps its own entry, because the
/// Lector may move to a bigger window later without touching the rest.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Models {
    #[serde(default)]
    pub fast: ModelPair,
    #[serde(default)]
    pub medium: ModelPair,
    #[serde(default)]
    pub long: ModelPair,
    #[serde(default)]
    pub strong: ModelPair,
}

impl Default for ModelPair {
    /// DeepSeek V4.1 Flash on Tokenharbor with TokenRouter as the backup (D81).
    fn default() -> Self {
        let flash = |provider: &str, key_env: &str, model: &str| Target {
            provider: provider.to_string(),
            base_url: if provider == "tokenrouter" {
                "https://api.tokenrouter.com/v1".to_string()
            } else {
                "https://tokenharbor.ai/v1".to_string()
            },
            model: model.to_string(),
            key_env: key_env.to_string(),
            input_cost_per_mtok: 0.0,
            output_cost_per_mtok: 0.0,
        };
        Self {
            primary: flash(
                "tokenharbor",
                "TOKENHARBOR_API_KEY",
                "deepseek-v4.1-flash-1017",
            ),
            fallback: Some(flash(
                "tokenrouter",
                "TOKENROUTER_API_KEY",
                "deepseek-v4.1-flash",
            )),
        }
    }
}

impl Default for Models {
    /// The plantel agreed in D81, used when the file omits `[models]`.
    fn default() -> Self {
        let deepseek = |provider: &str, key_env: &str, model: &str| Target {
            provider: provider.to_string(),
            base_url: if provider == "tokenrouter" {
                "https://api.tokenrouter.com/v1".to_string()
            } else {
                "https://tokenharbor.ai/v1".to_string()
            },
            model: model.to_string(),
            key_env: key_env.to_string(),
            input_cost_per_mtok: 0.0,
            output_cost_per_mtok: 0.0,
        };
        let flash = ModelPair {
            primary: deepseek(
                "tokenharbor",
                "TOKENHARBOR_API_KEY",
                "deepseek-v4.1-flash-1017",
            ),
            fallback: Some(deepseek(
                "tokenrouter",
                "TOKENROUTER_API_KEY",
                "deepseek-v4.1-flash",
            )),
        };
        let strong = ModelPair {
            primary: Target {
                provider: "groq".to_string(),
                base_url: "https://api.groq.com/openai/v1".to_string(),
                model: "openai/gpt-oss-120b".to_string(),
                key_env: "GROQ_API_KEY".to_string(),
                input_cost_per_mtok: 0.0,
                output_cost_per_mtok: 0.0,
            },
            fallback: Some(deepseek(
                "tokenharbor",
                "TOKENHARBOR_API_KEY",
                "deepseek-v4.1-flash-1017",
            )),
        };
        Self {
            fast: flash.clone(),
            medium: flash.clone(),
            long: flash,
            strong,
        }
    }
}

/// What a plan may spend (D80): tokens per day for the account and output tokens per request.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub day_tokens: u64,
    pub request_output_tokens: u64,
    /// Seats of the account, for `team` (400 000 per seat). 1 when absent.
    #[serde(default = "one")]
    pub seats_included: u64,
}

fn one() -> u64 {
    1
}

/// Per-plan limits, by the `plan` claim of the signed token.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Limits {
    pub free: Plan,
    pub pro: Plan,
    pub team: Plan,
}

impl Default for Limits {
    // HUECO: the token only carries the account (`sub`), not its seats, so Equipos gets 400 000
    // tokens per account instead of 400 000 per seat; `seats_included` is the seam for the
    // `apps/cloud` reservation to say how many seats the account really has.
    fn default() -> Self {
        Self {
            free: Plan {
                day_tokens: 40_000,
                request_output_tokens: 4_000,
                seats_included: 1,
            },
            pro: Plan {
                day_tokens: 400_000,
                request_output_tokens: 8_000,
                seats_included: 1,
            },
            team: Plan {
                day_tokens: 400_000,
                request_output_tokens: 8_000,
                seats_included: 1,
            },
        }
    }
}

impl Limits {
    /// The plan named by the token, case-insensitive. Unknown plans are refused, never rounded up.
    pub fn by_name(&self, name: &str) -> Option<&Plan> {
        match name.trim().to_ascii_lowercase().as_str() {
            "free" => Some(&self.free),
            "pro" => Some(&self.pro),
            "team" | "teams" | "equipos" => Some(&self.team),
            _ => None,
        }
    }
}

/// Global daily budget: the token cap always bites; the dollar cap only when every model has a
/// price (a zero price would make it silently useless).
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct GlobalCap {
    /// Hard ceiling of tokens for **all** accounts together, in one UTC day.
    #[serde(default = "default_global_token_cap")]
    pub day_tokens_cap: u64,
    /// Optional dollar ceiling. `0.0` means "not used"; otherwise every target needs a price.
    #[serde(default)]
    pub day_spend_cap_usd: f64,
}

fn default_global_token_cap() -> u64 {
    2_000_000
}

impl Default for GlobalCap {
    fn default() -> Self {
        Self {
            day_tokens_cap: default_global_token_cap(),
            day_spend_cap_usd: 0.0,
        }
    }
}

/// Input and output guards (layer 5).
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Guards {
    #[serde(default = "default_max_input")]
    pub max_input_chars: usize,
    /// Maximum documents (chunks) of one request; each one is one Lector call.
    #[serde(default = "default_max_docs")]
    pub max_documents: usize,
    /// Hard cap of agent calls in one request.
    #[serde(default = "default_max_steps")]
    pub max_steps: usize,
    /// Tokens asked of the model per call, to keep an answer from running away.
    #[serde(default = "default_max_answer_tokens")]
    pub max_answer_tokens: u32,
    /// Wall-clock ceiling of one request, model calls and retries included.
    #[serde(default = "default_total_timeout")]
    pub total_timeout_seconds: u64,
    /// Requests of one account that may run at the same time.
    #[serde(default = "default_per_account")]
    pub concurrency_per_account: u32,
    /// Requests of the whole server that may run at the same time.
    #[serde(default = "default_concurrency_global")]
    pub concurrency_global: u32,
}

fn default_max_input() -> usize {
    12_000
}
fn default_max_docs() -> usize {
    3
}
fn default_max_steps() -> usize {
    8
}
fn default_max_answer_tokens() -> u32 {
    1_500
}
fn default_total_timeout() -> u64 {
    180
}
fn default_per_account() -> u32 {
    2
}
fn default_concurrency_global() -> u32 {
    16
}

impl Default for Guards {
    fn default() -> Self {
        Self {
            max_input_chars: default_max_input(),
            max_documents: default_max_docs(),
            max_steps: default_max_steps(),
            max_answer_tokens: default_max_answer_tokens(),
            total_timeout_seconds: default_total_timeout(),
            concurrency_per_account: default_per_account(),
            concurrency_global: default_concurrency_global(),
        }
    }
}

/// Cache of agent answers by fingerprint (layer 6): short expiry, never the text.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Cache {
    #[serde(default = "default_ttl")]
    pub ttl_seconds: u64,
    #[serde(default = "default_cache_entries")]
    pub max_entries: usize,
}

fn default_ttl() -> u64 {
    600
}
fn default_cache_entries() -> usize {
    512
}

impl Default for Cache {
    fn default() -> Self {
        Self {
            ttl_seconds: default_ttl(),
            max_entries: default_cache_entries(),
        }
    }
}

/// How the signed token of Vercel is verified (layer 4). Asymmetric RS256 is the recommendation;
/// HS256 stays for a local smoke test and is refused unless explicitly configured.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Auth {
    /// `RS256` (public key PEM file) or `HS256` (shared secret env).
    #[serde(default = "default_alg")]
    pub alg: String,
    /// Path to the public key PEM on the server. Read at start, never logged.
    #[serde(default)]
    pub public_key_file: Option<PathBuf>,
    /// Environment variable with the HS256 secret, when `alg = "HS256"`.
    #[serde(default)]
    pub hs256_secret_env: Option<String>,
    /// Explicit opt-in for HS256 (local smoke test only). RS256 ignores it.
    #[serde(default)]
    pub allow_hs256_dev: bool,
    /// Required: the token must carry this issuer.
    #[serde(default)]
    pub issuer: Option<String>,
    /// Required: the token must carry this audience.
    #[serde(default)]
    pub audience: Option<String>,
}

fn default_alg() -> String {
    "RS256".to_string()
}

impl Default for Auth {
    fn default() -> Self {
        Self {
            alg: default_alg(),
            public_key_file: None,
            hs256_secret_env: None,
            allow_hs256_dev: false,
            issuer: None,
            audience: None,
        }
    }
}

/// The whole configuration read from `agentd.toml`.
#[derive(Debug, Clone, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Config {
    #[serde(default = "default_bind")]
    pub bind: String,
    #[serde(default = "default_prompts_dir")]
    pub prompts_dir: PathBuf,
    /// Rules verified per profile, as data (layer 2). Optional.
    #[serde(default)]
    pub rules_dir: Option<PathBuf>,
    /// Where the per-request records are appended as JSON lines. Optional: stdout is always used.
    #[serde(default)]
    pub records_file: Option<PathBuf>,
    /// Environment variable that must match the bearer token of `GET /metrics`.
    #[serde(default)]
    pub metrics_token_env: Option<String>,
    #[serde(default)]
    pub auth: Auth,
    #[serde(default)]
    pub models: Models,
    #[serde(default)]
    pub limits: Limits,
    #[serde(default)]
    pub global: GlobalCap,
    #[serde(default)]
    pub guards: Guards,
    #[serde(default)]
    pub cache: Cache,
    /// Optional per-profile vocabulary, read from `rules/` when `rules_dir` is set.
    #[serde(default)]
    pub profiles: BTreeMap<String, String>,
}

fn default_bind() -> String {
    "127.0.0.1:8787".to_string()
}

fn default_prompts_dir() -> PathBuf {
    PathBuf::from("prompts")
}

impl Default for Config {
    fn default() -> Self {
        Self {
            bind: default_bind(),
            prompts_dir: default_prompts_dir(),
            rules_dir: None,
            records_file: None,
            metrics_token_env: None,
            auth: Auth::default(),
            models: Models::default(),
            limits: Limits::default(),
            global: GlobalCap::default(),
            guards: Guards::default(),
            cache: Cache::default(),
            profiles: BTreeMap::new(),
        }
    }
}

impl Config {
    /// Reads and validates `agentd.toml`.
    pub fn load(path: &Path) -> Result<Self, ConfigError> {
        let text = std::fs::read_to_string(path).map_err(|error| ConfigError::Read {
            path: path.to_path_buf(),
            reason: error.to_string(),
        })?;
        let config: Self = toml::from_str(&text).map_err(|error| ConfigError::Parse {
            path: path.to_path_buf(),
            reason: error.to_string(),
        })?;
        config.validate()?;
        Ok(config)
    }

    /// Refuses a configuration that would run insecurely or silently without a model.
    pub fn validate(&self) -> Result<(), ConfigError> {
        let alg = self.auth.alg.to_ascii_uppercase();
        match alg.as_str() {
            "RS256" => {
                if self.auth.public_key_file.is_none() {
                    return Err(ConfigError::Invalid(
                        "auth.alg = RS256 needs auth.public_key_file (the Vercel public key)"
                            .into(),
                    ));
                }
            }
            "HS256" => {
                if self
                    .auth
                    .hs256_secret_env
                    .as_deref()
                    .unwrap_or("")
                    .is_empty()
                {
                    return Err(ConfigError::Invalid(
                        "auth.alg = HS256 needs auth.hs256_secret_env".into(),
                    ));
                }
                if !self.auth.allow_hs256_dev {
                    return Err(ConfigError::Invalid(
                        "auth.alg = HS256 is only for a local smoke test: set auth.allow_hs256_dev = true or use RS256"
                            .into(),
                    ));
                }
            }
            other => {
                return Err(ConfigError::Invalid(format!(
                    "auth.alg = {other} is not accepted: only RS256 and HS256"
                )))
            }
        }
        // Issuer and audience are mandatory: a token from another project must never be accepted.
        for (name, value) in [
            ("auth.issuer", &self.auth.issuer),
            ("auth.audience", &self.auth.audience),
        ] {
            if value.as_deref().unwrap_or("").trim().is_empty() {
                return Err(ConfigError::Invalid(format!(
                    "{name} is required: the token must come from Orbit"
                )));
            }
        }
        if let Some(name) = &self.metrics_token_env {
            if !crate::secrets::is_env_name(name) {
                return Err(ConfigError::Invalid(format!(
                    "metrics_token_env = {name} is not an environment variable name"
                )));
            }
        }
        let mut priced_targets = 0usize;
        let mut total_targets = 0usize;
        for (tier, pair) in self.model_pairs() {
            for target in std::iter::once(&pair.primary).chain(pair.fallback.iter()) {
                total_targets += 1;
                if target.input_cost_per_mtok > 0.0 && target.output_cost_per_mtok > 0.0 {
                    priced_targets += 1;
                }
                if !target.base_url.starts_with("https://") {
                    return Err(ConfigError::Invalid(format!(
                        "models.{tier}: base_url must be https ({} -> {})",
                        target.provider, target.base_url
                    )));
                }
                if target.model.trim().is_empty() {
                    return Err(ConfigError::Invalid(format!("models.{tier}: empty model")));
                }
                if target.key_env.trim().is_empty() {
                    return Err(ConfigError::Invalid(format!(
                        "models.{tier}: key_env is required"
                    )));
                }
                if target.input_cost_per_mtok < 0.0 || target.output_cost_per_mtok < 0.0 {
                    return Err(ConfigError::Invalid(format!(
                        "models.{tier}: prices cannot be negative"
                    )));
                }
            }
        }
        // The global budget must be effective: tokens always work; dollars only with real prices.
        if self.global.day_tokens_cap == 0 {
            return Err(ConfigError::Invalid(
                "global.day_tokens_cap must be positive: it is the cap that always works".into(),
            ));
        }
        if self.global.day_spend_cap_usd > 0.0 && priced_targets != total_targets {
            return Err(ConfigError::Invalid(format!(
                "global.day_spend_cap_usd = {} needs a price on every model ({} of {total_targets} are priced); set prices or day_spend_cap_usd = 0 and rely on day_tokens_cap",
                self.global.day_spend_cap_usd, priced_targets
            )));
        }
        if self.guards.max_input_chars == 0 || self.guards.max_steps == 0 {
            return Err(ConfigError::Invalid(
                "guards.max_input_chars and guards.max_steps must be positive".into(),
            ));
        }
        if !(1..=180).contains(&self.guards.total_timeout_seconds)
            || self.guards.concurrency_per_account == 0
            || self.guards.concurrency_global == 0
        {
            return Err(ConfigError::Invalid(
                "guards.total_timeout_seconds must be between 1 and 180 and the concurrency limits must be positive".into(),
            ));
        }
        Ok(())
    }

    /// The four levels with their names, for iteration and metrics.
    pub fn model_pairs(&self) -> [(&'static str, &ModelPair); 4] {
        [
            ("fast", &self.models.fast),
            ("medium", &self.models.medium),
            ("long", &self.models.long),
            ("strong", &self.models.strong),
        ]
    }
}

/// Why the server refused to start.
#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("cannot read configuration {path}: {reason}")]
    Read { path: PathBuf, reason: String },
    #[error("cannot parse configuration {path}: {reason}")]
    Parse { path: PathBuf, reason: String },
    #[error("invalid configuration: {0}")]
    Invalid(String),
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with_auth(body: &str) -> String {
        format!(
            r#"
[auth]
alg = "HS256"
hs256_secret_env = "AGENTD_JWT_SECRET"
allow_hs256_dev = true
issuer = "orbit"
audience = "agentd"
{body}
"#
        )
    }

    #[test]
    fn the_d81_models_are_the_default_when_the_file_is_silent() {
        let config: Config = toml::from_str(&with_auth("")).expect("parse");
        assert_eq!(
            config.models.medium.primary.model,
            "deepseek-v4.1-flash-1017"
        );
        assert_eq!(
            config.models.strong.primary.provider, "groq",
            "the Planificador runs on Groq's GPT-OSS-120B (D81)"
        );
        assert_eq!(
            config
                .models
                .strong
                .fallback
                .as_ref()
                .map(|t| t.provider.as_str()),
            Some("tokenharbor")
        );
    }

    #[test]
    fn the_free_plan_limits_come_from_d80() {
        let limits = Limits::default();
        assert_eq!(limits.by_name("free").expect("free").day_tokens, 40_000);
        assert_eq!(
            limits.by_name("free").expect("free").request_output_tokens,
            4_000
        );
        assert_eq!(limits.by_name("PRO").expect("pro").day_tokens, 400_000);
        assert!(
            limits.by_name("enterprise").is_none(),
            "unknown plan is refused"
        );
    }

    #[test]
    fn rs256_without_a_public_key_is_refused() {
        let mut config: Config = toml::from_str(&with_auth("")).expect("parse");
        config.auth.alg = "RS256".into();
        let error = config.validate().expect_err("no key");
        assert!(error.to_string().contains("public_key_file"));
    }

    #[test]
    fn a_plain_http_provider_is_refused() {
        let mut config: Config = toml::from_str(&with_auth("")).expect("parse");
        config.models.strong.primary.base_url = "http://api.groq.com/openai/v1".into();
        let error = config.validate().expect_err("http");
        assert!(error.to_string().contains("https"), "{error}");
    }

    #[test]
    fn a_key_cannot_be_smuggled_into_the_configuration() {
        // Someone may try `key = "sk-..."` instead of naming the environment variable. The file
        // must refuse it loudly instead of ignoring it and confusing whoever configured it.
        let text = with_auth(
            r#"
[models.fast.primary]
provider = "tokenharbor"
base_url = "https://tokenharbor.ai/v1"
model = "deepseek-v4.1-flash-1017"
key_env = "TOKENHARBOR_API_KEY"
key = "sk-not-a-real-key"
"#,
        );
        let error = toml::from_str::<Config>(&text).expect_err("unknown field");
        assert!(error.to_string().contains("key"), "{error}");
        // And the real field is the *name* of the variable, never a value.
        assert_eq!(
            Models::default().fast.primary.key_env,
            "TOKENHARBOR_API_KEY"
        );
    }

    #[test]
    fn limits_of_the_plan_are_case_insensitive() {
        let limits = Limits::default();
        assert!(limits.by_name(" Team ").is_some());
    }

    #[test]
    fn a_dollar_cap_without_prices_is_refused() {
        // The bug P2 found: prices default to 0.0, so the dollar cap would never bite. Either the
        // prices are real or the cap is off and the token cap does the work.
        let text = format!("{}\n[global]\nday_spend_cap_usd = 5.0\n", with_auth(""));
        let config: Config = toml::from_str(&text).expect("parse");
        let error = config.validate().expect_err("unpriced cap");
        assert!(error.to_string().contains("price"), "{error}");
    }

    #[test]
    fn a_priced_dollar_cap_is_accepted() {
        let text = format!(
            r#"{}

[global]
day_spend_cap_usd = 5.0

[models.fast.primary]
provider = "tokenharbor"
base_url = "https://tokenharbor.ai/v1"
model = "deepseek-v4.1-flash-1017"
key_env = "TOKENHARBOR_API_KEY"
input_cost_per_mtok = 0.30
output_cost_per_mtok = 1.20

[models.medium.primary]
provider = "tokenharbor"
base_url = "https://tokenharbor.ai/v1"
model = "deepseek-v4.1-flash-1017"
key_env = "TOKENHARBOR_API_KEY"
input_cost_per_mtok = 0.30
output_cost_per_mtok = 1.20

[models.long.primary]
provider = "tokenharbor"
base_url = "https://tokenharbor.ai/v1"
model = "deepseek-v4.1-flash-1017"
key_env = "TOKENHARBOR_API_KEY"
input_cost_per_mtok = 0.30
output_cost_per_mtok = 1.20

[models.strong.primary]
provider = "groq"
base_url = "https://api.groq.com/openai/v1"
model = "openai/gpt-oss-120b"
key_env = "GROQ_API_KEY"
input_cost_per_mtok = 0.33
output_cost_per_mtok = 0.71
"#,
            with_auth("")
        );
        let config: Config = toml::from_str(&text).expect("parse");
        config.validate().expect("priced cap is valid");
    }

    #[test]
    fn the_global_token_cap_cannot_be_zero() {
        let text = format!("{}\n[global]\nday_tokens_cap = 0\n", with_auth(""));
        let config: Config = toml::from_str(&text).expect("parse");
        let error = config.validate().expect_err("zero cap");
        assert!(error.to_string().contains("day_tokens_cap"), "{error}");
    }

    #[test]
    fn issuer_and_audience_are_mandatory() {
        let mut config: Config = toml::from_str(&with_auth("")).expect("parse");
        config.auth.audience = None;
        let error = config.validate().expect_err("no audience");
        assert!(error.to_string().contains("audience"), "{error}");
        config.auth.audience = Some("agentd".into());
        config.auth.issuer = Some("  ".into());
        let error = config.validate().expect_err("blank issuer");
        assert!(error.to_string().contains("issuer"), "{error}");
    }

    #[test]
    fn hs256_is_refused_without_the_local_flag() {
        let mut config: Config = toml::from_str(&with_auth("")).expect("parse");
        config.auth.allow_hs256_dev = false;
        let error = config.validate().expect_err("hs256");
        assert!(error.to_string().contains("HS256"), "{error}");
    }

    #[test]
    fn the_timeout_and_concurrency_must_be_positive() {
        let mut config: Config = toml::from_str(&with_auth("")).expect("parse");
        config.guards.total_timeout_seconds = 0;
        assert!(config.validate().is_err());
        config.guards.total_timeout_seconds = 180;
        config.guards.concurrency_global = 0;
        assert!(config.validate().is_err());
    }

    #[test]
    fn the_shipped_example_configuration_is_valid() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("agentd.example.toml");
        let config = Config::load(&path).expect("the example must parse and validate");
        assert_eq!(config.bind, "127.0.0.1:8787");
        assert_eq!(config.auth.alg, "RS256");
        assert!(config.auth.public_key_file.is_some());
        assert_eq!(config.global.day_spend_cap_usd, 0.0);
        assert!(config.global.day_tokens_cap > 0);
    }
}
