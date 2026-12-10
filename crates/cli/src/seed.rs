//! Sample data for development and the demo.
//!
//! Rule L7.2: sample data lives here, never in a migration, and every name is **clearly
//! fictitious** (`Pérez Demo`, `Juzgado 3 Demo`, `Cliente Ficticio S.A.`).
//!
//! Rule H3: simulated data is labelled in the data itself (`Actor::simulated`) so the UI can
//! mark it, and rule H4: nothing simulated is used in the video.
//!
//! HUECO: the seed writes JSON next to the repo instead of going through `store` because T2
//! (SQLite + migrations) has not landed yet. When it does, this module must call the store
//! instead of `write_seed_file`, keeping the same fixture functions.

use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use orbit_core::{
    Actor, ActorKind, BoardColumn, Item, ItemKind, ItemPriority, ItemSource, ItemStatus,
    PreAction, Profile, ProfileKind, ProfileVocabulary, Project, ProjectStatus, Run, RunStatus,
    Space,
};
use serde::Serialize;

/// The whole sample dataset, as written to `data/seed.json`.
#[derive(Debug, Serialize)]
pub struct SeedData {
    /// Marks the file as sample data so nothing loads it as if it were real.
    pub __sample_data__: bool,
    pub generated_at: String,
    pub profiles: Vec<Profile>,
    pub spaces: Vec<Space>,
    pub projects: Vec<Project>,
    pub items: Vec<Item>,
    pub runs: Vec<Run>,
}

fn person() -> Actor {
    Actor {
        kind: ActorKind::Person,
        id: "person:demo".into(),
        name: "Ana Demo".into(),
        simulated: false,
    }
}

fn assistant() -> Actor {
    Actor {
        kind: ActorKind::Assistant,
        id: "assistant".into(),
        name: "Asistente".into(),
        simulated: false,
    }
}

fn rule_engine() -> Actor {
    Actor {
        kind: ActorKind::Rule,
        id: "rule:co-judicial".into(),
        name: "Motor de vencimientos (co-judicial)".into(),
        simulated: false,
    }
}

/// A **simulated** agent, for development only. It is tagged in the data and shown as simulated
/// in the UI (H3); it must never appear in the video (H4).
fn simulated_agent() -> Actor {
    Actor {
        kind: ActorKind::Agent,
        id: "agent:simulated-builder".into(),
        name: "Agente simulado (desarrollo)".into(),
        simulated: true,
    }
}

fn columns(statuses: [ItemStatus; 3]) -> Vec<BoardColumn> {
    let titles = ["Pendiente", "En curso", "Hecho"];
    statuses
        .into_iter()
        .enumerate()
        .map(|(index, status)| BoardColumn {
            id: format!("col-{index}"),
            title: titles[index].to_string(),
            status,
            order: index as i32,
        })
        .collect()
}

fn profiles() -> Vec<Profile> {
    vec![
        Profile {
            id: "profile:lawyer".into(),
            kind: ProfileKind::Lawyer,
            name: "Abogado".into(),
            space_ids: vec![
                "space:procesos".into(),
                "space:clientes".into(),
                "space:audiencias".into(),
            ],
            vocabulary: ProfileVocabulary {
                project: "proceso".into(),
                item: "actuación".into(),
                event: "audiencia".into(),
            },
            pre_actions: vec![
                PreAction {
                    id: "pre:hearing".into(),
                    label: "Marcar audiencia".into(),
                    action: "create_item:event".into(),
                    conversational: true,
                },
                PreAction {
                    id: "pre:auto".into(),
                    label: "Registrar auto".into(),
                    action: "create_deadline".into(),
                    conversational: true,
                },
                PreAction {
                    id: "pre:term".into(),
                    label: "Vence término".into(),
                    action: "open_deadline".into(),
                    conversational: false,
                },
            ],
            rule_ids: vec!["co.cgp.318.reposicion".into()],
            default_view: "today".into(),
            available: true,
        },
        Profile {
            id: "profile:student".into(),
            kind: ProfileKind::Student,
            name: "Estudiante".into(),
            space_ids: vec![
                "space:materias".into(),
                "space:entregas".into(),
                "space:personal".into(),
            ],
            vocabulary: ProfileVocabulary {
                project: "materia".into(),
                item: "entrega".into(),
                event: "parcial".into(),
            },
            pre_actions: vec![
                PreAction {
                    id: "pre:delivery".into(),
                    label: "Nueva entrega".into(),
                    action: "create_item:task".into(),
                    conversational: true,
                },
                PreAction {
                    id: "pre:exam".into(),
                    label: "Marcar parcial".into(),
                    action: "create_item:event".into(),
                    conversational: false,
                },
            ],
            rule_ids: vec![],
            default_view: "today".into(),
            available: true,
        },
        Profile {
            id: "profile:accountant".into(),
            kind: ProfileKind::Accountant,
            name: "Contador".into(),
            space_ids: vec![],
            vocabulary: ProfileVocabulary {
                project: "cliente".into(),
                item: "obligación".into(),
                event: "vencimiento".into(),
            },
            pre_actions: vec![],
            rule_ids: vec![],
            default_view: "today".into(),
            available: false,
        },
        Profile {
            id: "profile:developer".into(),
            kind: ProfileKind::Developer,
            name: "Desarrollador".into(),
            space_ids: vec![],
            vocabulary: ProfileVocabulary {
                project: "proyecto".into(),
                item: "tarea".into(),
                event: "hito".into(),
            },
            pre_actions: vec![],
            rule_ids: vec![],
            default_view: "kanban".into(),
            available: false,
        },
        Profile {
            id: "profile:personal".into(),
            kind: ProfileKind::Personal,
            name: "Personal".into(),
            space_ids: vec![],
            vocabulary: ProfileVocabulary {
                project: "plan".into(),
                item: "pendiente".into(),
                event: "cita".into(),
            },
            pre_actions: vec![],
            rule_ids: vec![],
            default_view: "today".into(),
            available: false,
        },
    ]
}

fn spaces() -> Vec<Space> {
    vec![
        Space {
            id: "space:procesos".into(),
            profile_id: "profile:lawyer".into(),
            name: "Procesos".into(),
            order: 0,
            columns: columns([ItemStatus::Todo, ItemStatus::InProgress, ItemStatus::Done]),
        },
        Space {
            id: "space:clientes".into(),
            profile_id: "profile:lawyer".into(),
            name: "Clientes".into(),
            order: 1,
            columns: columns([ItemStatus::Todo, ItemStatus::InProgress, ItemStatus::Done]),
        },
        Space {
            id: "space:audiencias".into(),
            profile_id: "profile:lawyer".into(),
            name: "Audiencias".into(),
            order: 2,
            columns: columns([ItemStatus::Todo, ItemStatus::InProgress, ItemStatus::Done]),
        },
        Space {
            id: "space:materias".into(),
            profile_id: "profile:student".into(),
            name: "Materias".into(),
            order: 0,
            columns: columns([ItemStatus::Todo, ItemStatus::InProgress, ItemStatus::Done]),
        },
        Space {
            id: "space:entregas".into(),
            profile_id: "profile:student".into(),
            name: "Entregas".into(),
            order: 1,
            columns: columns([ItemStatus::Todo, ItemStatus::InProgress, ItemStatus::Done]),
        },
        Space {
            id: "space:personal".into(),
            profile_id: "profile:student".into(),
            name: "Personal".into(),
            order: 2,
            columns: columns([ItemStatus::Todo, ItemStatus::InProgress, ItemStatus::Done]),
        },
    ]
}

fn projects(now: &str) -> Vec<Project> {
    vec![
        Project {
            id: "project:perez".into(),
            name: "Proceso laboral Pérez Demo".into(),
            description: Some("Demanda ficticia usada solo en la demo.".into()),
            space_id: "space:procesos".into(),
            status: ProjectStatus::Active,
            progress: 40,
            next_due_date: Some(short_date(now, 3)),
            created_by: person(),
            updated_by: person(),
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        Project {
            id: "project:calculo".into(),
            name: "Materia Cálculo Demo".into(),
            description: Some("Materia ficticia del perfil estudiante.".into()),
            space_id: "space:materias".into(),
            status: ProjectStatus::Active,
            progress: 20,
            next_due_date: Some(short_date(now, 5)),
            created_by: person(),
            updated_by: assistant(),
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
    ]
}

fn items(now: &str) -> Vec<Item> {
    vec![
        Item {
        id: "item:auto-perez".into(),
        kind: ItemKind::Deadline,
        title: "Recurso de reposición — proceso Pérez Demo".into(),
        description: Some("Auto notificado por estado. Término de 3 días hábiles (art. 318 CGP).".into()),
        status: ItemStatus::Todo,
        space_id: "space:procesos".into(),
        project_id: Some("project:perez".into()),
        assignee: Some(person()),
        starts_at: None,
        ends_at: None,
        // Calculation is filled in by the deadline engine (crates/rules, T3); until then the
        // date is the fixture value of the sample case.
        due_date: Some(short_date(now, 3)),
        calculation_id: Some("calc:auto-perez".into()),
        estimated_minutes: Some(90),
        priority: ItemPriority::High,
        tags: vec!["término".into(), "demo".into()],
        depends_on: vec![],
        recurrence: None,
        source: ItemSource::Manual,
        created_by: person(),
        updated_by: rule_engine(),
        created_at: now.to_string(),
        updated_at: now.to_string(),
        },

        Item {
        id: "item:audiencia-perez".into(),
        kind: ItemKind::Event,
        title: "Audiencia de conciliación — Juzgado 3 Demo".into(),
        description: Some("Audiencia ficticia para la demo.".into()),
        status: ItemStatus::Todo,
        space_id: "space:audiencias".into(),
        project_id: Some("project:perez".into()),
        assignee: Some(person()),
        starts_at: Some(short_date(now, 1) + "T09:00:00-05:00"),
        ends_at: Some(short_date(now, 1) + "T10:00:00-05:00"),
        due_date: None,
        calculation_id: None,
        estimated_minutes: Some(60),
        priority: ItemPriority::Urgent,
        tags: vec!["audiencia".into()],
        depends_on: vec![],
        recurrence: None,
        source: ItemSource::Assistant,
        created_by: assistant(),
        updated_by: person(),
        created_at: now.to_string(),
        updated_at: now.to_string(),
        },

        Item {
        id: "item:bloque-recurso".into(),
        kind: ItemKind::TimeBlock,
        title: "Preparar recurso — proceso Pérez Demo".into(),
        description: Some("Bloque sugerido antes de que venza el término.".into()),
        status: ItemStatus::Todo,
        space_id: "space:procesos".into(),
        project_id: Some("project:perez".into()),
        assignee: Some(person()),
        starts_at: Some(short_date(now, 2) + "T09:00:00-05:00"),
        ends_at: Some(short_date(now, 2) + "T10:00:00-05:00"),
        due_date: None,
        calculation_id: None,
        estimated_minutes: Some(60),
        priority: ItemPriority::High,
        tags: vec!["bloque".into()],
        depends_on: vec!["item:auto-perez".into()],
        recurrence: None,
        source: ItemSource::Assistant,
        created_by: assistant(),
        updated_by: assistant(),
        created_at: now.to_string(),
        updated_at: now.to_string(),
        },

        Item {
        id: "item:entrega-calculo".into(),
        kind: ItemKind::Task,
        title: "Entrega taller 2 — Cálculo Demo".into(),
        description: Some("Entrega ficticia del perfil estudiante.".into()),
        status: ItemStatus::InProgress,
        space_id: "space:entregas".into(),
        project_id: Some("project:calculo".into()),
        assignee: Some(person()),
        starts_at: None,
        ends_at: None,
        due_date: Some(short_date(now, 5)),
        calculation_id: None,
        estimated_minutes: Some(120),
        priority: ItemPriority::Medium,
        tags: vec!["entrega".into()],
        depends_on: vec![],
        recurrence: None,
        source: ItemSource::Manual,
        created_by: person(),
        updated_by: person(),
        created_at: now.to_string(),
        updated_at: now.to_string(),
        },

        Item {
        id: "item:nota-habitos".into(),
        kind: ItemKind::Note,
        title: "Nota: rutina de estudio".into(),
        description: Some("Nota ficticia para probar la vista de lista.".into()),
        status: ItemStatus::Backlog,
        space_id: "space:personal".into(),
        project_id: None,
        assignee: None,
        starts_at: None,
        ends_at: None,
        due_date: None,
        calculation_id: None,
        estimated_minutes: None,
        priority: ItemPriority::Low,
        tags: vec![],
        depends_on: vec![],
        recurrence: Some("FREQ=WEEKLY;BYDAY=MO,WE,FR".into()),
        source: ItemSource::Manual,
        created_by: person(),
        updated_by: person(),
        created_at: now.to_string(),
        updated_at: now.to_string(),
        },
    ]
}

fn runs(now: &str) -> Vec<Run> {
    vec![Run {
        id: "run:simulated-1".into(),
        project_id: "project:perez".into(),
        item_id: Some("item:auto-perez".into()),
        agent_id: "agent:simulated-builder".into(),
        agent_name: simulated_agent().name,
        status: RunStatus::Running,
        progress: 35,
        logs: vec![
            "Datos simulados: este run solo existe para desarrollar el apartado de agentes.".into(),
        ],
        started_at: now.to_string(),
        finished_at: None,
    }]
}

/// Builds the whole fixture. `now` is the RFC 3339 timestamp stamped on every record.
pub fn build(now: &str) -> SeedData {
    SeedData {
        __sample_data__: true,
        generated_at: now.to_string(),
        profiles: profiles(),
        spaces: spaces(),
        projects: projects(now),
        items: items(now),
        runs: runs(now),
    }
}

/// `YYYY-MM-DD`, `offset` days after the date part of `now`.
fn short_date(now: &str, offset: i64) -> String {
    use chrono::{Duration, NaiveDate};

    let date = NaiveDate::parse_from_str(now.get(..10).unwrap_or("2026-01-01"), "%Y-%m-%d")
        .unwrap_or_else(|_| NaiveDate::from_ymd_opt(2026, 1, 1).unwrap_or_default());
    (date + Duration::days(offset))
        .format("%Y-%m-%d")
        .to_string()
}

/// Repository root, resolved from this crate's location so the command works from anywhere.
pub fn repo_root() -> PathBuf {
    let resolved = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .canonicalize()
        .unwrap_or_else(|_| PathBuf::from("."));

    // Windows canonicalisation returns a `\\?\` verbatim path, which is noisy in the terminal.
    match resolved.to_str() {
        Some(text) if text.starts_with(r"\\?\") => PathBuf::from(&text[4..]),
        _ => resolved,
    }
}

/// Default location of the generated sample data.
pub fn seed_path() -> PathBuf {
    repo_root().join("data").join("seed.json")
}

/// Writes `data/seed.json` and returns where it went.
pub fn write_seed_file() -> Result<PathBuf> {
    let now = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let data = build(&now);
    let path = seed_path();

    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .with_context(|| format!("could not create {}", parent.display()))?;
    }

    let json = serde_json::to_string_pretty(&data).context("could not serialise the sample data")?;
    std::fs::write(&path, json).with_context(|| format!("could not write {}", path.display()))?;

    Ok(path)
}
