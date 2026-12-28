//! N3 tester: checks the seeded deadline against an independent reading of the calendar.
//!
//! `seed_on` is private to `seed.rs`; including the file here keeps the dev code untouched while
//! letting these tests call it with fixed dates.

#[allow(dead_code)]
mod seed {
    include!("../src/seed.rs");

    mod tester {
        use std::collections::BTreeSet;
        use std::fs;

        use chrono::{Datelike, Days, NaiveDate, Weekday};
        use serde_json::Value;

        use super::*;

        fn read_json(path: &std::path::Path) -> Value {
            serde_json::from_slice(&fs::read(path).unwrap()).unwrap()
        }

        /// Judicial calendar read straight from `rules/` (no engine, no `rules::compute`).
        struct CalendarData {
            holidays: BTreeSet<NaiveDate>,
            recess: BTreeSet<NaiveDate>,
        }

        impl CalendarData {
            fn load() -> Self {
                let dir = repo_root().join("rules/co");
                let mut holidays = BTreeSet::new();
                for year in [2026, 2027] {
                    let table = read_json(&dir.join(format!("holidays/{year}.json")));
                    for date in table["data"]["holidays"].as_object().unwrap().keys() {
                        holidays.insert(date.parse().unwrap());
                    }
                }
                let table = read_json(&dir.join("judicial-recess.json"));
                let mut recess = BTreeSet::new();
                for periods in table["data"].as_object().unwrap().values() {
                    for period in periods.as_array().unwrap() {
                        let mut day: NaiveDate = period["start"].as_str().unwrap().parse().unwrap();
                        let end: NaiveDate = period["end"].as_str().unwrap().parse().unwrap();
                        while day <= end {
                            recess.insert(day);
                            day = day.succ_opt().unwrap();
                        }
                    }
                }
                Self { holidays, recess }
            }

            fn is_business(&self, day: NaiveDate) -> bool {
                !matches!(day.weekday(), Weekday::Sat | Weekday::Sun)
                    && !self.holidays.contains(&day)
                    && !self.recess.contains(&day)
            }

            /// First judicial business day strictly after `today`; `None` when the calendar has no
            /// data for that year (2028 is not in `rules/`).
            fn first_business_day_after(&self, today: NaiveDate) -> Option<NaiveDate> {
                let mut day = today;
                for _ in 0..400 {
                    day = day.checked_add_days(Days::new(1))?;
                    if !matches!(day.year(), 2026 | 2027) {
                        return None;
                    }
                    if self.is_business(day) {
                        return Some(day);
                    }
                }
                None
            }
        }

        async fn seeded_due(today: NaiveDate) -> (Option<String>, Option<String>) {
            let rules = repo_root().join("rules");
            let store = Store::memory().await.unwrap();
            seed_on(&store, &rules, today).await.unwrap();
            let item = store.item("item:auto-perez").await.unwrap();
            (item.due_date, item.calculation_id)
        }

        #[tokio::test]
        async fn seeded_due_is_the_first_judicial_business_day_for_every_day_of_the_window() {
            let calendar = CalendarData::load();
            let mut day: NaiveDate = "2026-12-14".parse().unwrap();
            let end: NaiveDate = "2027-01-15".parse().unwrap();
            while day <= end {
                let expected = calendar
                    .first_business_day_after(day)
                    .expect("calendar covers this window");
                let (due, calculation) = seeded_due(day).await;
                assert_eq!(
                    due.as_deref(),
                    Some(expected.to_string().as_str()),
                    "seeded on {day}"
                );
                assert!(calculation.is_some(), "missing calculation on {day}");
                day = day.succ_opt().unwrap();
            }
        }

        #[tokio::test]
        async fn fixed_dates_from_the_brief() {
            let calendar = CalendarData::load();
            for (day, expected) in [
                ("2026-12-15", "2026-12-16"),
                ("2026-12-11", "2026-12-14"),
                ("2026-12-18", "2027-01-12"),
                ("2026-12-28", "2027-01-12"),
                ("2027-01-08", "2027-01-12"),
                ("2027-01-11", "2027-01-12"),
            ] {
                let today: NaiveDate = day.parse().unwrap();
                assert_eq!(
                    calendar.first_business_day_after(today),
                    Some(expected.parse().unwrap()),
                    "independent calculation for {day}"
                );
                let (due, calculation) = seeded_due(today).await;
                assert_eq!(due.as_deref(), Some(expected), "seeded on {day}");
                assert!(calculation.is_some(), "missing calculation on {day}");
            }
        }

        #[tokio::test]
        async fn end_of_2027_walks_back_into_the_available_calendar() {
            let calendar = CalendarData::load();
            let mut failures = Vec::new();
            for (day, expected) in [
                ("2027-12-13", Some("2027-12-14")),
                ("2027-12-14", Some("2027-12-15")),
                ("2027-12-15", Some("2027-12-16")),
                ("2027-12-16", Some("2027-12-17")),
                ("2027-12-17", None),
            ] {
                let today: NaiveDate = day.parse().unwrap();
                assert_eq!(
                    calendar.first_business_day_after(today),
                    expected.map(|value| value.parse::<NaiveDate>().unwrap()),
                    "independent calculation for {day}"
                );
                let (due, calculation) = seeded_due(today).await;
                if due.as_deref() != expected || calculation.is_some() != expected.is_some() {
                    failures.push(format!(
                        "{day}: expected due {expected:?}, got due {due:?} (calculation present: {})",
                        calculation.is_some()
                    ));
                }
            }
            assert!(failures.is_empty(), "{}", failures.join("\n"));
        }

        #[tokio::test]
        async fn seeding_twice_on_the_same_day_is_idempotent() {
            let rules = repo_root().join("rules");
            for day in ["2026-12-15", "2026-12-18", "2026-12-28", "2027-01-08", "2027-01-11"] {
                let today: NaiveDate = day.parse().unwrap();
                let store = Store::memory().await.unwrap();
                seed_on(&store, &rules, today).await.unwrap();
                let first = store.item("item:auto-perez").await.unwrap();
                seed_on(&store, &rules, today).await.unwrap();
                let again = store.item("item:auto-perez").await.unwrap();
                assert_eq!(again.calculation_id, first.calculation_id, "id on {day}");
                assert_eq!(again.due_date, first.due_date, "due on {day}");
            }
        }
    }
}
