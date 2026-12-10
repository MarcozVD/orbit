mod calendar;

pub use calendar::Calendar;

use std::path::PathBuf;

use chrono::{Days, Months, NaiveDate};
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DeadlineRequest {
    /// Notification date for day units, or the effective start date for months.
    pub start_date: NaiveDate,
    pub amount: u32,
    pub unit: Unit,
    pub calendar: String,
    pub rule_id: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Unit {
    BusinessDays,
    CalendarDays,
    Months,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DeadlineResult {
    pub due_date: NaiveDate,
    pub rule: RuleRef,
    pub counted_days: Vec<NaiveDate>,
    pub excluded_days: Vec<ExcludedDay>,
    pub explanation_es: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RuleRef {
    pub id: String,
    pub name: String,
    pub norm: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ExcludedDay {
    pub date: NaiveDate,
    pub reason: ExclusionReason,
    pub label: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ExclusionReason {
    Weekend,
    Holiday,
    JudicialRecess,
}

#[derive(Debug, Error)]
pub enum RulesError {
    #[error("No se pudo leer {path}: {source}")]
    Read {
        path: PathBuf,
        source: std::io::Error,
    },
    #[error("JSON inválido en {path}: {source}")]
    Json {
        path: PathBuf,
        source: serde_json::Error,
    },
    #[error("Datos de calendario inválidos en {path}: {detail}")]
    InvalidData { path: PathBuf, detail: String },
    #[error("Calendario desconocido: {0}")]
    UnknownCalendar(String),
    #[error("Regla desconocida: {0}")]
    UnknownRule(String),
    #[error("La regla {0} no corresponde a la cantidad o unidad indicada")]
    RuleMismatch(String),
    #[error("La cantidad debe ser mayor que cero")]
    ZeroAmount,
    #[error("El calendario no tiene datos para el año {0}")]
    MissingYear(i32),
    #[error("La fecha calculada está fuera del intervalo admitido")]
    DateOverflow,
}

/// Calculates a term using the dates and rules loaded from the supplied data.
pub fn compute(req: DeadlineRequest, calendar: &Calendar) -> Result<DeadlineResult, RulesError> {
    if req.amount == 0 {
        return Err(RulesError::ZeroAmount);
    }
    let rule = calendar.rule_for(&req)?.clone();
    let mut due_date = req.start_date;
    let mut counted_days = Vec::new();
    let mut excluded_days = Vec::new();
    let unit_label = match req.unit {
        Unit::BusinessDays => {
            calendar.require_year(req.start_date)?;
            let mut remaining = req.amount;
            while remaining > 0 {
                due_date = next_day(due_date)?;
                if let Some(excluded) = calendar.exclusion(due_date)? {
                    excluded_days.push(excluded);
                } else {
                    counted_days.push(due_date);
                    remaining -= 1;
                }
            }
            if req.amount == 1 {
                "día hábil"
            } else {
                "días hábiles"
            }
        }
        Unit::CalendarDays => {
            due_date = due_date
                .checked_add_days(Days::new(u64::from(req.amount)))
                .ok_or(RulesError::DateOverflow)?;
            counted_days.extend(req.start_date.iter_days().skip(1).take(req.amount as usize));
            if req.amount == 1 {
                "día calendario"
            } else {
                "días calendario"
            }
        }
        Unit::Months => {
            calendar.require_year(req.start_date)?;
            let anniversary = req
                .start_date
                .checked_add_months(Months::new(req.amount))
                .ok_or(RulesError::DateOverflow)?;
            due_date = anniversary;
            while let Some(excluded) = calendar.exclusion(due_date)? {
                excluded_days.push(excluded);
                due_date = next_day(due_date)?;
            }
            counted_days.extend(
                req.start_date
                    .iter_days()
                    .skip(1)
                    .take_while(|date| *date <= anniversary),
            );
            if due_date != anniversary {
                // The nominal last day was excluded when rolling the deadline forward.
                counted_days.pop();
                counted_days.push(due_date);
            }
            if req.amount == 1 {
                "mes"
            } else {
                "meses"
            }
        }
    };

    let due = due_date.format("%d/%m/%Y");
    let mut explanation_es = format!(
        "{} ({}): el plazo de {} {} desde el {} vence el {}.",
        rule.name,
        rule.norm,
        req.amount,
        unit_label,
        req.start_date.format("%d/%m/%Y"),
        due
    );
    if let Some(first) = excluded_days.first() {
        let example = excluded_days
            .iter()
            .find(|day| day.reason == ExclusionReason::Holiday)
            .unwrap_or(first);
        let date = example.date.format("%d/%m/%Y");
        if excluded_days.len() == 1 {
            explanation_es.push_str(&format!(" Se excluyó el {date} ({}).", example.label));
        } else {
            explanation_es.push_str(&format!(
                " Se excluyeron {} días, entre ellos el {date} ({}).",
                excluded_days.len(),
                example.label
            ));
        }
    }

    Ok(DeadlineResult {
        due_date,
        rule,
        counted_days,
        excluded_days,
        explanation_es,
    })
}

fn next_day(date: NaiveDate) -> Result<NaiveDate, RulesError> {
    date.succ_opt().ok_or(RulesError::DateOverflow)
}

#[cfg(test)]
mod tests;
