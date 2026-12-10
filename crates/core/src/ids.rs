//! Stable identifiers and small shared value objects.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Identifier of an [`crate::Item`].
pub type ItemId = String;
/// Identifier of a [`crate::Project`].
pub type ProjectId = String;
/// Identifier of a [`crate::Space`].
pub type SpaceId = String;
/// Identifier of a [`crate::Profile`].
pub type ProfileId = String;
/// Identifier of a [`crate::Calculation`].
pub type CalculationId = String;
/// Identifier of a connected agent / orchestrator.
pub type AgentId = String;
/// Identifier of a [`crate::Run`].
pub type RunId = String;
/// Identifier of a logged event.
pub type EventId = String;
/// Identifier of a [`crate::Question`].
pub type QuestionId = String;
/// Identifier of a proactive notice.
pub type NoticeId = String;

/// A column of a board space (kanban / list / table share the same columns).
///
/// `status` is the [`crate::ItemStatus`] value the column holds, so a space reorders and
/// renames columns without inventing new states.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct BoardColumn {
    pub id: String,
    pub title: String,
    pub status: crate::ItemStatus,
    pub order: i32,
}
