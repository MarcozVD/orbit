//! Layer 7 (limits): per-plan daily quotas, a global daily budget and a global concurrency cap,
//! with an honest stop when either is reached (D80).
//!
//! Quotas are **reserved atomically before the call** and settled after it, so N parallel requests
//! of the same account cannot all pass on `used = 0`. The day rolls at UTC midnight; nothing is
//! persisted, so a restart starts a fresh count — which is why the global budget is counted in
//! **tokens** (always effective) and the optional dollar cap only bites when every model has a
//! price configured.
//!
//! HUECO: the counters live in memory, so restarting `agentd` forgives the day's spend; a durable
//! store (SQLite or the `apps/cloud` reservation) is the fix.

use std::collections::{BTreeMap, HashMap};
use std::sync::{Arc, Mutex};

use chrono::Utc;
use tokio::sync::{OwnedSemaphorePermit, Semaphore};

use crate::config::{GlobalCap, Limits, Plan};

/// Why a request cannot run.
#[derive(Debug, thiserror::Error, PartialEq)]
pub enum LimitError {
    #[error("plan {0} is not known")]
    UnknownPlan(String),
    #[error("the plan {plan} allows {limit} tokens per day and {used} were already used")]
    DayTokens { plan: String, limit: u64, used: u64 },
    #[error("the server already used {used} of its {cap} daily tokens")]
    GlobalTokens { cap: u64, used: u64 },
    #[error("the server reached its daily spend cap of {cap} USD")]
    GlobalCap { cap: f64, spent: f64 },
    #[error("too many requests in flight")]
    Busy,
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
            LimitError::GlobalTokens { .. } | LimitError::GlobalCap { .. } => {
                "El servicio alcanzó su tope diario de uso. Vuelve mañana.".to_string()
            }
            LimitError::Busy => {
                "Tienes demasiadas peticiones en curso. Espera un momento y vuelve a intentarlo."
                    .to_string()
            }
        }
    }

    /// HTTP status for the caller: 429 when the account can retry later, 503 for the server cap.
    pub fn status(&self) -> u16 {
        match self {
            LimitError::UnknownPlan(_) => 403,
            LimitError::DayTokens { .. } | LimitError::Busy => 429,
            LimitError::GlobalTokens { .. } | LimitError::GlobalCap { .. } => 503,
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
    global_tokens: u64,
}

/// Rolls the counters when the UTC date changes.
fn reset_if_new_day(state: &mut State, today: &str) {
    if state.day != today {
        state.day = today.to_string();
        state.accounts.clear();
        state.spend_usd = 0.0;
        state.global_tokens = 0;
    }
}

/// The quota book of the server.
pub struct Quotas {
    limits: Limits,
    global: GlobalCap,
    state: Mutex<State>,
}

/// A hold on the daily budget: `tokens` of one account are already counted as used. It must be
/// settled (or cancelled) or the estimate stays charged until midnight.
#[derive(Debug)]
pub struct Reservation {
    account: String,
    tokens: u64,
    cost_usd: f64,
    day: String,
}

impl Quotas {
    pub fn new(limits: Limits, global: GlobalCap) -> Self {
        Self {
            limits,
            global,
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

    /// Checks the global budget and the account's day and **charges the estimate in the same
    /// lock**, so two parallel requests cannot both see `used = 0`.
    pub fn reserve(
        &self,
        account: &str,
        plan_name: &str,
        plan: &Plan,
        estimate: u64,
        estimated_cost_usd: f64,
    ) -> Result<Reservation, LimitError> {
        let mut state = self.lock();
        let today = today();
        reset_if_new_day(&mut state, &today);

        if self.global.day_spend_cap_usd > 0.0
            && state.spend_usd + estimated_cost_usd > self.global.day_spend_cap_usd
        {
            return Err(LimitError::GlobalCap {
                cap: self.global.day_spend_cap_usd,
                spent: state.spend_usd,
            });
        }

        if state.global_tokens.saturating_add(estimate) > self.global.day_tokens_cap {
            return Err(LimitError::GlobalTokens {
                cap: self.global.day_tokens_cap,
                used: state.global_tokens,
            });
        }

        let used = state
            .accounts
            .get(account)
            .map(|account| account.tokens)
            .unwrap_or(0);
        if used.saturating_add(estimate) > plan.day_tokens {
            return Err(LimitError::DayTokens {
                plan: plan_name.to_string(),
                limit: plan.day_tokens,
                used,
            });
        }

        // Commit the estimate now; `settle` adjusts to the real usage.
        state
            .accounts
            .entry(account.to_string())
            .or_default()
            .tokens = used.saturating_add(estimate);
        state.global_tokens = state.global_tokens.saturating_add(estimate);

        state.spend_usd += estimated_cost_usd;

        Ok(Reservation {
            account: account.to_string(),
            tokens: estimate,
            cost_usd: estimated_cost_usd,
            day: today,
        })
    }

    /// Replaces the estimate with what the call really used and adds its cost. A call that
    /// straddles UTC midnight is not charged to the new day.
    pub fn settle(&self, reservation: Reservation, used: u64, cost_usd: f64) {
        let mut state = self.lock();
        let today = today();
        if reservation.day != today {
            reset_if_new_day(&mut state, &today);
            return;
        }
        state.spend_usd = (state.spend_usd - reservation.cost_usd).max(0.0) + cost_usd;
        if used >= reservation.tokens {
            let extra = used - reservation.tokens;
            if let Some(account) = state.accounts.get_mut(&reservation.account) {
                account.tokens = account.tokens.saturating_add(extra);
            }
            state.global_tokens = state.global_tokens.saturating_add(extra);
        } else {
            let refund = reservation.tokens - used;
            if let Some(account) = state.accounts.get_mut(&reservation.account) {
                account.tokens = account.tokens.saturating_sub(refund);
            }
            state.global_tokens = state.global_tokens.saturating_sub(refund);
        }
    }

    /// Gives the estimate back when the call never happened (model unreachable, guard stop).
    pub fn cancel(&self, reservation: Reservation) {
        self.settle(reservation, 0, 0.0);
    }

    /// Tokens used today by one account (isolation is by `sub`).
    pub fn used_today(&self, account: &str) -> u64 {
        let mut state = self.lock();
        reset_if_new_day(&mut state, &today());
        state.accounts.get(account).map(|a| a.tokens).unwrap_or(0)
    }

    pub fn global_tokens_today(&self) -> u64 {
        let mut state = self.lock();
        reset_if_new_day(&mut state, &today());
        state.global_tokens
    }

    pub fn global_tokens_cap(&self) -> u64 {
        self.global.day_tokens_cap
    }

    pub fn spent_today(&self) -> f64 {
        let mut state = self.lock();
        reset_if_new_day(&mut state, &today());
        state.spend_usd
    }

    pub fn global_cap_usd(&self) -> f64 {
        self.global.day_spend_cap_usd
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

/// One request's slot: the global permit and the account's permit are released together.
#[derive(Debug)]
pub struct Admission {
    _global: OwnedSemaphorePermit,
    _account: OwnedSemaphorePermit,
}

/// Caps how many requests run at once, globally and per account. Refuses instead of queueing: a
/// queue would only hide the overload and keep a cancelled client's slot warm.
pub struct Concurrency {
    global: Arc<Semaphore>,
    per_account: Mutex<HashMap<String, Arc<Semaphore>>>,
    per_account_limit: u32,
}

impl Concurrency {
    pub fn new(per_account: u32, global: u32) -> Self {
        Self {
            global: Arc::new(Semaphore::new(global.max(1) as usize)),
            per_account: Mutex::new(HashMap::new()),
            per_account_limit: per_account.max(1),
        }
    }

    /// Takes one global slot and one slot of the account, or refuses with [`LimitError::Busy`].
    pub fn admit(&self, account: &str) -> Result<Admission, LimitError> {
        let global = self
            .global
            .clone()
            .try_acquire_owned()
            .map_err(|_| LimitError::Busy)?;

        let mut accounts = self
            .per_account
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        // Keep the map small: an account with all its permits free is not kept around.
        if accounts.len() > 4096 {
            let limit = self.per_account_limit as usize;
            accounts.retain(|_, semaphore| semaphore.available_permits() < limit);
        }
        let slot = accounts
            .entry(account.to_string())
            .or_insert_with(|| Arc::new(Semaphore::new(self.per_account_limit as usize)))
            .clone()
            .try_acquire_owned()
            .map_err(|_| LimitError::Busy)?;
        Ok(Admission {
            _global: global,
            _account: slot,
        })
    }

    pub fn per_account_limit(&self) -> u32 {
        self.per_account_limit
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn quotas() -> Quotas {
        Quotas::new(Limits::default(), GlobalCap::default())
    }

    fn capped(cap_usd: f64) -> Quotas {
        Quotas::new(
            Limits::default(),
            GlobalCap {
                day_tokens_cap: 2_000_000,
                day_spend_cap_usd: cap_usd,
            },
        )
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
        quotas.settle(
            quotas
                .reserve("u1", "free", &free, 39_000, 0.0)
                .expect("reserve"),
            39_000,
            0.0,
        );
        assert!(quotas.reserve("u1", "free", &free, 500, 0.0).is_ok());
        let error = quotas
            .reserve("u1", "free", &free, 1_500, 0.0)
            .expect_err("limit");
        assert!(matches!(error, LimitError::DayTokens { limit: 40_000, .. }));
    }

    #[test]
    fn two_parallel_requests_cannot_both_pass_with_used_zero() {
        let quotas = quotas();
        let free = quotas.plan("free").expect("free");
        let barrier = std::sync::Barrier::new(2);
        let reserve = || {
            barrier.wait();
            quotas.reserve("u1", "free", &free, 30_000, 0.0)
        };
        let (first, second) = std::thread::scope(|scope| {
            let first = scope.spawn(reserve);
            let second = reserve();
            (first.join().expect("reserve"), second)
        });
        assert_eq!(usize::from(first.is_ok()) + usize::from(second.is_ok()), 1);
        assert_eq!(quotas.used_today("u1"), 30_000);
    }

    #[test]
    fn settling_refunds_or_charges_the_difference() {
        let quotas = quotas();
        let free = quotas.plan("free").expect("free");
        quotas.settle(
            quotas
                .reserve("u1", "free", &free, 1_000, 0.0)
                .expect("reserve"),
            400,
            0.0,
        );
        assert_eq!(quotas.used_today("u1"), 400, "unused estimate is refunded");
        quotas.settle(
            quotas
                .reserve("u1", "free", &free, 1_000, 0.0)
                .expect("reserve"),
            1_800,
            0.0,
        );
        assert_eq!(quotas.used_today("u1"), 2_200, "extra usage is charged");
    }

    #[test]
    fn cancelling_gives_the_estimate_back() {
        let quotas = quotas();
        let free = quotas.plan("free").expect("free");
        let reservation = quotas
            .reserve("u1", "free", &free, 5_000, 0.0)
            .expect("reserve");
        assert_eq!(quotas.used_today("u1"), 5_000);
        quotas.cancel(reservation);
        assert_eq!(quotas.used_today("u1"), 0);
    }

    #[test]
    fn accounts_do_not_share_their_quota() {
        let quotas = quotas();
        let free = quotas.plan("free").expect("free");
        quotas.settle(
            quotas
                .reserve("account-a", "free", &free, 40_000, 0.0)
                .expect("a"),
            40_000,
            0.0,
        );
        assert!(quotas.reserve("account-a", "free", &free, 1, 0.0).is_err());
        assert!(
            quotas.reserve("account-b", "free", &free, 1, 0.0).is_ok(),
            "a second account keeps its own day"
        );
        assert_eq!(quotas.used_today("account-b"), 1);
    }

    #[test]
    fn the_global_token_budget_stops_every_account_even_without_prices() {
        let quotas = Quotas::new(
            Limits::default(),
            GlobalCap {
                day_tokens_cap: 10_000,
                day_spend_cap_usd: 0.0,
            },
        );
        let pro = quotas.plan("pro").expect("pro");
        quotas.settle(
            quotas.reserve("a", "pro", &pro, 9_500, 0.0).expect("a"),
            9_500,
            0.0,
        );
        let error = quotas
            .reserve("b", "pro", &pro, 1_000, 0.0)
            .expect_err("cap");
        assert!(matches!(
            error,
            LimitError::GlobalTokens { cap: 10_000, .. }
        ));
        assert_eq!(error.status(), 503);
    }

    #[test]
    fn the_dollar_cap_counts_reservations_before_dispatch() {
        let quotas = capped(0.10);
        let free = quotas.plan("free").unwrap();
        let first = quotas
            .reserve("user-1", "free", &free, 1_000, 0.06)
            .unwrap();
        assert!(matches!(
            quotas.reserve("user-2", "free", &free, 1_000, 0.06),
            Err(LimitError::GlobalCap { .. })
        ));
        quotas.settle(first, 500, 0.03);
        assert!(quotas.reserve("user-2", "free", &free, 1_000, 0.06).is_ok());
    }

    #[test]
    fn the_dollar_cap_stops_every_account_when_prices_are_paid() {
        let quotas = capped(0.10);
        let pro = quotas.plan("pro").expect("pro");
        quotas.settle(
            quotas.reserve("someone", "pro", &pro, 100, 0.0).expect("a"),
            100,
            0.11,
        );
        let error = quotas
            .reserve("someone-else", "pro", &pro, 1, 0.0)
            .expect_err("cap");
        assert!(matches!(error, LimitError::GlobalCap { .. }));
    }

    #[test]
    fn a_new_day_clears_the_counters() {
        let mut state = State::default();
        reset_if_new_day(&mut state, "2026-12-11");
        state.accounts.insert("u1".into(), Account { tokens: 10 });
        state.spend_usd = 1.0;
        state.global_tokens = 10;
        reset_if_new_day(&mut state, "2026-12-11");
        assert_eq!(state.accounts["u1"].tokens, 10, "same day keeps the count");
        reset_if_new_day(&mut state, "2026-12-12");
        assert!(state.accounts.is_empty());
        assert_eq!(state.spend_usd, 0.0);
        assert_eq!(state.global_tokens, 0);
    }

    #[test]
    fn concurrency_refuses_the_third_request_of_one_account() {
        let limit = Arc::new(Concurrency::new(2, 64));
        let first = limit.admit("u1").expect("first");
        let second = limit.admit("u1").expect("second");
        assert_eq!(limit.admit("u1").expect_err("third").status(), 429);
        assert!(
            limit.admit("u2").is_ok(),
            "another account has its own slots"
        );
        drop(first);
        drop(second);
        assert!(limit.admit("u1").is_ok(), "slots come back");
    }

    #[test]
    fn concurrency_has_a_global_ceiling() {
        let limit = Arc::new(Concurrency::new(4, 2));
        let _first = limit.admit("a").expect("first");
        let _second = limit.admit("b").expect("second");
        assert_eq!(limit.admit("c").expect_err("global").status(), 429);
    }
}
