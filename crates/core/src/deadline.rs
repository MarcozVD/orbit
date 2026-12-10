//! Deadline engine contract (`docs/IDEA.md` §7.3, `.team/CONTRATOS.md` §7).
//!
//! Only the **types** live here. The engine itself is `crates/rules` (T3), which depends on
//! this crate and must not redefine these structs. The tables it reads are data, not code
//! (L2.4): `rules/co/holidays/<year>.json`, `rules/co/judicial-recess.json`,
//! `rules/co/lawyer/terms.json`, with validated cases in `rules/tests/*.json`.

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::CalculationId;

/// The norm that justifies a rule. Always shown next to a computed date (L8.2, L9.2).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct RuleRef {
    pub id: String,
    /// Human name, e.g. `"Recurso de reposición"`.
    pub name: String,
    /// Norm, e.g. `"art. 318 CGP"`.
    pub norm: String,
}

/// Why a day was not counted.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ExclusionReason {
    Weekend,
    Holiday,
    JudicialRecess,
}

/// A day skipped by the engine, with the label to show in the UI.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ExcludedDay {
    pub date: NaiveDate,
    pub reason: ExclusionReason,
    /// e.g. `"Día de la Independencia"` or `"Vacancia judicial"`.
    pub label: String,
}

/// Unit of the count.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum DeadlineUnit {
    /// Skips weekends, holidays and recesses from the calendar.
    BusinessDays,
    /// Every day counts.
    CalendarDays,
    /// Calendar months (`chrono::Months`), clamped to the last day of the target month.
    Months,
}

/// Input of the engine.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct DeadlineRequest {
    /// Day the term starts running.
    pub start_date: NaiveDate,
    /// How many units to count. A fixed term supplies this value when omitted.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub amount: Option<u32>,
    /// Unit of the count. A named rule supplies this value when omitted.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub unit: Option<DeadlineUnit>,
    /// Exclusion calendar, e.g. `"co-judicial"`. A named rule can supply it.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub calendar: Option<String>,
    /// Which rule of `rules/` to apply. `None` means a raw count with the calendar only.
    pub rule_id: Option<String>,
}

/// Output of the engine: the date plus the explanation the UI must show (L8.2).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct DeadlineResult {
    /// `YYYY-MM-DD`.
    pub due_date: NaiveDate,
    pub rule: RuleRef,
    /// Days actually counted, in order.
    pub counted_days: Vec<NaiveDate>,
    /// Days skipped, with reason and label.
    pub excluded_days: Vec<ExcludedDay>,
    /// Spanish, ready for the UI: `"3 días hábiles (art. 318 CGP) desde el 2026-12-07; vence el
    /// 2026-12-10. Se excluyen: 2026-12-08 (Día de la Inmaculada Concepción)."`.
    pub explanation_es: String,
}

/// A persisted [`DeadlineResult`], kept so any item can show how its date was obtained.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Calculation {
    pub id: CalculationId,
    pub item_id: String,
    pub request: DeadlineRequest,
    pub result: DeadlineResult,
    /// When the calculation was run (RFC 3339), so a rule update is visible.
    pub computed_at: String,
}
