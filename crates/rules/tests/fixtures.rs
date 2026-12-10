use std::fs;
use std::path::{Path, PathBuf};

use chrono::NaiveDate;
use orbit_rules::{compute, Calendar, DeadlineRequest, ExcludedDay};
use serde::Deserialize;

#[derive(Deserialize)]
struct Suite {
    source: Vec<String>,
    cases: Vec<Case>,
}

#[derive(Deserialize)]
struct Case {
    name: String,
    validated_by: String,
    input: DeadlineRequest,
    expected: Expected,
}

#[derive(Deserialize)]
struct Expected {
    due_date: NaiveDate,
    norm: String,
    excluded_days: Vec<ExcludedDay>,
}

#[test]
fn deadline_fixtures() {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules");
    let calendar = Calendar::load(&dir).unwrap();
    let mut paths: Vec<PathBuf> = fs::read_dir(dir.join("tests"))
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect();
    paths.sort();
    assert!(!paths.is_empty());

    for path in paths {
        let suite: Suite = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
        assert!(!suite.source.is_empty(), "{}", path.display());
        assert!(!suite.cases.is_empty(), "{}", path.display());
        for case in suite.cases {
            // HUECO: these deadline cases are pending review by a Colombian lawyer.
            assert_eq!(case.validated_by, "pending-lawyer", "{}", case.name);
            let result = compute(case.input, &calendar)
                .unwrap_or_else(|error| panic!("{}: {error}", case.name));
            assert_eq!(result.due_date, case.expected.due_date, "{}", case.name);
            assert_eq!(result.rule.norm, case.expected.norm, "{}", case.name);
            assert_eq!(
                result.excluded_days, case.expected.excluded_days,
                "{}",
                case.name
            );
            assert_eq!(
                result.counted_days.last(),
                Some(&result.due_date),
                "{}",
                case.name
            );
            println!("{}: {}", case.name, result.explanation_es);
        }
    }
}
