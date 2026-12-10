use events::Event;
use orbit_core::{Actor, EventName, Run, RunStatus};
use serde::Deserialize;
use serde_json::json;
use sqlx::SqliteConnection;

use crate::{bridge::item_id, deserialize_rows, enum_value, now, Result, Store, BRIDGE_PROJECT_ID};

pub struct BridgeRun {
    pub id: String,
    pub task: Option<String>,
    pub actor: Actor,
    pub status: RunStatus,
}

pub struct BridgeLog {
    pub id: String,
    pub run: BridgeRun,
    pub text: String,
}

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct RunFilter {
    pub project_id: Option<String>,
    pub status: Option<RunStatus>,
}

impl Store {
    pub async fn runs(&self, filter: RunFilter) -> Result<Vec<Run>> {
        let rows = sqlx::query_scalar(
            "SELECT document FROM runs WHERE (?1 IS NULL OR project_id = ?1)
             AND (?2 IS NULL OR status = ?2) ORDER BY rowid DESC",
        )
        .bind(filter.project_id)
        .bind(filter.status.map(enum_value).transpose()?)
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }
}

pub(super) async fn sync_run(
    connection: &mut SqliteConnection,
    entry: BridgeRun,
    events: &mut Vec<Event>,
) -> Result<()> {
    let linked_item = linked_item(connection, entry.task.as_deref()).await?;
    let previous = find_run(connection, &entry.id).await?;
    if previous.as_ref().is_some_and(|run| {
        run.status == entry.status
            && run.item_id == linked_item
            && run.agent_name == entry.actor.name
    }) {
        return Ok(());
    }
    let is_new = previous.is_none();
    let mut run = previous.unwrap_or_else(|| new_run(&entry));
    let status_changed = run.status != entry.status;
    run.status = entry.status;
    run.agent_name.clone_from(&entry.actor.name);
    run.item_id = linked_item;
    if run.status == RunStatus::Done {
        run.progress = 100;
    }
    if !finished(run.status) {
        run.finished_at = None;
    }
    if finished(run.status) && run.finished_at.is_none() {
        run.finished_at = Some(now());
    }
    if is_new {
        let mut started = run.clone();
        if finished(started.status) {
            started.status = RunStatus::Running;
            started.finished_at = None;
            started.progress = 0;
        }
        events.push(Event::new(
            EventName::RunStarted,
            &entry.actor,
            [("run", json!(started))],
        ));
    }
    if finished(run.status) && (is_new || status_changed) {
        events.push(Event::new(
            EventName::RunFinished,
            &entry.actor,
            [("run_id", json!(run.id)), ("status", json!(run.status))],
        ));
    } else if !is_new {
        events.push(progress_event(&entry.actor, &run, None));
    }
    save_run(connection, &run).await
}

pub(super) async fn sync_log(
    connection: &mut SqliteConnection,
    log: BridgeLog,
    events: &mut Vec<Event>,
) -> Result<()> {
    let inserted =
        sqlx::query("INSERT INTO bridge_log_entries (id) VALUES (?) ON CONFLICT(id) DO NOTHING")
            .bind(log.id)
            .execute(&mut *connection)
            .await?;
    if inserted.rows_affected() == 0 {
        return Ok(());
    }
    let mut run = match find_run(connection, &log.run.id).await? {
        Some(run) => run,
        None => {
            let mut run = new_run(&log.run);
            run.item_id = linked_item(connection, log.run.task.as_deref()).await?;
            events.push(Event::new(
                EventName::RunStarted,
                &log.run.actor,
                [("run", json!(run))],
            ));
            run
        }
    };
    run.logs.push(log.text.clone());
    events.push(progress_event(&log.run.actor, &run, Some(&log.text)));
    if run.finished_at.is_none() && finished(log.run.status) {
        run.status = log.run.status;
        if run.status == RunStatus::Done {
            run.progress = 100;
        }
        run.finished_at = Some(now());
        events.push(Event::new(
            EventName::RunFinished,
            &log.run.actor,
            [("run_id", json!(run.id)), ("status", json!(run.status))],
        ));
    }
    save_run(connection, &run).await
}

fn progress_event(actor: &Actor, run: &Run, log: Option<&str>) -> Event {
    Event::new(
        EventName::RunProgress,
        actor,
        [
            ("run_id", json!(run.id)),
            ("progress", json!(run.progress)),
            ("log", json!(log)),
        ],
    )
}

fn new_run(entry: &BridgeRun) -> Run {
    Run {
        id: entry.id.clone(),
        project_id: BRIDGE_PROJECT_ID.into(),
        item_id: None,
        agent_id: entry.actor.id.clone(),
        agent_name: entry.actor.name.clone(),
        status: RunStatus::Running,
        progress: 0,
        logs: Vec::new(),
        started_at: now(),
        finished_at: None,
    }
}

fn finished(status: RunStatus) -> bool {
    matches!(
        status,
        RunStatus::Done | RunStatus::Failed | RunStatus::Cancelled
    )
}

async fn find_run(connection: &mut SqliteConnection, id: &str) -> Result<Option<Run>> {
    let document: Option<String> = sqlx::query_scalar("SELECT document FROM runs WHERE id = ?")
        .bind(id)
        .fetch_optional(connection)
        .await?;
    document
        .map(|document| serde_json::from_str(&document))
        .transpose()
        .map_err(Into::into)
}

async fn save_run(connection: &mut SqliteConnection, run: &Run) -> Result<()> {
    sqlx::query(
        "INSERT INTO runs (id, project_id, status, document) VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET status = excluded.status, document = excluded.document",
    )
    .bind(&run.id)
    .bind(&run.project_id)
    .bind(enum_value(run.status)?)
    .bind(serde_json::to_string(run)?)
    .execute(connection)
    .await?;
    Ok(())
}

async fn linked_item(
    connection: &mut SqliteConnection,
    task: Option<&str>,
) -> Result<Option<String>> {
    let Some(task) = task else {
        return Ok(None);
    };
    Ok(sqlx::query_scalar("SELECT id FROM items WHERE id = ?")
        .bind(item_id(task))
        .fetch_optional(connection)
        .await?)
}
