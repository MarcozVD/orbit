use chrono::{DateTime, NaiveDate};
use events::Event;
use orbit_core::{Actor, Calculation, EventName, Item, ItemKind, ItemStatus};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use sqlx::SqliteConnection;

use crate::{deserialize_rows, enum_value, stamp_item, Result, Store, StoreError};

#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ItemFilter {
    pub space_id: Option<String>,
    pub project_id: Option<String>,
    pub status: Option<ItemStatus>,
    pub kind: Option<ItemKind>,
    pub due_before: Option<NaiveDate>,
}

const EDITABLE_FIELDS: &[&str] = &[
    "kind",
    "title",
    "description",
    "status",
    "space_id",
    "project_id",
    "assignee",
    "starts_at",
    "ends_at",
    "due_date",
    "calculation_id",
    "estimated_minutes",
    "priority",
    "tags",
    "depends_on",
    "recurrence",
    "source",
];

impl Store {
    pub async fn items(&self, filter: ItemFilter) -> Result<Vec<Item>> {
        let rows = sqlx::query_scalar(
            "SELECT document FROM items
             WHERE (?1 IS NULL OR space_id = ?1) AND (?2 IS NULL OR project_id = ?2)
             AND (?3 IS NULL OR status = ?3) AND (?4 IS NULL OR kind = ?4)
             AND (?5 IS NULL OR due_date < ?5)
             ORDER BY (position IS NULL), position, rowid",
        )
        .bind(filter.space_id)
        .bind(filter.project_id)
        .bind(filter.status.map(enum_value).transpose()?)
        .bind(filter.kind.map(enum_value).transpose()?)
        .bind(filter.due_before.map(|date| date.to_string()))
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn item(&self, id: &str) -> Result<Item> {
        find_item(&mut *self.pool.acquire().await?, id).await
    }

    pub async fn item_with_calculation(&self, id: &str) -> Result<(Item, Option<Calculation>)> {
        let mut tx = self.pool.begin().await?;
        let item = find_item(&mut tx, id).await?;
        let calculation = match &item.calculation_id {
            None => None,
            Some(id) => Some(crate::find_calculation(&mut tx, id).await?),
        };
        tx.commit().await?;
        Ok((item, calculation))
    }

    /// A repeat with the same ID preserves the first record and event.
    pub async fn insert_item(&self, item: &Item) -> Result<bool> {
        let mut tx = self.begin_write().await?;
        let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM items WHERE id = ?)")
            .bind(&item.id)
            .fetch_one(&mut *tx)
            .await?;
        if exists {
            return Ok(false);
        }
        validate_item(&mut tx, item).await?;
        sqlx::query("INSERT INTO items (id, document) VALUES (?, ?)")
            .bind(&item.id)
            .bind(serde_json::to_string(item)?)
            .execute(&mut *tx)
            .await?;
        self.commit_events(
            tx,
            [Event::new(
                EventName::ItemCreated,
                &item.created_by,
                [("item", json!(item))],
            )],
        )
        .await?;
        Ok(true)
    }

    pub async fn update_item(
        &self,
        id: &str,
        patch: Map<String, Value>,
        actor: &Actor,
    ) -> Result<Item> {
        let mut tx = self.begin_write().await?;
        let current = find_item(&mut tx, id).await?;
        let mut document = serde_json::to_value(&current)?;
        let mut changed = Vec::new();
        for (key, value) in &patch {
            if !EDITABLE_FIELDS.contains(&key.as_str()) {
                return Err(StoreError::Invalid(format!("Campo no editable: {key}")));
            }
            if document.get(key) != Some(value) {
                document[key] = value.clone();
                changed.push(key.as_str());
            }
        }
        if changed.is_empty() {
            return Ok(current);
        }
        let mut item: Item = serde_json::from_value(document)
            .map_err(|error| StoreError::Invalid(error.to_string()))?;
        validate_item(&mut tx, &item).await?;
        stamp_item(&mut item, actor);
        write_item(&mut tx, &item).await?;
        self.commit_events(tx, [updated_event(&item, &changed)])
            .await?;
        Ok(item)
    }

    pub async fn move_item(
        &self,
        id: &str,
        status: ItemStatus,
        order: Option<f64>,
        actor: &Actor,
    ) -> Result<Item> {
        if order.is_some_and(|order| !order.is_finite()) {
            return Err(StoreError::Invalid(
                "El orden debe ser un número finito".into(),
            ));
        }
        let mut tx = self.begin_write().await?;
        let mut item = find_item(&mut tx, id).await?;
        let from = item.status;
        if from == status && order.is_none() {
            return Ok(item);
        }
        item.status = status;
        stamp_item(&mut item, actor);
        sqlx::query("UPDATE items SET position = ?, document = ? WHERE id = ?")
            .bind(order)
            .bind(serde_json::to_string(&item)?)
            .bind(id)
            .execute(&mut *tx)
            .await?;
        self.commit_events(
            tx,
            [Event::new(
                EventName::ItemMoved,
                actor,
                [
                    ("item", json!(item)),
                    ("from", json!(from)),
                    ("to", json!(status)),
                ],
            )],
        )
        .await?;
        Ok(item)
    }

    pub async fn delete_item(&self, id: &str, actor: &Actor) -> Result<()> {
        let mut tx = self.begin_write().await?;
        let deleted = sqlx::query("DELETE FROM items WHERE id = ?")
            .bind(id)
            .execute(&mut *tx)
            .await?;
        if deleted.rows_affected() == 0 {
            return Err(StoreError::NotFound);
        }
        self.commit_events(
            tx,
            [Event::new(
                EventName::ItemDeleted,
                actor,
                [("item_id", json!(id))],
            )],
        )
        .await
    }
}

pub(super) async fn find_item(connection: &mut SqliteConnection, id: &str) -> Result<Item> {
    let row = sqlx::query_scalar::<_, String>("SELECT document FROM items WHERE id = ?")
        .bind(id)
        .fetch_optional(connection)
        .await?
        .ok_or(StoreError::NotFound)?;
    Ok(serde_json::from_str(&row)?)
}

pub(super) async fn write_item(connection: &mut SqliteConnection, item: &Item) -> Result<()> {
    sqlx::query("UPDATE items SET document = ? WHERE id = ?")
        .bind(serde_json::to_string(item)?)
        .bind(&item.id)
        .execute(connection)
        .await?;
    Ok(())
}

pub(super) fn updated_event(item: &Item, changed: &[&str]) -> Event {
    Event::new(
        EventName::ItemUpdated,
        &item.updated_by,
        [("item", json!(item)), ("changed", json!(changed))],
    )
}

async fn validate_item(connection: &mut SqliteConnection, item: &Item) -> Result<()> {
    if item.title.trim().is_empty() {
        return Err(StoreError::Invalid("El título es obligatorio".into()));
    }
    let start = parse_time(item.starts_at.as_deref())?;
    let end = parse_time(item.ends_at.as_deref())?;
    if matches!((start, end), (Some(start), Some(end)) if end < start) {
        return Err(StoreError::Invalid(
            "El fin debe ser posterior al inicio".into(),
        ));
    }
    if item.due_date.as_ref().is_some_and(|date| {
        date.parse::<NaiveDate>()
            .map_or(true, |parsed| parsed.to_string() != *date)
    }) {
        return Err(StoreError::Invalid(
            "La fecha de vencimiento debe usar YYYY-MM-DD".into(),
        ));
    }
    if item
        .depends_on
        .iter()
        .any(|id| id.trim().is_empty() || id == &item.id)
    {
        return Err(StoreError::Invalid("Dependencia de ítem inválida".into()));
    }
    let (space, project): (bool, bool) = sqlx::query_as(
        "SELECT EXISTS(SELECT 1 FROM spaces WHERE id = ?1),
                (?2 IS NULL OR EXISTS(SELECT 1 FROM projects WHERE id = ?2))",
    )
    .bind(&item.space_id)
    .bind(&item.project_id)
    .fetch_one(&mut *connection)
    .await?;
    if !space || !project {
        return Err(StoreError::Invalid(
            "El espacio o proyecto no existe".into(),
        ));
    }
    if let Some(id) = &item.calculation_id {
        let valid: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM calculations WHERE id = ? AND item_id = ?
                AND json_extract(document, '$.result.due_date') IS ?)",
        )
        .bind(id)
        .bind(&item.id)
        .bind(&item.due_date)
        .fetch_one(connection)
        .await?;
        if !valid {
            return Err(StoreError::Invalid(
                "El cálculo no corresponde al ítem o a su fecha".into(),
            ));
        }
    }
    Ok(())
}

fn parse_time(value: Option<&str>) -> Result<Option<DateTime<chrono::FixedOffset>>> {
    value
        .map(DateTime::parse_from_rfc3339)
        .transpose()
        .map_err(|_| StoreError::Invalid("La fecha y hora deben usar RFC 3339".into()))
}
