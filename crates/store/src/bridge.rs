use std::collections::BTreeMap;

use events::Event;
use orbit_core::{
    Actor, ActorKind, BoardColumn, EventName, Item, ItemKind, ItemPriority, ItemSource, ItemStatus,
    Profile, ProfileKind, ProfileVocabulary, Project, ProjectStatus, Space,
};
use serde_json::json;
use sqlx::SqliteConnection;

use crate::{
    items, now, questions, runs, stamp_item, BridgeLog, BridgeRun, QuestionDraft, Result, Store,
    StoreError,
};

pub const BRIDGE_PROJECT_ID: &str = "project:orbit-team";
const SPACE_ID: &str = "space:orbit-team";
const PROFILE_ID: &str = "profile:orbit-team";

#[derive(Default)]
pub struct BridgeSnapshot {
    pub agents: BTreeMap<String, Actor>,
    pub tasks: Vec<BridgeTask>,
    pub runs: Vec<BridgeRun>,
    pub logs: Vec<BridgeLog>,
    pub questions: Vec<(String, QuestionDraft)>,
}

pub struct BridgeTask {
    pub key: String,
    pub title: String,
    pub status: ItemStatus,
    pub assignee: Option<Actor>,
    pub tags: Vec<String>,
    pub fingerprint: String,
}

impl Store {
    pub async fn sync_bridge(&self, snapshot: BridgeSnapshot) -> Result<()> {
        let mut tx = self.begin_write().await?;
        let mut events = Vec::new();
        ensure_board(&mut tx, &mut events).await?;
        sync_agents(&mut tx, snapshot.agents, &mut events).await?;
        for task in snapshot.tasks {
            sync_item(&mut tx, task, &mut events).await?;
        }
        for run in snapshot.runs {
            runs::sync_run(&mut tx, run, &mut events).await?;
        }
        for log in snapshot.logs {
            runs::sync_log(&mut tx, log, &mut events).await?;
        }
        for (key, draft) in snapshot.questions {
            if let Some((_, event)) = questions::insert_question(&mut tx, draft, Some(&key)).await?
            {
                events.push(event);
            }
        }
        self.commit_events(tx, events).await
    }
}

async fn ensure_board(connection: &mut SqliteConnection, events: &mut Vec<Event>) -> Result<()> {
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM projects WHERE id = ?)")
        .bind(BRIDGE_PROJECT_ID)
        .fetch_one(&mut *connection)
        .await?;
    if exists {
        return Ok(());
    }

    let profile = Profile {
        id: PROFILE_ID.into(),
        kind: ProfileKind::Custom,
        name: "Equipo de agentes".into(),
        space_ids: vec![SPACE_ID.into()],
        vocabulary: ProfileVocabulary {
            project: "proyecto".into(),
            item: "tarea".into(),
            event: "evento".into(),
        },
        pre_actions: vec![],
        rule_ids: vec![],
        default_view: "kanban".into(),
        available: false,
    };
    sqlx::query(
        "INSERT INTO profiles (id, catalog_order, document, visible) VALUES (?, 0, ?, 0)
         ON CONFLICT(id) DO NOTHING",
    )
    .bind(PROFILE_ID)
    .bind(serde_json::to_string(&profile)?)
    .execute(&mut *connection)
    .await?;
    let space = Space {
        id: SPACE_ID.into(),
        profile_id: PROFILE_ID.into(),
        name: profile.name,
        order: 0,
        columns: [
            (ItemStatus::Backlog, "Pendiente"),
            (ItemStatus::InProgress, "En curso"),
            (ItemStatus::Blocked, "Bloqueada"),
            (ItemStatus::Done, "Hecha"),
            (ItemStatus::Cancelled, "Cancelada"),
        ]
        .into_iter()
        .enumerate()
        .map(|(order, (status, title))| BoardColumn {
            id: format!("{SPACE_ID}:{order}"),
            title: title.into(),
            status,
            order: order as i32,
        })
        .collect(),
    };
    sqlx::query("INSERT INTO spaces (id, document) VALUES (?, ?) ON CONFLICT(id) DO NOTHING")
        .bind(SPACE_ID)
        .bind(serde_json::to_string(&space)?)
        .execute(&mut *connection)
        .await?;
    let actor = bridge_actor();
    let at = now();
    let project = Project {
        id: BRIDGE_PROJECT_ID.into(),
        name: "Orbit (equipo de agentes)".into(),
        description: None,
        space_id: SPACE_ID.into(),
        status: ProjectStatus::Active,
        progress: 0,
        next_due_date: None,
        created_by: actor.clone(),
        updated_by: actor.clone(),
        created_at: at.clone(),
        updated_at: at,
    };
    sqlx::query("INSERT INTO projects (id, document) VALUES (?, ?)")
        .bind(BRIDGE_PROJECT_ID)
        .bind(serde_json::to_string(&project)?)
        .execute(connection)
        .await?;
    events.push(Event::new(
        EventName::ProjectCreated,
        &actor,
        [("project", json!(project))],
    ));
    Ok(())
}

async fn sync_agents(
    connection: &mut SqliteConnection,
    mut actors: BTreeMap<String, Actor>,
    events: &mut Vec<Event>,
) -> Result<()> {
    let previous: Vec<(String, String, bool)> =
        sqlx::query_as("SELECT id, document, present FROM bridge_agents ORDER BY id")
            .fetch_all(&mut *connection)
            .await?;
    for (id, document, present) in previous {
        match actors.remove(&id) {
            Some(actor) if !present || serde_json::to_string(&actor)? != document => {
                save_agent(connection, &actor).await?;
                events.push(connected(&actor));
            }
            None if present => {
                let actor: Actor = serde_json::from_str(&document)?;
                sqlx::query("UPDATE bridge_agents SET present = 0 WHERE id = ?")
                    .bind(&id)
                    .execute(&mut *connection)
                    .await?;
                events.push(Event::new(
                    EventName::AgentDisconnected,
                    &actor,
                    [("agent_id", json!(id))],
                ));
            }
            _ => {}
        }
    }
    for actor in actors.into_values() {
        save_agent(connection, &actor).await?;
        events.push(connected(&actor));
    }
    Ok(())
}

fn connected(actor: &Actor) -> Event {
    Event::new(EventName::AgentConnected, actor, [("agent", json!(actor))])
}

async fn save_agent(connection: &mut SqliteConnection, actor: &Actor) -> Result<()> {
    sqlx::query(
        "INSERT INTO bridge_agents (id, document) VALUES (?, ?)
         ON CONFLICT(id) DO UPDATE SET document = excluded.document, present = 1",
    )
    .bind(&actor.id)
    .bind(serde_json::to_string(actor)?)
    .execute(connection)
    .await?;
    Ok(())
}

async fn sync_item(
    connection: &mut SqliteConnection,
    task: BridgeTask,
    events: &mut Vec<Event>,
) -> Result<()> {
    let id = item_id(&task.key);
    let fingerprint: Option<String> =
        sqlx::query_scalar("SELECT fingerprint FROM bridge_items WHERE item_id = ?")
            .bind(&id)
            .fetch_optional(&mut *connection)
            .await?;
    if fingerprint.as_deref() == Some(&task.fingerprint) {
        return Ok(());
    }
    let actor = task.assignee.clone().unwrap_or_else(bridge_actor);
    let title = format!("{} · {}", task.key, task.title);
    match items::find_item(connection, &id).await {
        Ok(mut item) => {
            let from = item.status;
            let mut changed = Vec::new();
            if item.title != title {
                item.title = title;
                changed.push("title");
            }
            if item.tags != task.tags {
                item.tags = task.tags;
                changed.push("tags");
            }
            if item.assignee != task.assignee {
                item.assignee = task.assignee;
                changed.push("assignee");
            }
            if from != task.status || !changed.is_empty() {
                item.status = task.status;
                stamp_item(&mut item, &actor);
                items::write_item(connection, &item).await?;
                if from != task.status {
                    events.push(Event::new(
                        EventName::ItemMoved,
                        &actor,
                        [
                            ("item", json!(item)),
                            ("from", json!(from)),
                            ("to", json!(item.status)),
                        ],
                    ));
                }
                if !changed.is_empty() {
                    events.push(items::updated_event(&item, &changed));
                }
            }
        }
        Err(StoreError::NotFound) => {
            let at = now();
            let item = Item {
                id: id.clone(),
                title,
                status: task.status,
                assignee: task.assignee,
                tags: task.tags,
                kind: ItemKind::Task,
                description: None,
                space_id: SPACE_ID.into(),
                project_id: Some(BRIDGE_PROJECT_ID.into()),
                starts_at: None,
                ends_at: None,
                due_date: None,
                calculation_id: None,
                estimated_minutes: None,
                priority: ItemPriority::Medium,
                depends_on: Vec::new(),
                recurrence: None,
                source: ItemSource::Bridge,
                created_by: actor.clone(),
                updated_by: actor.clone(),
                created_at: at.clone(),
                updated_at: at,
            };
            sqlx::query("INSERT INTO items (id, document) VALUES (?, ?)")
                .bind(&id)
                .bind(serde_json::to_string(&item)?)
                .execute(&mut *connection)
                .await?;
            events.push(Event::new(
                EventName::ItemCreated,
                &actor,
                [("item", json!(item))],
            ));
        }
        Err(error) => return Err(error),
    }
    sqlx::query(
        "INSERT INTO bridge_items (item_id, fingerprint) VALUES (?, ?)
         ON CONFLICT(item_id) DO UPDATE SET fingerprint = excluded.fingerprint",
    )
    .bind(id)
    .bind(task.fingerprint)
    .execute(connection)
    .await?;
    Ok(())
}

pub(super) fn item_id(key: &str) -> String {
    format!("item:bridge:{key}")
}

fn bridge_actor() -> Actor {
    Actor {
        kind: ActorKind::Bridge,
        id: "bridge:.team".into(),
        name: "Puente de Orbit".into(),
        simulated: false,
    }
}
