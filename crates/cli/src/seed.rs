use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use chrono::{Duration, FixedOffset, Utc};
use orbit_core::{
    Actor, ActorKind, DeadlineRequest, DeadlineUnit, Item, ItemKind, ItemPriority, ItemSource,
    ItemStatus, Project, ProjectStatus,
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
    for id in ["profile:lawyer", "profile:student"] {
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
        ),
        (
            "item:revision-lopez",
            "Revisar expediente — López vs. Rivas",
            ItemKind::Task,
            "space:procesos",
            Some("project:lopez"),
            Some(next_week),
        ),
        (
            "item:audiencia-martinez",
            "Audiencia — Martínez vs. Andina S.A.S.",
            ItemKind::Event,
            "space:audiencias",
            None,
            None,
        ),
        (
            "item:entrega-calculo",
            "Resolver taller — Cálculo II",
            ItemKind::Task,
            "space:entregas",
            Some("project:calculo"),
            Some(next_week),
        ),
        (
            "item:entrega-software",
            "Entregar prototipo — Ingeniería de Software",
            ItemKind::Task,
            "space:entregas",
            Some("project:software"),
            Some(next_week),
        ),
    ];
    for (id, title, kind, space, project, due_date) in fixtures {
        let hearing = kind == ItemKind::Event;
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
                starts_at: hearing.then(|| format!("{tomorrow}T09:00:00-05:00")),
                ends_at: hearing.then(|| format!("{tomorrow}T10:00:00-05:00")),
                due_date: due_date.map(|date| date.to_string()),
                calculation_id: None,
                estimated_minutes: Some(60),
                priority: ItemPriority::Medium,
                tags: vec!["ejemplo".into()],
                depends_on: vec![],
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
    if item.calculation_id.is_none() && item.kind == ItemKind::Deadline {
        let calendar = rules::Calendar::load(rules_dir)?;
        let request = DeadlineRequest {
            start_date: "2026-12-04".parse()?,
            amount: Some(3),
            unit: Some(DeadlineUnit::BusinessDays),
            calendar: Some("co-judicial".into()),
            rule_id: Some("reposicion".into()),
        };
        let result = rules::compute(request.clone(), &calendar)?;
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
    Ok(())
}
