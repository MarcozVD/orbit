use std::path::Path;

use super::*;

fn calendar() -> Calendar {
    Calendar::load(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules")).unwrap()
}

fn request(
    start_date: &str,
    amount: u32,
    unit: DeadlineUnit,
    rule_id: Option<&str>,
) -> DeadlineRequest {
    DeadlineRequest {
        start_date: date(start_date),
        amount: Some(amount),
        unit: Some(unit),
        calendar: Some("co-judicial".into()),
        rule_id: rule_id.map(str::to_owned),
    }
}

fn date(value: &str) -> NaiveDate {
    value.parse().unwrap()
}

#[test]
fn reposicion_counts_three_days_after_notification() {
    let result = compute(
        request(
            "2026-12-01",
            3,
            DeadlineUnit::BusinessDays,
            Some("reposicion"),
        ),
        &calendar(),
    )
    .unwrap();
    assert_eq!(
        result.counted_days,
        ["2026-12-02", "2026-12-03", "2026-12-04"].map(date)
    );
    assert_eq!(result.rule.norm, "CGP, art. 318");
}

#[test]
fn apelacion_explains_the_holiday_and_the_due_date() {
    let result = compute(
        request(
            "2026-12-04",
            3,
            DeadlineUnit::BusinessDays,
            Some("apelacion-auto"),
        ),
        &calendar(),
    )
    .unwrap();
    assert_eq!(
        result.counted_days,
        ["2026-12-07", "2026-12-09", "2026-12-10"].map(date)
    );
    assert_eq!(result.excluded_days.len(), 3);
    assert!(result.explanation_es.contains("CGP, art. 322"));
    assert!(result.explanation_es.contains("vence el 10/12/2026"));
    assert!(result
        .explanation_es
        .contains("08/12/2026 (Inmaculada Concepción)"));
}

#[test]
fn ejecutoria_resumes_after_recess_and_observed_reyes() {
    let result = compute(
        request(
            "2026-12-17",
            3,
            DeadlineUnit::BusinessDays,
            Some("ejecutoria"),
        ),
        &calendar(),
    )
    .unwrap();
    assert_eq!(
        result.counted_days,
        ["2026-12-18", "2027-01-12", "2027-01-13"].map(date)
    );
    assert_eq!(result.rule.norm, "CGP, art. 302");
    assert_eq!(
        result.excluded_days.last().unwrap().reason,
        ExclusionReason::Holiday
    );
}

#[test]
fn contestacion_verbal_counts_twenty_business_days() {
    let result = compute(
        request(
            "2026-02-02",
            20,
            DeadlineUnit::BusinessDays,
            Some("contestacion-verbal"),
        ),
        &calendar(),
    )
    .unwrap();
    assert_eq!(result.due_date, date("2026-03-02"));
    assert_eq!(result.counted_days.len(), 20);
    assert_eq!(result.rule.norm, "CGP, art. 369");
}

#[test]
fn missing_year_fails_instead_of_guessing_the_calendar() {
    let result = compute(
        request("2027-12-17", 2, DeadlineUnit::BusinessDays, None),
        &calendar(),
    );
    assert!(matches!(result, Err(RulesError::MissingYear(2028))));
}

#[test]
fn rejects_zero_unknown_calendar_and_invalid_rule() {
    let calendar = calendar();
    let mut req = request("2026-12-04", 0, DeadlineUnit::BusinessDays, None);
    assert!(matches!(
        compute(req.clone(), &calendar),
        Err(RulesError::ZeroAmount)
    ));
    req.amount = Some(3);
    req.calendar = Some("unknown".into());
    assert!(matches!(
        compute(req, &calendar),
        Err(RulesError::UnknownCalendar(_))
    ));
    let req = request("2026-12-04", 3, DeadlineUnit::BusinessDays, Some("unknown"));
    assert!(matches!(
        compute(req, &calendar),
        Err(RulesError::UnknownRule(_))
    ));
    let req = request(
        "2026-12-04",
        3,
        DeadlineUnit::CalendarDays,
        Some("apelacion-auto"),
    );
    assert!(matches!(
        compute(req, &calendar),
        Err(RulesError::RuleMismatch(_))
    ));
}

#[test]
fn named_rules_resolve_omitted_fields_and_validate_overrides() {
    let calendar = calendar();
    let request = DeadlineRequest {
        start_date: date("2026-12-04"),
        amount: None,
        unit: None,
        calendar: None,
        rule_id: Some("contestacion-verbal".into()),
    };
    let result = compute(request.clone(), &calendar).unwrap();
    assert_eq!(result.counted_days.len(), 20);
    assert_eq!(result.rule.id, "contestacion-verbal");

    for invalid in [
        DeadlineRequest {
            amount: Some(1),
            ..request.clone()
        },
        DeadlineRequest {
            calendar: Some("unknown".into()),
            ..request.clone()
        },
    ] {
        assert!(matches!(
            compute(invalid, &calendar),
            Err(RulesError::RuleMismatch(_))
        ));
    }

    let months = DeadlineRequest {
        rule_id: Some("cgp-118-months".into()),
        ..request
    };
    assert!(matches!(
        compute(months.clone(), &calendar),
        Err(RulesError::MissingField("amount"))
    ));
    assert!(matches!(
        compute_bounded(
            DeadlineRequest {
                amount: Some(1_201),
                ..months.clone()
            },
            &calendar
        ),
        Err(RulesError::AmountLimit(1_200))
    ));
    let result = compute(
        DeadlineRequest {
            amount: Some(1),
            ..months
        },
        &calendar,
    )
    .unwrap();
    assert_eq!(result.due_date, date("2027-01-12"));
}

#[test]
fn returns_an_error_before_iterating_an_unrepresentable_date() {
    let mut req = request("2026-12-04", 1, DeadlineUnit::CalendarDays, None);
    req.start_date = NaiveDate::MAX;
    assert!(matches!(
        compute(req, &calendar()),
        Err(RulesError::DateOverflow)
    ));
}
