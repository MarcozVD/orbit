//! Typed SQLite repositories with a transactional event log.
mod bridge;
mod items;
mod notices;
mod profiles;
mod projects;
mod questions;
mod runs;
mod settings;

pub use bridge::{BridgeSnapshot, BridgeTask, BRIDGE_PROJECT_ID};
pub use questions::QuestionDraft;
pub use runs::{BridgeLog, BridgeRun, RunFilter};

pub use items::ItemFilter;
pub use notices::{busy_interval, NoticeRecord, NoticeResponse, NoticeResponseDraft};
pub use projects::ProjectFilter;

use std::{path::Path, time::Duration};

use chrono::{DateTime, SecondsFormat, Utc};
use events::{Event, EventBus};
use orbit_core::{Actor, Calculation, DeadlineRequest, DeadlineResult, EventName, Item};
use serde::{de::DeserializeOwned, Serialize};
use serde_json::json;
use sqlx::{
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
    Sqlite, SqliteConnection, SqlitePool, Transaction,
};
use tokio::sync::{broadcast, Mutex};
use uuid::Uuid;

#[derive(Debug, thiserror::Error)]
pub enum StoreError {
    #[error("Recurso no encontrado")]
    NotFound,
    #[error("La pregunta ya fue respondida o caducó")]
    Conflict,
    #[error("{0}")]
    NoticeConflict(String),
    #[error("{0}")]
    Invalid(String),
    #[error(transparent)]
    Database(#[from] sqlx::Error),
    #[error(transparent)]
    Migration(#[from] sqlx::migrate::MigrateError),
    #[error(transparent)]
    Serialization(#[from] serde_json::Error),
    #[error(transparent)]
    Io(#[from] std::io::Error),
}

pub type Result<T> = std::result::Result<T, StoreError>;

#[derive(Clone)]
pub struct Store {
    pool: SqlitePool,
    bus: EventBus,
    publishing: std::sync::Arc<Mutex<()>>,
}

impl Store {
    pub async fn open(path: impl AsRef<Path>) -> Result<Self> {
        let path = path.as_ref();
        if let Some(parent) = path.parent().filter(|path| !path.as_os_str().is_empty()) {
            std::fs::create_dir_all(parent)?;
        }
        Self::connect(
            SqliteConnectOptions::new()
                .filename(path)
                .create_if_missing(true),
            4,
        )
        .await
    }

    pub async fn memory() -> Result<Self> {
        Self::connect("sqlite::memory:".parse()?, 1).await
    }

    async fn connect(options: SqliteConnectOptions, connections: u32) -> Result<Self> {
        let pool = SqlitePoolOptions::new()
            .max_connections(connections)
            .connect_with(
                options
                    .foreign_keys(true)
                    .busy_timeout(Duration::from_secs(5)),
            )
            .await?;
        sqlx::migrate!("./migrations").run(&pool).await?;
        let store = Self {
            pool,
            bus: EventBus::default(),
            publishing: Default::default(),
        };
        store.install_profiles().await?;
        Ok(store)
    }

    pub async fn ping(&self) -> Result<()> {
        sqlx::query("SELECT 1").execute(&self.pool).await?;
        Ok(())
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Event> {
        self.bus.subscribe()
    }

    pub async fn events(&self, since: Option<DateTime<Utc>>) -> Result<Vec<Event>> {
        let since = since.map(|at| at.to_rfc3339_opts(SecondsFormat::Nanos, true));
        let rows = sqlx::query_scalar(
            "SELECT document FROM events WHERE (?1 IS NULL OR at > ?1) ORDER BY sequence",
        )
        .bind(since)
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn record_event(&self, event: Event) -> Result<()> {
        let tx = self.begin_write().await?;
        self.commit_events(tx, [event]).await
    }

    pub async fn calculation(&self, id: &str) -> Result<Calculation> {
        find_calculation(&mut *self.pool.acquire().await?, id).await
    }

    pub async fn save_calculation(
        &self,
        item_id: &str,
        request: DeadlineRequest,
        result: DeadlineResult,
        actor: &Actor,
    ) -> Result<Calculation> {
        let mut tx = self.begin_write().await?;
        let mut item = items::find_item(&mut tx, item_id).await?;
        if let Some(id) = &item.calculation_id {
            let previous = find_calculation(&mut tx, id).await?;
            if previous.request == request && previous.result == result {
                return Ok(previous);
            }
        }
        let calculation = Calculation {
            id: Uuid::new_v4().to_string(),
            item_id: item_id.into(),
            request,
            result,
            computed_at: now(),
        };
        sqlx::query("INSERT INTO calculations (id, item_id, document) VALUES (?, ?, ?)")
            .bind(&calculation.id)
            .bind(item_id)
            .bind(serde_json::to_string(&calculation)?)
            .execute(&mut *tx)
            .await?;
        let mut changed = vec!["calculation_id"];
        let due_date = calculation.result.due_date.to_string();
        if item.due_date.as_deref() != Some(&due_date) {
            changed.push("due_date");
        }
        item.due_date = Some(due_date);
        item.calculation_id = Some(calculation.id.clone());
        stamp_item(&mut item, actor);
        items::write_item(&mut tx, &item).await?;
        self.commit_events(
            tx,
            [
                Event::new(
                    EventName::DeadlineComputed,
                    actor,
                    [("calculation", json!(calculation))],
                ),
                items::updated_event(&item, &changed),
            ],
        )
        .await?;
        Ok(calculation)
    }

    async fn begin_write(&self) -> Result<Transaction<'static, Sqlite>> {
        Ok(self.pool.begin_with("BEGIN IMMEDIATE").await?)
    }

    async fn commit_events(
        &self,
        mut tx: Transaction<'_, Sqlite>,
        events: impl IntoIterator<Item = Event> + Send,
    ) -> Result<()> {
        let events: Vec<_> = events.into_iter().collect();
        for event in &events {
            sqlx::query("INSERT INTO events (id, at, document) VALUES (?, ?, ?)")
                .bind(&event.id)
                .bind(&event.at)
                .bind(serde_json::to_string(event)?)
                .execute(&mut *tx)
                .await?;
        }
        // Keep live updates in the same order as the durable log.
        let _publishing = self.publishing.lock().await;
        tx.commit().await?;
        for event in events {
            self.bus.publish(event);
        }
        Ok(())
    }
}

pub fn now() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Nanos, true)
}

fn stamp_item(item: &mut Item, actor: &Actor) {
    item.updated_by = actor.clone();
    item.updated_at = now();
}

fn deserialize_rows<T: DeserializeOwned>(rows: Vec<String>) -> Result<Vec<T>> {
    rows.iter()
        .map(|row| Ok(serde_json::from_str(row)?))
        .collect()
}

fn enum_value(value: impl Serialize) -> Result<String> {
    serde_json::from_value(serde_json::to_value(value)?).map_err(Into::into)
}

async fn find_calculation(connection: &mut SqliteConnection, id: &str) -> Result<Calculation> {
    let document =
        sqlx::query_scalar::<_, String>("SELECT document FROM calculations WHERE id = ?")
            .bind(id)
            .fetch_optional(connection)
            .await?
            .ok_or(StoreError::NotFound)?;
    Ok(serde_json::from_str(&document)?)
}
