//! The item: "todo es un ítem" (`docs/IDEA.md` §6, §9, §10).

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Actor, CalculationId, ItemId, ProjectId, SpaceId};

/// What the item is. One entity, many views.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ItemKind {
    Task,
    Event,
    Deadline,
    Note,
    Milestone,
    Reminder,
    TimeBlock,
}

/// Where the item sits in the flow. Spaces map these onto their own columns.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ItemStatus {
    Backlog,
    Todo,
    InProgress,
    Blocked,
    Done,
    Cancelled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ItemPriority {
    Low,
    Medium,
    High,
    Urgent,
}

/// How the item got here. Needed for the history ("lo movió el tester del equipo").
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ItemSource {
    Manual,
    Assistant,
    Rule,
    Agent,
    Connection,
    Bridge,
}

/// The basic unit of Orbit.
///
/// Dates and timestamps are RFC 3339 strings; `due_date` is a plain `YYYY-MM-DD` date when the
/// item came from a deadline rule. `calculation_id` points at the [`crate::Calculation`] that
/// explains how `due_date` was obtained (L8.2).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Item {
    pub id: ItemId,
    pub kind: ItemKind,
    pub title: String,
    pub description: Option<String>,
    pub status: ItemStatus,
    pub space_id: SpaceId,
    pub project_id: Option<ProjectId>,
    /// Who is responsible, not who created it.
    pub assignee: Option<Actor>,
    /// RFC 3339. Start of the item (event start, time block start).
    pub starts_at: Option<String>,
    /// RFC 3339. End of the item.
    pub ends_at: Option<String>,
    /// `YYYY-MM-DD`. What actually matters for deadlines.
    pub due_date: Option<String>,
    pub calculation_id: Option<CalculationId>,
    pub estimated_minutes: Option<u32>,
    pub priority: ItemPriority,
    pub tags: Vec<String>,
    /// Ids of items that must finish first.
    pub depends_on: Vec<ItemId>,
    /// RFC 5545 RRULE when the item repeats.
    pub recurrence: Option<String>,
    pub source: ItemSource,
    pub created_by: Actor,
    pub updated_by: Actor,
    pub created_at: String,
    pub updated_at: String,
}

/// Body of `POST /api/items` (§3): the fields a client may set. The server owns `id`,
/// `created_by/at` and `updated_by/at`, and `deny_unknown_fields` rejects them loudly instead of
/// letting a client believe it set them.
///
/// `status` defaults to `todo`, `priority` to `medium`, `source` to `manual`, and `tags` /
/// `depends_on` to `[]`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CreateItem {
    pub kind: ItemKind,
    pub title: String,
    pub space_id: SpaceId,
    pub description: Option<String>,
    pub status: Option<ItemStatus>,
    pub project_id: Option<ProjectId>,
    pub assignee: Option<Actor>,
    /// RFC 3339.
    pub starts_at: Option<String>,
    /// RFC 3339.
    pub ends_at: Option<String>,
    /// `YYYY-MM-DD`.
    pub due_date: Option<String>,
    pub calculation_id: Option<CalculationId>,
    pub estimated_minutes: Option<u32>,
    pub priority: Option<ItemPriority>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub depends_on: Vec<ItemId>,
    pub recurrence: Option<String>,
    pub source: Option<ItemSource>,
}

/// Body of `PATCH /api/items/:id` (§3): every field is optional and only what arrives changes.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct UpdateItem {
    pub kind: Option<ItemKind>,
    pub title: Option<String>,
    pub description: Option<String>,
    pub status: Option<ItemStatus>,
    pub space_id: Option<SpaceId>,
    pub project_id: Option<ProjectId>,
    pub assignee: Option<Actor>,
    pub starts_at: Option<String>,
    pub ends_at: Option<String>,
    pub due_date: Option<String>,
    pub priority: Option<ItemPriority>,
    pub tags: Option<Vec<String>>,
    pub depends_on: Option<Vec<ItemId>>,
    pub recurrence: Option<String>,
    pub source: Option<ItemSource>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn create_item_rejects_server_owned_fields() {
        // The server owns id and the timestamps; deny_unknown_fields makes that explicit.
        let json = r#"{"kind":"task","title":"x","space_id":"s1","id":"nope"}"#;
        assert!(serde_json::from_str::<CreateItem>(json).is_err());
    }

    #[test]
    fn create_item_only_needs_kind_title_and_space() {
        let json = r#"{"kind":"task","title":"x","space_id":"s1"}"#;
        let input: CreateItem = serde_json::from_str(json).expect("minimal body parses");
        assert!(input.status.is_none(), "status is left to the server default");
        assert!(input.tags.is_empty(), "tags default to empty");
    }

    #[test]
    fn update_item_takes_a_single_field() {
        let patch: UpdateItem = serde_json::from_str(r#"{"title":"nuevo"}"#).expect("patch parses");
        assert_eq!(patch.title.as_deref(), Some("nuevo"));
        assert!(patch.status.is_none());
    }
}
