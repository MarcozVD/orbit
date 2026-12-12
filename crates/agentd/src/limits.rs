//! Layer 7 (limits): per-plan daily quotas, a global daily spend cap and an honest stop when
//! either is reached (D80).
//!
//! Counters are keyed by the `sub` of the **verified** token, so one account can never spend
//! another's quota. The day rolls at UTC midnight; nothing is persisted, so a restart starts a
//! fresh count (the tokens already spent are still known to the providers, which is the real
//! limit).
//!
//! HUECO: the counters live in memory, so restarting `agentd` forgives the day's spend; a durable
//! store (SQLite or the `apps/cloud` reservation) is the fix. The global cap only bites once the
//! per-model prices are filled in `agentd.toml` (they default to 0.0).

use std::collections::BTreeMap;
use std::sync::Mutex;

use chrono::Utc;

use crate::config::{Limits, Plan};

/// Why a request cannot run.
#[derive(Debug, thiserror::Error, PartialEq)]
pub enum LimitError {
    #[error("plan {0} is not known")]
    UnknownPlan(String),
    #[error("the plan {plan} allows {limit} tokens per day and {used} were already used")]
    DayTokens { plan: String, limit: u64, used: u64 },
    #[error("the server reached its daily spend cap of {cap} USD")]
    GlobalCap { cap: f64, spent: f64 },
}

impl LimitError {
    /// Honest Spanish text for the caller (D80). No account data.
    pub fn message(&self) -> String {
        match self {
            LimitError::UnknownPlan(_) => {
                "Tu plan no es válido para este servicio. Revisa tu cuenta.".to_string()
            }
            LimitError::DayTokens { limit, .. } => format!(
                "Se acabó tu cuota de hoy: tu plan permite {limit} tokens al día. Vuelve mañana."
            ),
            LimitError::GlobalCap { .. } => {
                "El servicio alcanzó su tope diario de gasto. Vuelve mañana.".to_string()
            }
        }
    }
}

#[derive(Default)]
struct Account {
    tokens: u64,
}

#[derive(Default)]
struct State {
    day: String,
    accounts: BTreeMap<String, Account>,
    spend_usd: f64,
}

/// Rolls the counters when the UTC date changes.
fn reset_if_new_day(state: &mut State, today: &str) {
    if state.day != today {
        state.day = today.to_string();
        state.accounts.clear();
        state.spend_usd = 0.0;
    }
}

/// The quota book of the server.
pub struct Quotas {
    limits: Limits,
    global_day_spend_cap_usd: f64,
    state: Mutex<State>,
}

impl Quotas {
    pub fn new(limits: Limits, global_day_spend_cap_usd: f64) -> Self {
        Self {
            limits,
            global_day_spend_cap_usd,
            state: Mutex::new(State::default()),
        }
    }

    /// The plan of the token. Unknown names are refused, never rounded up or down.
    pub fn plan(&self, name: &str) -> Result<Plan, LimitError> {
        self.limits
            .by_name(name)
            .cloned()
            .ok_or_else(|| LimitError::UnknownPlan(name.to_string()))
    }

    /// Checks the global cap and the account's day before a call. `tokens` is the estimate of the
    /// whole request; the real usage is recorded afterwards with [`Quotas::record`].
    pub fn check(
        &self,
        account: &str,
        plan_name: &str,
        plan: &Plan,
        tokens: u64,
    ) -> Result<(), LimitError> {
        let mut state = self.lock();
        let today = today();
        reset_if_new_day(&mut state, &today);

        if state.spend_usd >= self.global_day_spend_cap_usd {
            return Err(LimitError::GlobalCap {
                cap: self.global_day_spend_cap_usd,
                spent: state.spend_usd,
            });
        }

        let used = state
            .accounts
            .get(account)
            .map(|account| account.tokens)
            .unwrap_or(0);
        let limit = plan.day_tokens;
        if used.saturating_add(tokens) > limit {
            return Err(LimitError::DayTokens {
                plan: plan_name.to_string(),
                limit,
                used,
            });
        }
        Ok(())
    }

    /// Adds what the call really used. Cost is an estimate from the configured per-million price.
    pub fn record(&self, account: &str, tokens: u64, cost_usd: f64) {
        let mut state = self.lock();
        let today = today();
        reset_if_new_day(&mut state, &today);
        state
            .accounts
            .entry(account.to_string())
            .or_default()
            .tokens += tokens;
        state.spend_usd += cost_usd.max(0.0);
    }

    /// Tokens used today by one account (isolation is by `sub`).
    pub fn used_today(&self, account: &str) -> u64 {
        let state = self.lock();
        state.accounts.get(account).map(|a| a.tokens).unwrap_or(0)
    }

    pub fn spent_today(&self) -> f64 {
        self.lock().spend_usd
    }

    pub fn global_cap_usd(&self) -> f64 {
        self.global_day_spend_cap_usd
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, State> {
        self.state
            .lock()
            .unwrap_or_else(|poison| poison.into_inner())
    }
}

fn today() -> String {
    Utc::now().format("%Y-%m-%d").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn quotas() -> Quotas {
        Quotas::new(Limits::default(), 5.0)
    }

    #[test]
    fn an_unknown_plan_is_refused() {
        let quotas = quotas();
        let error = quotas.plan("enterprise").expect_err("unknown");
        assert_eq!(error, LimitError::UnknownPlan("enterprise".to_string()));
    }

    #[test]
    fn the_free_plan_stops_at_its_daily_quota() {
        let quotas = quotas();
        let free = quotas.plan("free").expect("free");
        quotas.record("u1", 39_000, 0.0);
        assert_eq!(quotas.check("u1", "free", &free, 500), Ok(()));
        let error = quotas.check("u1", "free", &free, 1_500).expect_err("limit");
        assert!(matches!(
            error,
            LimitError::DayTokens {
                limit: 40_000,
                used: 39_000,
                ..
            }
        ));
    }

    #[test]
    fn accounts_do_not_share_their_quota() {
        let quotas = quotas();
        let free = quotas.plan("free").expect("free");
        quotas.record("account-a", 40_000, 0.0);
        assert!(quotas.check("account-a", "free", &free, 1).is_err());
        assert_eq!(
            quotas.check("account-b", "free", &free, 1),
            Ok(()),
            "a second account keeps its own day"
        );
        assert_eq!(quotas.used_today("account-b"), 0);
    }

    #[test]
    fn the_global_spend_cap_stops_every_account() {
        let quotas = Quotas::new(Limits::default(), 0.10);
        let pro = quotas.plan("pro").expect("pro");
        quotas.record("someone", 100, 0.11);
        let error = quotas
            .check("someone-else", "pro", &pro, 1)
            .expect_err("cap");
        assert!(matches!(error, LimitError::GlobalCap { .. }));
    }

    #[test]
    fn a_new_day_clears_the_counters() {
        let mut state = State::default();
        reset_if_new_day(&mut state, "2026-12-11");
        state.accounts.insert("u1".into(), Account { tokens: 10 });
        state.spend_usd = 1.0;
        reset_if_new_day(&mut state, "2026-12-11");
        assert_eq!(state.accounts["u1"].tokens, 10, "same day keeps the count");
        reset_if_new_day(&mut state, "2026-12-12");
        assert!(state.accounts.is_empty());
        assert_eq!(state.spend_usd, 0.0);
    }
}
