use chrono::{DateTime, FixedOffset, NaiveDate, TimeDelta, Utc};
use events::Event;
use orbit_core::{
    Actor, EventName, Item, ItemKind, ItemSource, ItemStatus, Notice, NoticeAnswer, NoticeKind,
    ProposedBlock,
};
use serde_json::json;
use sqlx::SqliteConnection;
use uuid::Uuid;

use crate::{deserialize_rows, enum_value, items, now, Result, Store, StoreError};

const DAILY_LIMIT: i64 = 6;

pub struct NoticeRecord {
    pub notice: Notice,
    pub manual: bool,
}

pub struct NoticeResponseDraft {
    pub answer: NoticeAnswer,
    pub block_id: Option<String>,
    pub alternatives: Vec<ProposedBlock>,
    pub reference_time: DateTime<FixedOffset>,
}

#[derive(serde::Serialize)]
pub struct NoticeResponse {
    pub notice: Notice,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub item: Option<Item>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suggested_blocks: Option<Vec<ProposedBlock>>,
}

impl Store {
    pub async fn notices(
        &self,
        kind: Option<NoticeKind>,
        answered: Option<bool>,
    ) -> Result<Vec<Notice>> {
        let rows = sqlx::query_scalar(
            "SELECT document FROM notices WHERE (?1 IS NULL OR kind = ?1)
             AND (?2 IS NULL OR answered = ?2) ORDER BY rowid DESC",
        )
        .bind(kind.map(enum_value).transpose()?)
        .bind(answered)
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn notice(&self, id: &str) -> Result<NoticeRecord> {
        find_notice(&mut *self.pool.acquire().await?, id).await
    }

    /// Claims the daily quota and records the in-app delivery with its event in one transaction.
    pub async fn publish_notice(
        &self,
        notice: &Notice,
        day: NaiveDate,
        key: &str,
        manual: bool,
        actor: &Actor,
    ) -> Result<bool> {
        let mut tx = self.begin_write().await?;
        let day = day.to_string();
        let limit = if notice.kind == NoticeKind::DailyDigest {
            DAILY_LIMIT
        } else {
            let digest_sent: bool = sqlx::query_scalar(
                "SELECT EXISTS(SELECT 1 FROM notices WHERE local_day = ? AND kind = 'daily_digest')",
            ).bind(&day).fetch_one(&mut *tx).await?;
            // Reserve room for the digest, which summarizes deadlines beyond the standalone cap.
            if digest_sent {
                DAILY_LIMIT
            } else {
                DAILY_LIMIT - 1
            }
        };
        let inserted = sqlx::query(
            "INSERT INTO notices (id, dedupe_key, local_day, kind, document, manual)
             SELECT ?2, ?3, ?1, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM notices WHERE local_day = ?1) < ?7
             ON CONFLICT(dedupe_key) DO NOTHING",
        )
        .bind(&day)
        .bind(&notice.id)
        .bind(key)
        .bind(enum_value(notice.kind)?)
        .bind(serde_json::to_string(notice)?)
        .bind(manual)
        .bind(limit)
        .execute(&mut *tx).await?;
        if inserted.rows_affected() == 0 {
            return Ok(false);
        }
        self.commit_events(
            tx,
            [Event::new(
                EventName::NoticeSent,
                actor,
                [("notice", json!(notice))],
            )],
        )
        .await?;
        Ok(true)
    }

    pub async fn scheduled_notice_sources(&self) -> Result<Vec<String>> {
        Ok(sqlx::query_scalar(
            "SELECT DISTINCT b.source_item_id FROM notice_blocks b
             JOIN items i ON i.id = b.item_id WHERE i.status <> 'cancelled'",
        )
        .fetch_all(&self.pool)
        .await?)
    }

    pub async fn respond_to_notice(
        &self,
        id: &str,
        draft: NoticeResponseDraft,
        actor: &Actor,
    ) -> Result<NoticeResponse> {
        let mut tx = self.begin_write().await?;
        let mut record = find_notice(&mut tx, id).await?;
        let answer = draft.answer;
        if record.notice.answer.is_some() {
            return Err(conflict("El aviso ya fue atendido"));
        }
        if let Some(block_id) = &draft.block_id {
            if record
                .notice
                .proposed_block
                .as_ref()
                .is_none_or(|block| &block.id != block_id)
            {
                return Err(StoreError::Invalid(
                    "La franja no corresponde a este aviso".into(),
                ));
            }
        }
        match answer {
            NoticeAnswer::No => {
                record.notice.answer = Some(answer);
                save_response(&mut tx, &record.notice, actor).await?;
                tx.commit().await?;
                Ok(NoticeResponse {
                    notice: record.notice,
                    item: None,
                    suggested_blocks: None,
                })
            }
            NoticeAnswer::Other => {
                if record.notice.kind != NoticeKind::DeadlineSoon {
                    return Err(conflict("Este aviso no propone un bloque de trabajo"));
                }
                record.notice.answer = Some(answer);
                save_response(&mut tx, &record.notice, actor).await?;
                tx.commit().await?;
                Ok(NoticeResponse {
                    notice: record.notice,
                    item: None,
                    suggested_blocks: Some(draft.alternatives),
                })
            }
            NoticeAnswer::Yes => {
                if draft.block_id.is_none() {
                    return Err(StoreError::Invalid(
                        "Indica el bloque que deseas reservar".into(),
                    ));
                }
                let block = record
                    .notice
                    .proposed_block
                    .as_ref()
                    .ok_or_else(|| conflict("No hay una franja para este aviso"))?;
                let due = record
                    .notice
                    .payload
                    .get("due_date")
                    .and_then(serde_json::Value::as_str)
                    .ok_or_else(|| conflict("El aviso no tiene un vencimiento"))?;
                let item = book_block(&mut tx, block, due, draft.reference_time, actor).await?;
                let source_item_id = block.item_id.clone();
                record.notice.answer = Some(answer);
                save_response(&mut tx, &record.notice, actor).await?;
                self.commit_events(
                    tx,
                    [
                        Event::new(EventName::ItemCreated, actor, [("item", json!(item))]),
                        Event::new(
                            EventName::BlockScheduled,
                            actor,
                            [
                                ("item", json!(item)),
                                ("source_item_id", json!(source_item_id)),
                            ],
                        ),
                    ],
                )
                .await?;
                Ok(NoticeResponse {
                    notice: record.notice,
                    item: Some(item),
                    suggested_blocks: None,
                })
            }
        }
    }
}

async fn find_notice(connection: &mut SqliteConnection, id: &str) -> Result<NoticeRecord> {
    let (document, manual): (String, bool) =
        sqlx::query_as("SELECT document, manual FROM notices WHERE id = ?")
            .bind(id)
            .fetch_optional(connection)
            .await?
            .ok_or(StoreError::NotFound)?;
    Ok(NoticeRecord {
        notice: serde_json::from_str(&document)?,
        manual,
    })
}

async fn save_response(
    connection: &mut SqliteConnection,
    notice: &Notice,
    actor: &Actor,
) -> Result<()> {
    sqlx::query("UPDATE notices SET document = ?, responded_by = ?, responded_at = ? WHERE id = ?")
        .bind(serde_json::to_string(notice)?)
        .bind(serde_json::to_string(actor)?)
        .bind(now())
        .bind(&notice.id)
        .execute(connection)
        .await?;
    Ok(())
}

async fn book_block(
    connection: &mut SqliteConnection,
    block: &ProposedBlock,
    due_at_notice: &str,
    reference_time: DateTime<FixedOffset>,
    actor: &Actor,
) -> Result<Item> {
    let start = DateTime::parse_from_rfc3339(&block.start)
        .map_err(|_| conflict("La franja ya no es válida"))?;
    let end = DateTime::parse_from_rfc3339(&block.end)
        .map_err(|_| conflict("La franja ya no es válida"))?;
    if start < reference_time || end - start != TimeDelta::hours(1) {
        return Err(conflict("La franja ya no está disponible"));
    }
    let source = items::find_item(connection, &block.item_id).await?;
    if source.due_date.as_deref() != Some(due_at_notice) {
        return Err(conflict("El vencimiento del aviso cambió"));
    }
    let due = source
        .due_date
        .as_deref()
        .and_then(|date| date.parse::<NaiveDate>().ok());
    if source.kind != ItemKind::Deadline
        || matches!(source.status, ItemStatus::Cancelled | ItemStatus::Done)
        || due.is_none_or(|date| end.with_timezone(reference_time.offset()).date_naive() > date)
    {
        return Err(conflict("El vencimiento ya no admite este bloque"));
    }
    let already_booked: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM notice_blocks b JOIN items i ON i.id = b.item_id
         WHERE b.source_item_id = ? AND i.status <> 'cancelled')",
    )
    .bind(&source.id)
    .fetch_one(&mut *connection)
    .await?;
    if already_booked {
        return Err(conflict("El vencimiento ya tiene un bloque reservado"));
    }

    let rows = sqlx::query_scalar(
        "SELECT document FROM items WHERE kind IN ('event', 'time_block') AND status <> 'cancelled'",
    ).fetch_all(&mut *connection).await?;
    let start_utc = start.with_timezone(&Utc);
    let end_utc = end.with_timezone(&Utc);
    if deserialize_rows::<Item>(rows)?
        .iter()
        .filter_map(busy_interval)
        .any(|(busy_start, busy_end)| start_utc < busy_end && end_utc > busy_start)
    {
        return Err(conflict("La franja se ocupó. Solicita otras opciones"));
    }

    let at = now();
    let item = Item {
        id: Uuid::new_v4().to_string(),
        kind: ItemKind::TimeBlock,
        title: format!("Preparar {}", source.title),
        description: Some(block.reason.clone()),
        status: ItemStatus::Todo,
        space_id: source.space_id,
        project_id: source.project_id,
        assignee: source.assignee,
        starts_at: Some(block.start.clone()),
        ends_at: Some(block.end.clone()),
        due_date: None,
        calculation_id: None,
        estimated_minutes: Some(60),
        priority: source.priority,
        tags: vec![],
        depends_on: vec![],
        recurrence: None,
        source: ItemSource::Assistant,
        created_by: actor.clone(),
        updated_by: actor.clone(),
        created_at: at.clone(),
        updated_at: at,
    };
    sqlx::query("INSERT INTO items (id, document) VALUES (?, ?)")
        .bind(&item.id)
        .bind(serde_json::to_string(&item)?)
        .execute(&mut *connection)
        .await?;
    sqlx::query("INSERT INTO notice_blocks (item_id, source_item_id) VALUES (?, ?)")
        .bind(&item.id)
        .bind(source.id)
        .execute(connection)
        .await?;
    Ok(item)
}

pub fn busy_interval(item: &Item) -> Option<(DateTime<Utc>, DateTime<Utc>)> {
    if item.status == ItemStatus::Cancelled
        || !matches!(item.kind, ItemKind::Event | ItemKind::TimeBlock)
    {
        return None;
    }
    let start = DateTime::parse_from_rfc3339(item.starts_at.as_deref()?).ok()?;
    let end = match &item.ends_at {
        Some(end) => DateTime::parse_from_rfc3339(end).ok()?,
        None => start.checked_add_signed(TimeDelta::minutes(i64::from(
            item.estimated_minutes.unwrap_or(60),
        )))?,
    };
    (start < end).then(|| (start.with_timezone(&Utc), end.with_timezone(&Utc)))
}

fn conflict(message: &str) -> StoreError {
    StoreError::NoticeConflict(message.into())
}
