use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

use chrono::{Datelike, NaiveDate, Weekday};
use serde::{de::DeserializeOwned, Deserialize};

use orbit_core::deadline::{DeadlineRequest, DeadlineUnit, ExcludedDay, ExclusionReason, RuleRef};

use crate::RulesError;

const CALENDAR_ID: &str = "co-judicial";

#[derive(Debug)]
pub struct Calendar {
    holiday_years: BTreeSet<i32>,
    holidays: BTreeMap<NaiveDate, String>,
    recess: BTreeMap<i32, Vec<RecessPeriod>>,
    rules: RuleTable,
}

#[derive(Deserialize)]
struct Data<T> {
    source: Vec<String>,
    data: T,
}

#[derive(Deserialize)]
struct HolidayYear {
    year: i32,
    holidays: BTreeMap<NaiveDate, String>,
}

#[derive(Debug, Deserialize)]
struct RecessPeriod {
    start: NaiveDate,
    end: NaiveDate,
    label: String,
}

#[derive(Debug, Deserialize)]
struct RuleTable {
    defaults: Vec<DefaultRule>,
    terms: Vec<Term>,
}

#[derive(Debug, Deserialize)]
struct DefaultRule {
    unit: DeadlineUnit,
    #[serde(flatten)]
    rule: RuleRef,
}

#[derive(Debug, Deserialize)]
struct Term {
    amount: u32,
    unit: DeadlineUnit,
    #[serde(flatten)]
    rule: RuleRef,
}

impl Calendar {
    /// Loads the Colombian judicial calendar from the repository's `rules/` directory.
    pub fn load(dir: impl AsRef<Path>) -> Result<Self, RulesError> {
        let co = dir.as_ref().join("co");
        let holiday_dir = co.join("holidays");
        let entries = fs::read_dir(&holiday_dir).map_err(|source| RulesError::Read {
            path: holiday_dir.clone(),
            source,
        })?;
        let mut holiday_years = BTreeSet::new();
        let mut holidays = BTreeMap::new();
        for entry in entries {
            let path = entry
                .map_err(|source| RulesError::Read {
                    path: holiday_dir.clone(),
                    source,
                })?
                .path();
            if path.extension().and_then(|extension| extension.to_str()) != Some("json") {
                continue;
            }
            let table: HolidayYear = read_data(&path)?;
            if table.holidays.is_empty()
                || table
                    .holidays
                    .iter()
                    .any(|(date, label)| date.year() != table.year || label.trim().is_empty())
                || !holiday_years.insert(table.year)
            {
                return Err(invalid_data(
                    &path,
                    "año duplicado, fecha o etiqueta inválida",
                ));
            }
            holidays.extend(table.holidays);
        }
        let recess_path = co.join("judicial-recess.json");
        let recess: BTreeMap<i32, Vec<RecessPeriod>> = read_data(&recess_path)?;
        if holiday_years.is_empty() || !holiday_years.iter().copied().eq(recess.keys().copied()) {
            return Err(invalid_data(
                &recess_path,
                "festivos y vacancia deben cubrir los mismos años",
            ));
        }
        for (&year, periods) in &recess {
            if periods.is_empty()
                || periods.iter().any(|period| {
                    period.start.year() != year
                        || period.end.year() != year
                        || period.start > period.end
                        || period.label.trim().is_empty()
                })
            {
                return Err(invalid_data(
                    &recess_path,
                    "intervalo o etiqueta de vacancia inválidos",
                ));
            }
        }
        let rule_path = co.join("lawyer/terms.json");
        let rules: RuleTable = read_data(&rule_path)?;
        let mut ids = BTreeSet::new();
        if rules.defaults.len() != 3
            || [
                DeadlineUnit::BusinessDays,
                DeadlineUnit::CalendarDays,
                DeadlineUnit::Months,
            ]
            .iter()
            .any(|unit| !rules.defaults.iter().any(|entry| entry.unit == *unit))
            || rules.terms.is_empty()
            || rules.terms.iter().any(|term| term.amount == 0)
            || rules
                .defaults
                .iter()
                .map(|entry| &entry.rule)
                .chain(rules.terms.iter().map(|term| &term.rule))
                .any(|rule| {
                    rule.id.trim().is_empty()
                        || rule.name.trim().is_empty()
                        || rule.norm.trim().is_empty()
                        || !ids.insert(&rule.id)
                })
        {
            return Err(invalid_data(
                &rule_path,
                "reglas duplicadas, incompletas o inválidas",
            ));
        }
        Ok(Self {
            holiday_years,
            holidays,
            recess,
            rules,
        })
    }

    pub(crate) fn rule_for(
        &self,
        req: &DeadlineRequest,
    ) -> Result<(&RuleRef, u32, DeadlineUnit), RulesError> {
        if let Some(id) = &req.rule_id {
            if req
                .calendar
                .as_deref()
                .is_some_and(|value| value != CALENDAR_ID)
            {
                return Err(RulesError::RuleMismatch(id.clone()));
            }
            if let Some(term) = self.rules.terms.iter().find(|term| term.rule.id == *id) {
                if req.amount.is_some_and(|amount| amount != term.amount)
                    || req.unit.is_some_and(|unit| unit != term.unit)
                {
                    return Err(RulesError::RuleMismatch(id.clone()));
                }
                return Ok((&term.rule, term.amount, term.unit));
            }
            if let Some(entry) = self
                .rules
                .defaults
                .iter()
                .find(|entry| entry.rule.id == *id)
            {
                if req.unit.is_some_and(|unit| unit != entry.unit) {
                    return Err(RulesError::RuleMismatch(id.clone()));
                }
                let amount = req.amount.ok_or(RulesError::MissingField("amount"))?;
                return Ok((&entry.rule, amount, entry.unit));
            }
            return Err(RulesError::UnknownRule(id.clone()));
        }
        let calendar = req
            .calendar
            .as_deref()
            .ok_or(RulesError::MissingField("calendar"))?;
        if calendar != CALENDAR_ID {
            return Err(RulesError::UnknownCalendar(calendar.into()));
        }
        let amount = req.amount.ok_or(RulesError::MissingField("amount"))?;
        let unit = req.unit.ok_or(RulesError::MissingField("unit"))?;
        self.rules
            .defaults
            .iter()
            .find(|entry| entry.unit == unit)
            .map(|entry| (&entry.rule, amount, unit))
            .ok_or_else(|| RulesError::UnknownRule(format!("{unit:?}")))
    }

    /// Local work planning follows public holidays and weekends, independent of judicial recess.
    pub fn is_workday(&self, date: NaiveDate) -> bool {
        self.holiday_years.contains(&date.year())
            && !matches!(date.weekday(), Weekday::Sat | Weekday::Sun)
            && !self.holidays.contains_key(&date)
    }

    pub(crate) fn require_year(&self, date: NaiveDate) -> Result<(), RulesError> {
        if self.holiday_years.contains(&date.year()) {
            Ok(())
        } else {
            Err(RulesError::MissingYear(date.year()))
        }
    }

    pub(crate) fn exclusion(&self, date: NaiveDate) -> Result<Option<ExcludedDay>, RulesError> {
        let periods = self
            .recess
            .get(&date.year())
            .ok_or(RulesError::MissingYear(date.year()))?;
        // Keep one entry per date, preferring a named holiday over recess or weekend.
        let (reason, label) = if let Some(label) = self.holidays.get(&date) {
            (ExclusionReason::Holiday, label.as_str())
        } else if let Some(period) = periods
            .iter()
            .find(|period| (period.start..=period.end).contains(&date))
        {
            (ExclusionReason::JudicialRecess, period.label.as_str())
        } else {
            match date.weekday() {
                Weekday::Sat => (ExclusionReason::Weekend, "Sábado"),
                Weekday::Sun => (ExclusionReason::Weekend, "Domingo"),
                _ => return Ok(None),
            }
        };
        Ok(Some(ExcludedDay {
            date,
            reason,
            label: label.into(),
        }))
    }
}

fn read_data<T: DeserializeOwned>(path: &Path) -> Result<T, RulesError> {
    let bytes = fs::read(path).map_err(|source| RulesError::Read {
        path: path.into(),
        source,
    })?;
    let table: Data<T> = serde_json::from_slice(&bytes).map_err(|source| RulesError::Json {
        path: path.into(),
        source,
    })?;
    if table.source.is_empty()
        || table
            .source
            .iter()
            .any(|reference| reference.trim().is_empty())
    {
        return Err(invalid_data(path, "falta la fuente"));
    }
    Ok(table.data)
}

fn invalid_data(path: &Path, detail: &str) -> RulesError {
    RulesError::InvalidData {
        path: path.into(),
        detail: detail.into(),
    }
}
