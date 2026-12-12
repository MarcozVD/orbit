//! Layer 7 (router): one level per agent, each with a principal and a backup model (D81).
//!
//! Every target is an OpenAI-compatible endpoint built with [`llm::GroqProvider`], the same client
//! the desktop app uses: it refuses unsafe URLs (SSRF), retries a 429 with the provider's own
//! `Retry-After`, and knows when a daily quota is gone. When the principal of a level fails with
//! something retrying cannot fix (daily quota, 5xx, network, missing key), the backup takes over.
//!
//! Nothing here reads a key from a file: the caller passes [`Secrets`], already loaded.

use std::collections::BTreeMap;
use std::sync::Arc;

use llm::{ChatRequest, GroqProvider, LlmError, LlmProvider};
use serde_json::Value;

use crate::auth::Principal;
use crate::config::{Config, Plan, Target};
use crate::limits::{LimitError, Quotas};
use crate::secrets::Secrets;

/// The four model levels of D81.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Level {
    /// Conversador.
    Fast,
    /// Sintetizador and Clasificador.
    Medium,
    /// Lector.
    Long,
    /// Planificador.
    Strong,
}

impl Level {
    pub fn as_str(self) -> &'static str {
        match self {
            Level::Fast => "fast",
            Level::Medium => "medium",
            Level::Long => "long",
            Level::Strong => "strong",
        }
    }

    pub fn parse(name: &str) -> Option<Self> {
        match name.trim().to_ascii_lowercase().as_str() {
            "fast" | "rapido" | "rápido" => Some(Level::Fast),
            "medium" | "medio" => Some(Level::Medium),
            "long" | "largo" => Some(Level::Long),
            "strong" | "fuerte" => Some(Level::Strong),
            _ => None,
        }
    }
}

/// One concrete endpoint: the provider client plus the names used in logs and metrics.
pub struct Slot {
    pub provider: Arc<dyn LlmProvider>,
    pub provider_name: String,
    pub model: String,
    pub input_cost_per_mtok: f64,
    pub output_cost_per_mtok: f64,
}

impl Slot {
    /// For tests and for a future local model: any provider with its label.
    pub fn new(
        provider: Arc<dyn LlmProvider>,
        provider_name: impl Into<String>,
        model: impl Into<String>,
    ) -> Self {
        Self {
            provider,
            provider_name: provider_name.into(),
            model: model.into(),
            input_cost_per_mtok: 0.0,
            output_cost_per_mtok: 0.0,
        }
    }

    fn cost(&self, input: u64, output: u64) -> f64 {
        (input as f64 / 1_000_000.0) * self.input_cost_per_mtok
            + (output as f64 / 1_000_000.0) * self.output_cost_per_mtok
    }

    fn from_target(target: &Target, key: String) -> Result<Self, LlmError> {
        // The transcription model is a required argument of the shared client and unused here:
        // `agentd` only chats. Passing the chat model keeps the call honest.
        let provider = GroqProvider::new(
            key,
            target.base_url.clone(),
            target.model.clone(),
            target.model.clone(),
        )?;
        Ok(Self {
            provider: Arc::new(provider),
            provider_name: target.provider.clone(),
            model: target.model.clone(),
            input_cost_per_mtok: target.input_cost_per_mtok,
            output_cost_per_mtok: target.output_cost_per_mtok,
        })
    }
}

/// The slots of one level: principal first, backup second. Empty when no key is available.
#[derive(Default, Clone)]
pub struct LevelRouter {
    pub slots: Vec<Arc<Slot>>,
    /// What the configuration asked for, even when a key is missing (for `/healthz`).
    pub configured: Vec<String>,
    /// Variables named by the configuration but absent from the environment.
    pub missing_keys: Vec<String>,
}

/// A model answer, already read from the provider's JSON.
#[derive(Debug, Clone)]
pub struct Answer {
    pub text: String,
    /// Tool calls the model proposed, if any (`actions` of the Planificador).
    pub tool_calls: Vec<Value>,
    pub model: String,
    pub provider: String,
    pub tokens_in: u64,
    pub tokens_out: u64,
    pub cost_usd: f64,
    /// How many slots were tried; 2 means the backup answered.
    pub attempts: usize,
}

/// Why no model answered.
#[derive(Debug, thiserror::Error)]
pub enum RouterError {
    #[error("no key configured for level {0}")]
    NoModel(&'static str),
    #[error("every model of level {level} failed: {reason}")]
    AllFailed { level: &'static str, reason: String },
    #[error("model provider rate limit or quota reached")]
    ProviderQuota,
    #[error("the provider answered something that is not a chat completion")]
    BadResponse,
    #[error(transparent)]
    Limit(#[from] LimitError),
    #[error("the answer has {used} tokens and the limit is {limit}")]
    TooLong { used: u64, limit: u64 },
    #[error("the request exhausted its {0}-token output budget")]
    OutputBudget(u64),
}

impl RouterError {
    /// Honest Spanish text for the caller. Never the provider body.
    pub fn message(&self) -> String {
        match self {
            RouterError::Limit(error) => error.message(),
            RouterError::NoModel(_) => {
                "El servicio no tiene un modelo configurado para este paso. Avisa a quien administra el servidor.".to_string()
            }
            RouterError::AllFailed { .. } => {
                "Ningún modelo pudo responder ahora mismo. Inténtalo de nuevo en un momento.".to_string()
            }
            RouterError::ProviderQuota => {
                "El proveedor alcanzó su límite de uso. Inténtalo cuando se renueve su cuota.".to_string()
            }
            RouterError::BadResponse => {
                "El modelo devolvió una respuesta que no se pudo leer.".to_string()
            }
            RouterError::TooLong { limit, .. } => format!(
                "La respuesta del modelo superó el máximo de {limit} tokens de tu plan. Prueba con un texto más corto."
            ),
            RouterError::OutputBudget(limit) => format!(
                "La petición agotó el máximo de {limit} tokens de salida de tu plan. Prueba con un texto más corto."
            ),
        }
    }
}

pub(crate) struct Budget<'a> {
    pub quotas: &'a Quotas,
    pub principal: &'a Principal,
    pub plan: &'a Plan,
}

/// The four levels of the server.
pub struct Router {
    levels: BTreeMap<Level, LevelRouter>,
    temperature: f64,
}

impl Router {
    /// Builds every level from the configuration and the keys loaded in memory. A level without
    /// keys is kept with an empty slot list, so `/healthz` can say what is missing instead of
    /// hiding it.
    pub fn from_config(config: &Config, secrets: &Secrets) -> Self {
        let mut levels = BTreeMap::new();
        for (tier, pair) in config.model_pairs() {
            let Some(level) = Level::parse(tier) else {
                continue;
            };
            let mut router = LevelRouter::default();
            for target in std::iter::once(&pair.primary).chain(pair.fallback.iter()) {
                router.configured.push(format!(
                    "{}/{} ({})",
                    target.provider, target.model, target.key_env
                ));
                match secrets.get(&target.key_env) {
                    Some(key) => match Slot::from_target(target, key.to_string()) {
                        Ok(slot) => router.slots.push(Arc::new(slot)),
                        Err(error) => {
                            tracing::warn!(level = tier, %error, "model target could not be built");
                            router.missing_keys.push(target.key_env.clone());
                        }
                    },
                    None => router.missing_keys.push(target.key_env.clone()),
                }
            }
            levels.insert(level, router);
        }
        Self {
            levels,
            temperature: 0.2,
        }
    }

    /// For tests and for a deployment with a single provider.
    pub fn from_slots(levels: impl IntoIterator<Item = (Level, Vec<Slot>)>) -> Self {
        let mut map = BTreeMap::new();
        for (level, slots) in levels {
            map.insert(
                level,
                LevelRouter {
                    configured: slots
                        .iter()
                        .map(|slot| format!("{}/{}", slot.provider_name, slot.model))
                        .collect(),
                    slots: slots.into_iter().map(Arc::new).collect(),
                    missing_keys: Vec::new(),
                },
            );
        }
        Self {
            levels: map,
            temperature: 0.2,
        }
    }

    pub fn level(&self, level: Level) -> Option<&LevelRouter> {
        self.levels.get(&level)
    }

    pub fn is_ready(&self, level: Level) -> bool {
        self.levels
            .get(&level)
            .is_some_and(|router| !router.slots.is_empty())
    }

    /// Calls a level. The principal goes first; only an error that a retry cannot fix moves to the
    /// backup (D81, T47). The answer says which model actually replied.
    pub(crate) async fn complete(
        &self,
        level: Level,
        messages: Value,
        tools: Option<Value>,
        max_output_tokens: u64,
        budget: Budget<'_>,
    ) -> Result<Answer, RouterError> {
        let router = self
            .levels
            .get(&level)
            .ok_or(RouterError::NoModel(level.as_str()))?;
        if router.slots.is_empty() {
            return Err(RouterError::NoModel(level.as_str()));
        }
        // Serialized bytes plus headroom for the provider's chat framing. Avoid a chars/4
        // estimate: punctuation, non-Latin input, and tool schemas can tokenize much more densely.
        let input_estimate = (messages.to_string().len() as u64)
            .saturating_add(
                tools
                    .as_ref()
                    .map_or(0, |tools| tools.to_string().len() as u64),
            )
            .saturating_add(256);
        let estimate = input_estimate.saturating_add(max_output_tokens);

        let mut last_reason = String::from("sin respuesta");
        let total = router.slots.len();
        for (index, slot) in router.slots.iter().enumerate() {
            let reservation = budget.quotas.reserve(
                &budget.principal.sub,
                &budget.principal.plan,
                budget.plan,
                estimate,
                slot.cost(input_estimate, max_output_tokens),
            )?;
            let request = ChatRequest {
                messages: messages.clone(),
                tools: tools.clone(),
                temperature: Some(self.temperature),
                max_tokens: Some(max_output_tokens),
            };
            let result = slot.provider.chat(request).await;
            match &result {
                Ok(value) => {
                    if let Some((input, output)) = reported_usage(value) {
                        budget.quotas.settle(
                            reservation,
                            input.saturating_add(output),
                            slot.cost(input, output),
                        );
                    }
                }
                Err(
                    LlmError::DailyQuota | LlmError::MissingKey | LlmError::Upstream(400..=499),
                ) => {
                    budget.quotas.cancel(reservation);
                }
                // The provider can bill even if the client disconnects, times out, or loses
                // the response. Keep the estimate whenever usage is unknown.
                Err(_) => {}
            }
            match result {
                Ok(value) => {
                    let answer = read_answer(&value, slot, input_estimate, index + 1)?;
                    if answer.tokens_out > max_output_tokens {
                        return Err(RouterError::TooLong {
                            used: answer.tokens_out,
                            limit: max_output_tokens,
                        });
                    }
                    return Ok(answer);
                }
                Err(error) if worth_falling_back(&error) && index + 1 < total => {
                    tracing::warn!(
                        level = level.as_str(),
                        provider = %slot.provider_name,
                        model = %slot.model,
                        %error,
                        "principal failed, trying the backup"
                    );
                    last_reason = error.to_string();
                }
                Err(LlmError::DailyQuota | LlmError::Upstream(429)) => {
                    return Err(RouterError::ProviderQuota);
                }
                Err(error) => {
                    return Err(RouterError::AllFailed {
                        level: level.as_str(),
                        reason: error.to_string(),
                    })
                }
            }
        }
        Err(RouterError::AllFailed {
            level: level.as_str(),
            reason: last_reason,
        })
    }
}

/// Errors where another model can still answer today.
fn worth_falling_back(error: &LlmError) -> bool {
    match error {
        LlmError::DailyQuota | LlmError::MissingKey | LlmError::Http | LlmError::Upstream(429) => {
            true
        }
        LlmError::Upstream(status) => *status >= 500,
        _ => false,
    }
}

fn reported_usage(value: &Value) -> Option<(u64, u64)> {
    let usage = value.get("usage")?;
    Some((
        usage.get("prompt_tokens")?.as_u64()?,
        usage.get("completion_tokens")?.as_u64()?,
    ))
}

fn read_answer(
    value: &Value,
    slot: &Slot,
    input_estimate: u64,
    attempts: usize,
) -> Result<Answer, RouterError> {
    let message = value
        .get("choices")
        .and_then(Value::as_array)
        .and_then(|choices| choices.first())
        .and_then(|choice| choice.get("message"))
        .ok_or(RouterError::BadResponse)?;
    let text = message
        .get("content")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let tool_calls = message
        .get("tool_calls")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if text.trim().is_empty() && tool_calls.is_empty() {
        return Err(RouterError::BadResponse);
    }
    let (tokens_in, tokens_out) = reported_usage(value).unwrap_or_else(|| {
        let output_bytes = text.len()
            + tool_calls
                .iter()
                .map(|call| call.to_string().len())
                .sum::<usize>();
        (input_estimate, (output_bytes as u64).div_ceil(4))
    });
    let cost_usd = slot.cost(tokens_in, tokens_out);
    Ok(Answer {
        text,
        tool_calls,
        model: slot.model.clone(),
        provider: slot.provider_name.clone(),
        tokens_in,
        tokens_out,
        cost_usd,
        attempts,
    })
}

/// Used by the HTTP layer to expose readiness without revealing keys.
#[derive(serde::Serialize, Clone)]
pub struct LevelStatus {
    pub level: &'static str,
    pub ready: bool,
    pub configured: Vec<String>,
    pub missing_keys: Vec<String>,
}

impl Router {
    pub fn status(&self) -> Vec<LevelStatus> {
        self.levels
            .iter()
            .map(|(level, router)| LevelStatus {
                level: level.as_str(),
                ready: !router.slots.is_empty(),
                configured: router.configured.clone(),
                missing_keys: router.missing_keys.clone(),
            })
            .collect()
    }
}

#[cfg(test)]
pub(crate) mod test_support {
    use super::*;
    use llm::BoxFuture;
    use std::sync::Mutex;

    /// A provider that answers with a script instead of the network. Used by the router and
    /// orchestrator tests: no key, no request, no cost.
    pub struct ScriptedProvider {
        responses: Mutex<Vec<Result<Value, LlmError>>>,
        pub calls: Mutex<usize>,
        pub messages: Mutex<Vec<Value>>,
    }

    impl ScriptedProvider {
        pub fn new(responses: Vec<Result<Value, LlmError>>) -> Arc<Self> {
            Arc::new(Self {
                responses: Mutex::new(responses),
                calls: Mutex::new(0),
                messages: Mutex::new(Vec::new()),
            })
        }

        pub fn calls(&self) -> usize {
            *self.calls.lock().unwrap()
        }

        /// The messages array of every call, in order.
        pub fn message_log(&self) -> Vec<Value> {
            self.messages.lock().unwrap().clone()
        }
    }

    impl LlmProvider for ScriptedProvider {
        fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
            Box::pin(async move {
                *self.calls.lock().unwrap() += 1;
                self.messages.lock().unwrap().push(request.messages);
                let mut responses = self.responses.lock().unwrap();
                if responses.is_empty() {
                    return Err(LlmError::Http);
                }
                responses.remove(0)
            })
        }

        fn transcribe<'a>(
            &'a self,
            _audio: llm::AudioInput,
        ) -> BoxFuture<'a, Result<String, LlmError>> {
            Box::pin(async { Err(LlmError::BadRequest("agentd does not transcribe".into())) })
        }

        fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
            Box::pin(async { Ok(()) })
        }

        fn has_key(&self) -> bool {
            true
        }
    }

    /// An OpenAI-shaped answer with a JSON string as content.
    pub fn answer(content: &str) -> Value {
        serde_json::json!({
            "choices": [{ "message": { "role": "assistant", "content": content } }],
            "usage": { "prompt_tokens": 100, "completion_tokens": 50 }
        })
    }

    pub fn tool_answer(tool_calls: Value) -> Value {
        serde_json::json!({
            "choices": [{ "message": { "role": "assistant", "content": "", "tool_calls": tool_calls } }],
            "usage": { "prompt_tokens": 100, "completion_tokens": 20 }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::test_support::*;
    use super::*;
    use serde_json::json;

    async fn complete(
        router: &Router,
        level: Level,
        messages: Value,
    ) -> Result<Answer, RouterError> {
        let config = Config::default();
        let quotas = Quotas::new(config.limits, config.global);
        let principal = Principal {
            sub: "fixture".into(),
            plan: "free".into(),
            expires_at: i64::MAX,
        };
        let plan = quotas.plan(&principal.plan).unwrap();
        router
            .complete(
                level,
                messages,
                None,
                4_000,
                Budget {
                    quotas: &quotas,
                    principal: &principal,
                    plan: &plan,
                },
            )
            .await
    }

    #[test]
    fn the_principal_answers_when_it_can() {
        let principal = ScriptedProvider::new(vec![Ok(answer("{\"a\":1}"))]);
        let router = Router::from_slots(vec![(
            Level::Strong,
            vec![Slot::new(
                principal.clone(),
                "tokenharbor",
                "deepseek-v4.1-flash-1017",
            )],
        )]);
        let runtime = tokio::runtime::Runtime::new().expect("runtime");
        let result = runtime
            .block_on(complete(
                &router,
                Level::Strong,
                json!([{ "role": "user", "content": "hola" }]),
            ))
            .expect("answer");
        assert_eq!(result.model, "deepseek-v4.1-flash-1017");
        assert_eq!(result.tokens_in, 100);
        assert_eq!(result.tokens_out, 50);
        assert_eq!(principal.calls(), 1);
    }

    #[test]
    fn a_daily_quota_on_the_principal_falls_back_to_the_backup() {
        let principal = ScriptedProvider::new(vec![Err(LlmError::DailyQuota)]);
        let backup = ScriptedProvider::new(vec![Ok(answer("{\"ok\":true}"))]);
        let router = Router::from_slots(vec![(
            Level::Strong,
            vec![
                Slot::new(principal.clone(), "groq", "openai/gpt-oss-120b"),
                Slot::new(backup.clone(), "tokenharbor", "deepseek-v4.1-flash-1017"),
            ],
        )]);
        let runtime = tokio::runtime::Runtime::new().expect("runtime");
        let result = runtime
            .block_on(complete(&router, Level::Strong, json!([])))
            .expect("backup");
        assert_eq!(result.provider, "tokenharbor");
        assert_eq!(result.attempts, 2);
        assert_eq!(principal.calls(), 1);
        assert_eq!(backup.calls(), 1);
    }

    #[tokio::test]
    async fn the_backup_needs_its_own_reservation_after_an_ambiguous_failure() {
        let primary = ScriptedProvider::new(vec![Err(LlmError::Http)]);
        let backup = ScriptedProvider::new(vec![Ok(answer("{}"))]);
        let router = Router::from_slots([(
            Level::Fast,
            vec![
                Slot::new(primary.clone(), "primary", "test-model"),
                Slot::new(backup.clone(), "backup", "test-model"),
            ],
        )]);
        let mut config = Config::default();
        config.global.day_tokens_cap = 1_500;
        let quotas = Quotas::new(config.limits, config.global);
        let principal = Principal {
            sub: "fixture".into(),
            plan: "free".into(),
            expires_at: i64::MAX,
        };
        let plan = quotas.plan(&principal.plan).unwrap();
        let result = router
            .complete(
                Level::Fast,
                json!([]),
                None,
                1_000,
                Budget {
                    quotas: &quotas,
                    principal: &principal,
                    plan: &plan,
                },
            )
            .await;
        assert!(matches!(
            result,
            Err(RouterError::Limit(LimitError::GlobalTokens { .. }))
        ));
        assert_eq!(primary.calls(), 1);
        assert_eq!(backup.calls(), 0);
    }

    #[test]
    fn a_bad_request_is_not_retried_on_the_backup() {
        let principal = ScriptedProvider::new(vec![Err(LlmError::BadRequest("malformed".into()))]);
        let backup = ScriptedProvider::new(vec![Ok(answer("{}"))]);
        let router = Router::from_slots(vec![(
            Level::Fast,
            vec![
                Slot::new(principal.clone(), "tokenharbor", "flash"),
                Slot::new(backup.clone(), "tokenrouter", "flash-backup"),
            ],
        )]);
        let runtime = tokio::runtime::Runtime::new().expect("runtime");
        let result = runtime.block_on(complete(&router, Level::Fast, json!([])));
        assert!(result.is_err());
        assert_eq!(
            backup.calls(),
            0,
            "a malformed request would fail the same way"
        );
    }

    #[test]
    fn a_level_without_a_key_says_so() {
        let router = Router::from_slots(vec![(Level::Fast, vec![])]);
        assert!(!router.is_ready(Level::Fast));
        let runtime = tokio::runtime::Runtime::new().expect("runtime");
        let error = runtime
            .block_on(complete(&router, Level::Fast, json!([])))
            .expect_err("no model");
        assert!(matches!(error, RouterError::NoModel("fast")));
        assert!(error.message().contains("modelo"));
    }
}
