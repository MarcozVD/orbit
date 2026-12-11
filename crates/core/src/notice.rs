//! Proactive notices and proposed blocks shared by the local API and the UI.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{ItemId, NoticeId};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum NoticeKind {
    DailyDigest,
    DeadlineSoon,
    CalendarClash,
    BlockLost,
    PendingQuestion,
    PendingApproval,
    Reminder,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum NoticeAnswer {
    Yes,
    No,
    Other,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
/// A suggested work block with RFC 3339 start and end timestamps.
pub struct ProposedBlock {
    pub id: String,
    pub item_id: ItemId,
    pub start: String,
    pub end: String,
    pub reason: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
/// A delivered notice with a RFC 3339 timestamp and the contract payload for its kind.
pub struct Notice {
    pub id: NoticeId,
    pub kind: NoticeKind,
    pub sent_at: String,
    pub message: String,
    #[ts(type = "Record<string, unknown>")]
    pub payload: serde_json::Map<String, serde_json::Value>,
    pub proposed_block: Option<ProposedBlock>,
    pub answer: Option<NoticeAnswer>,
}
