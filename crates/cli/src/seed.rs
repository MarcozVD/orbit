use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use chrono::{Duration, FixedOffset, Utc};
use orbit_core::{
    Actor, ActorKind, DeadlineRequest, DeadlineResult, DeadlineUnit, Item, ItemKind, ItemPriority,
    ItemSource, ItemStatus, Project, ProjectStatus,
};
use store::Store;

pub fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

pub fn database_path(root: &Path) -> std::io::Result<PathBuf> {
    let path = std::env::var_os("ORBIT_DB_PATH")
        .map(PathBuf::from)
        .unwrap_or_else(|| root.join("data/orbit.sqlite"));
    std::path::absolute(path)
}

pub async fn seed(store: &Store, rules_dir: &Path) -> Result<()> {
    let person = Actor {
        kind: ActorKind::Person,
        id: "person:demo".into(),
        name: "Persona de la demo".into(),
        simulated: false,
    };
    let now = store::now();
    for id in [
        "profile:lawyer",
        "profile:student",
        "profile:accountant",
        "profile:doctor",
    ] {
        store.apply_profile(id, &person).await?;
    }
    for (id, name, space) in [
        ("project:perez", "Pérez vs. Gómez", "space:procesos"),
        ("project:lopez", "López vs. Rivas", "space:procesos"),
        ("project:calculo", "Cálculo II", "space:materias"),
        (
            "project:software",
            "Ingeniería de Software",
            "space:materias",
        ),
        (
            "project:cliente-alfa",
            "Cliente Demo Alfa",
            "space:clientes-contables",
        ),
        (
            "project:cliente-beta",
            "Cliente Demo Beta",
            "space:clientes-contables",
        ),
        ("project:paciente-ar", "A. R.", "space:pacientes"),
        ("project:paciente-lm", "L. M.", "space:pacientes"),
    ] {
        store
            .insert_project(&Project {
                id: id.into(),
                name: name.into(),
                description: Some("Ejemplo ficticio para la demo.".into()),
                space_id: space.into(),
                status: ProjectStatus::Active,
                progress: 0,
                next_due_date: None,
                created_by: person.clone(),
                updated_by: person.clone(),
                created_at: now.clone(),
                updated_at: now.clone(),
            })
            .await?;
    }

    let bogota = FixedOffset::west_opt(5 * 3600).context("invalid demo time zone")?;
    let today = Utc::now().with_timezone(&bogota).date_naive();
    let tomorrow = today + Duration::days(1);
    let next_week = today + Duration::days(5);
    let fixtures = [
        (
            "item:auto-perez",
            "Recurso de reposición — Pérez vs. Gómez",
            ItemKind::Deadline,
            "space:procesos",
            Some("project:perez"),
            None,
            None,
        ),
        (
            "item:revision-lopez",
            "Revisar expediente — López vs. Rivas",
            ItemKind::Task,
            "space:procesos",
            Some("project:lopez"),
            Some(next_week),
            None,
        ),
        (
            "item:audiencia-martinez-expediente",
            "Revisar expediente y pruebas",
            ItemKind::Task,
            "space:audiencias",
            None,
            Some(today),
            None,
        ),
        (
            "item:audiencia-martinez-citaciones",
            "Confirmar citaciones y enlace",
            ItemKind::Task,
            "space:audiencias",
            None,
            Some(today),
            None,
        ),
        (
            "item:audiencia-martinez",
            "Audiencia — Martínez vs. Andina S.A.S.",
            ItemKind::Event,
            "space:audiencias",
            None,
            None,
            Some((tomorrow, "09:00", "10:00")),
        ),
        (
            "item:entrega-calculo",
            "Resolver taller — Cálculo II",
            ItemKind::Task,
            "space:entregas",
            Some("project:calculo"),
            Some(next_week),
            None,
        ),
        (
            "item:entrega-software",
            "Entregar prototipo — Ingeniería de Software",
            ItemKind::Task,
            "space:entregas",
            Some("project:software"),
            Some(next_week),
            None,
        ),
        (
            "item:obligacion-alfa-conciliar",
            "Conciliar movimientos del mes",
            ItemKind::Task,
            "space:obligaciones",
            Some("project:cliente-alfa"),
            Some(today),
            None,
        ),
        (
            "item:obligacion-alfa-soportes",
            "Revisar soportes del cierre",
            ItemKind::Task,
            "space:obligaciones",
            Some("project:cliente-alfa"),
            Some(tomorrow),
            None,
        ),
        (
            "item:obligacion-beta-cierre",
            "Preparar borrador del cierre",
            ItemKind::Task,
            "space:obligaciones",
            Some("project:cliente-beta"),
            Some(next_week),
            None,
        ),
        (
            "item:obligacion-alfa-iva",
            "IVA bimestral 11–12/2026",
            ItemKind::Task,
            "space:obligaciones",
            Some("project:cliente-alfa"),
            Some("2027-01-18".parse()?),
            None,
        ),
        (
            "item:obligacion-beta-rst",
            "Anticipo de régimen simple 11–12/2026",
            ItemKind::Task,
            "space:obligaciones",
            Some("project:cliente-beta"),
            Some("2027-01-26".parse()?),
            None,
        ),
        (
            "item:control-ar",
            "Control de seguimiento — A. R.",
            ItemKind::Event,
            "space:agenda-medica",
            Some("project:paciente-ar"),
            None,
            Some((tomorrow, "10:00", "10:30")),
        ),
        (
            "item:control-lm",
            "Control de seguimiento — L. M.",
            ItemKind::Event,
            "space:agenda-medica",
            Some("project:paciente-lm"),
            None,
            Some((tomorrow, "11:00", "11:30")),
        ),
        (
            "item:control-lm-confirmar",
            "Confirmar próximo control — L. M.",
            ItemKind::Task,
            "space:controles",
            Some("project:paciente-lm"),
            Some(tomorrow),
            None,
        ),
        // Student week already has classes and a study session: a plan has to fit around them (T36).
        (
            "item:clase-calculo",
            "Clase — Cálculo II",
            ItemKind::Event,
            "space:materias",
            Some("project:calculo"),
            None,
            Some((tomorrow, "08:00", "10:00")),
        ),
        (
            "item:laboratorio-software",
            "Laboratorio — Ingeniería de Software",
            ItemKind::Event,
            "space:entregas",
            Some("project:software"),
            None,
            Some((tomorrow, "14:00", "16:00")),
        ),
        (
            "item:asesoria-calculo",
            "Asesoría — Cálculo II",
            ItemKind::Event,
            "space:materias",
            Some("project:calculo"),
            None,
            Some((tomorrow, "09:30", "10:30")),
        ),
        (
            "item:estudio-grupo-calculo",
            "Estudio en grupo — Cálculo II",
            ItemKind::TimeBlock,
            "space:materias",
            Some("project:calculo"),
            None,
            Some((tomorrow, "18:00", "20:00")),
        ),
    ];
    for (id, title, kind, space, project, due_date, schedule) in fixtures {
        let mut tags = vec!["ejemplo".into()];
        match id {
            "item:obligacion-alfa-iva" => tags.push("dian:2026:iva-bimestral:11-12:4".into()),
            "item:obligacion-beta-rst" => tags.push("dian:2026:rst-anticipo:11-12:0".into()),
            _ => (),
        }
        let depends_on = if id == "item:audiencia-martinez" {
            vec![
                "item:audiencia-martinez-expediente".into(),
                "item:audiencia-martinez-citaciones".into(),
            ]
        } else {
            vec![]
        };
        store
            .insert_item(&Item {
                id: id.into(),
                kind,
                title: title.into(),
                description: Some("Ejemplo ficticio para la demo.".into()),
                status: ItemStatus::Todo,
                space_id: space.into(),
                project_id: project.map(str::to_owned),
                assignee: Some(person.clone()),
                starts_at: schedule.map(|(date, start, _)| format!("{date}T{start}:00-05:00")),
                ends_at: schedule.map(|(date, _, end)| format!("{date}T{end}:00-05:00")),
                due_date: due_date.map(|date| date.to_string()),
                calculation_id: None,
                estimated_minutes: Some(60),
                priority: ItemPriority::Medium,
                tags,
                depends_on,
                recurrence: None,
                source: ItemSource::Manual,
                created_by: person.clone(),
                updated_by: person.clone(),
                created_at: now.clone(),
                updated_at: now.clone(),
            })
            .await?;
    }

    let item = store.item("item:auto-perez").await?;
    if item.kind == ItemKind::Deadline {
        // H100: the saved calculation must not expire while the sample data waits for the demo.
        // Pick the start date whose CGP art. 318 result lands closest to tomorrow (the notice the
        // script narrates), searching the previous three weeks so holidays and weekends still find
        // a business-day answer.
        let calendar = rules::Calendar::load(rules_dir)?;
        let target = today + Duration::days(1);
        let mut best: Option<(i64, DeadlineRequest, DeadlineResult)> = None;
        for back in 0..=21 {
            let Some(start) = today.checked_sub_signed(Duration::days(back)) else {
                continue;
            };
            let request = DeadlineRequest {
                start_date: start,
                amount: Some(3),
                unit: Some(DeadlineUnit::BusinessDays),
                calendar: Some("co-judicial".into()),
                rule_id: Some("reposicion".into()),
            };
            let Ok(result) = rules::compute(request.clone(), &calendar) else {
                continue;
            };
            // The narrated notice is «mañana vence»: never pick a deadline that is already due.
            if result.due_date < target {
                continue;
            }
            let distance = (result.due_date - target).num_days();
            if best
                .as_ref()
                .is_none_or(|(closest, _, _)| distance < *closest)
            {
                best = Some((distance, request, result));
            }
        }
        if let Some((_, request, result)) = best {
            let stale = item.calculation_id.is_none()
                || item.due_date.as_deref() != Some(result.due_date.to_string().as_str());
            if stale {
                let actor = Actor {
                    kind: ActorKind::Rule,
                    id: "rule:co-judicial".into(),
                    name: "Motor de vencimientos".into(),
                    simulated: false,
                };
                store
                    .save_calculation(&item.id, request, result, &actor)
                    .await?;
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use orbit_core::{Profile, ProfileKind, Space};
    use reqwest::{Client, Method};
    use serde_json::Value;

    use super::*;

    #[tokio::test]
    async fn accountant_and_doctor_can_be_applied_and_show_seed_data() {
        let store = Store::memory().await.unwrap();
        let rules = repo_root().join("rules");
        let server = api::Server::bind(store.clone(), &rules, 0, api::new_token())
            .await
            .unwrap();
        let config = server.config().clone();
        let task = tokio::spawn(server.serve());
        let client = Client::builder().no_proxy().build().unwrap();
        let request = |method, path: String| {
            let request = client
                .request(method, format!("{}{path}", config.base_url))
                .header("X-Orbit-Token", &config.token);
            async move {
                request
                    .send()
                    .await
                    .unwrap()
                    .error_for_status()
                    .unwrap()
                    .json::<Value>()
                    .await
                    .unwrap()
            }
        };
        let catalog = request(Method::GET, "/api/profiles".to_owned()).await;
        let profiles: Vec<Profile> = serde_json::from_value(catalog["profiles"].clone()).unwrap();
        let existing = request(Method::GET, "/api/spaces".to_owned()).await;
        assert_eq!(existing["spaces"].as_array().unwrap().len(), 0);
        let cases = [
            (
                "profile:accountant",
                ProfileKind::Accountant,
                ["Clientes", "Obligaciones", "Documentos"],
                "space:clientes-contables",
                "space:obligaciones",
                5,
            ),
            (
                "profile:doctor",
                ProfileKind::Custom,
                ["Pacientes", "Agenda", "Controles"],
                "space:pacientes",
                "space:agenda-medica",
                2,
            ),
        ];
        for (id, kind, names, _, _, _) in cases {
            let profile = profiles.iter().find(|profile| profile.id == id).unwrap();
            assert!(profile.available);
            assert_eq!(profile.kind, kind);
            assert!(profile.rule_ids.is_empty());
            let applied = request(Method::POST, format!("/api/profiles/{id}/apply")).await;
            let spaces: Vec<Space> = serde_json::from_value(applied["spaces"].clone()).unwrap();
            assert_eq!(
                spaces
                    .iter()
                    .map(|space| space.name.as_str())
                    .collect::<Vec<_>>(),
                names
            );
            assert_eq!(
                spaces.iter().map(|space| &space.id).collect::<Vec<_>>(),
                profile.space_ids.iter().collect::<Vec<_>>()
            );
            assert!(spaces
                .iter()
                .all(|space| space.profile_id == id && !space.columns.is_empty()));
        }

        seed(&store, &rules).await.unwrap();
        seed(&store, &rules).await.unwrap();
        for (_, kind, _, projects_space, items_space, count) in cases {
            let projects = request(
                Method::GET,
                format!("/api/projects?space_id={projects_space}"),
            )
            .await;
            let projects: Vec<Project> =
                serde_json::from_value(projects["projects"].clone()).unwrap();
            assert_eq!(projects.len(), 2);
            assert!(projects
                .iter()
                .all(|project| project.description.as_deref()
                    == Some("Ejemplo ficticio para la demo.")));
            if kind == ProfileKind::Custom {
                assert_eq!(
                    projects
                        .iter()
                        .map(|project| project.name.as_str())
                        .collect::<Vec<_>>(),
                    ["A. R.", "L. M."]
                );
            }
            let items = request(Method::GET, format!("/api/items?space_id={items_space}")).await;
            let items: Vec<Item> = serde_json::from_value(items["items"].clone()).unwrap();
            assert_eq!(items.len(), count);
            assert!(items.iter().all(|item| {
                item.calculation_id.is_none()
                    && item.tags.iter().any(|tag| tag == "ejemplo")
                    && projects
                        .iter()
                        .any(|project| item.project_id.as_deref() == Some(project.id.as_str()))
            }));
            if kind == ProfileKind::Custom {
                assert!(items
                    .iter()
                    .all(|item| item.starts_at.is_some() && item.ends_at.is_some()));
            } else {
                let dated_obligations: Vec<_> = items
                    .iter()
                    .filter_map(|item| {
                        let reference = item.tags.iter().find(|tag| tag.starts_with("dian:"))?;
                        Some((reference.as_str(), item.due_date.as_deref()))
                    })
                    .collect();
                assert_eq!(dated_obligations.len(), 2);
                assert!(dated_obligations
                    .contains(&("dian:2026:iva-bimestral:11-12:4", Some("2027-01-18"),)));
                assert!(dated_obligations
                    .contains(&("dian:2026:rst-anticipo:11-12:0", Some("2027-01-26"),)));
            }
        }
        let controls = request(
            Method::GET,
            "/api/items?space_id=space:controles".to_owned(),
        )
        .await;
        assert_eq!(controls["items"].as_array().unwrap().len(), 1);
        task.abort();
        let _ = task.await;
    }

    #[tokio::test]
    async fn the_saved_deadline_stays_relative_to_the_demo_day() {
        // H100: the Pérez calculation must not be pinned to a December date. The seed picks the
        // start date that puts the CGP art. 318 answer on tomorrow (or the nearest business day).
        let store = Store::memory().await.unwrap();
        let rules = repo_root().join("rules");
        seed(&store, &rules).await.unwrap();

        let item = store.item("item:auto-perez").await.unwrap();
        assert!(item.calculation_id.is_some(), "the seed saves the calculation");
        let due: chrono::NaiveDate = item
            .due_date
            .as_deref()
            .expect("a computed deadline has a due date")
            .parse()
            .unwrap();
        let bogota = FixedOffset::west_opt(5 * 3600).unwrap();
        let today = Utc::now().with_timezone(&bogota).date_naive();
        let tomorrow = today + Duration::days(1);
        let lead = (due - tomorrow).num_days();
        // Never in the past, and never further than a long weekend/holiday jump from tomorrow.
        assert!(
            (0..=4).contains(&lead),
            "due {due} sits {lead} days from tomorrow; it must be the next business day"
        );

        // Seeding again on the same day keeps one calculation (idempotent, no drift).
        seed(&store, &rules).await.unwrap();
        let again = store.item("item:auto-perez").await.unwrap();
        assert_eq!(again.calculation_id, item.calculation_id);
        assert_eq!(again.due_date, item.due_date);
    }
}
