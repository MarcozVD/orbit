//! N2: the desktop calculator now sends only `start_date`, `calendar` and `rule_id` when a rule
//! is chosen. These tests feed that exact wire request to the real engine for every rule the
//! lawyer profile offers (`crates/store/data/profiles.json` → `rule_ids`).

use std::path::Path;

use chrono::NaiveDate;
use orbit_core::deadline::{DeadlineRequest, DeadlineUnit};
use rules::{compute, compute_bounded, Calendar, RulesError};

fn calendar() -> Calendar {
    Calendar::load(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules")).unwrap()
}

fn date(value: &str) -> NaiveDate {
    value.parse().unwrap()
}

/// The JSON the calculator builds with a rule selected: no `amount`, no `unit`.
fn new_request(start: &str, rule_id: &str) -> DeadlineRequest {
    let json = format!(
        r#"{{"start_date":"{start}","calendar":"co-judicial","rule_id":"{rule_id}"}}"#
    );
    serde_json::from_str(&json).unwrap()
}

#[test]
fn the_four_lawyer_rules_calculate_with_the_request_the_calculator_sends() {
    let calendar = calendar();
    let cases = [
        ("reposicion", "2026-12-01", "2026-12-04", 3, "CGP, art. 318"),
        ("apelacion-auto", "2026-12-04", "2026-12-10", 3, "CGP, art. 322"),
        ("ejecutoria", "2026-12-17", "2027-01-13", 3, "CGP, art. 302"),
        ("contestacion-verbal", "2026-02-02", "2026-03-02", 20, "CGP, art. 369"),
    ];
    for (id, start, due, count, norm) in cases {
        let req = new_request(start, id);
        assert_eq!(req.amount, None, "{id}");
        assert_eq!(req.unit, None, "{id}");
        let result = compute_bounded(req.clone(), &calendar)
            .unwrap_or_else(|error| panic!("{id} rejected the calculator request: {error}"));
        assert_eq!(result.rule.id, id);
        assert_eq!(result.rule.norm, norm);
        assert_eq!(result.due_date, date(due));
        assert_eq!(result.counted_days.len(), count);
        assert_eq!(result.counted_days.last(), Some(&result.due_date));
        for day in &result.counted_days {
            assert!(calendar.is_workday(*day), "{id}: {day} is not a working day");
            assert!(
                !result.excluded_days.iter().any(|excluded| excluded.date == *day),
                "{id}: {day} was both counted and excluded"
            );
        }
    }
}

#[test]
fn contestacion_verbal_counts_twenty_business_days() {
    let result = compute(
        new_request("2026-02-02", "contestacion-verbal"),
        &calendar(),
    )
    .unwrap();
    assert_eq!(result.counted_days.len(), 20);
    assert_eq!(result.due_date, date("2026-03-02"));
    assert!(result.explanation_es.contains("20 días hábiles"));
    assert!(result.explanation_es.contains("CGP, art. 369"));
}

#[test]
fn the_old_calculator_request_is_rejected_for_contestacion_verbal() {
    // Before N2 the calculator always sent amount/unit; its defaults were 3 business days.
    let old = DeadlineRequest {
        start_date: date("2026-02-02"),
        amount: Some(3),
        unit: Some(DeadlineUnit::BusinessDays),
        calendar: Some("co-judicial".into()),
        rule_id: Some("contestacion-verbal".into()),
    };
    assert!(matches!(
        compute(old, &calendar()),
        Err(RulesError::RuleMismatch(_))
    ));
}
