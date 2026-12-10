//! The event catalog: the **contract keys** every state change travels on (§2).
//!
//! Rule L2.3 puts shared types in one place, and D25 put these names in English like the rest of
//! the code (L3.1). They live here, in the single origin, so nobody can invent a name that only
//! exists in their own crate: the bus in `crates/events` (T2) serialises this enum, the TypeScript
//! side gets the same union through `packages/shared/types/EventName.ts`, and the file bridge maps
//! webhook payloads onto it.
//!
//! Names are dotted and stable: changing one is a breaking contract change, not a rename
//! (`CONTRATOS.md` → Historial). The bus type itself (`Event { id, name, actor, payload, at }`)
//! belongs to `crates/events`, which is builder-nucleo's area.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Every event name in `.team/CONTRATOS.md` §2, in the order the table lists them.
///
/// The wire form is the dotted string (`"item.created"`), which is why each variant carries an
/// explicit `rename` instead of a `rename_all`. Use [`EventName::as_str`] when a `&str` is needed
/// without pulling in serde.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum EventName {
    /// A new item of any kind.
    #[serde(rename = "item.created")]
    ItemCreated,
    /// An item changed; `payload.changed` lists the fields.
    #[serde(rename = "item.updated")]
    ItemUpdated,
    /// An item moved between board columns.
    #[serde(rename = "item.moved")]
    ItemMoved,
    /// An item was removed.
    #[serde(rename = "item.deleted")]
    ItemDeleted,
    /// A new project.
    #[serde(rename = "project.created")]
    ProjectCreated,
    /// A project changed.
    #[serde(rename = "project.updated")]
    ProjectUpdated,
    /// A profile was applied during onboarding.
    #[serde(rename = "profile.applied")]
    ProfileApplied,
    /// The deadline engine produced a result (L8.2: it is always explained).
    #[serde(rename = "deadline.computed")]
    DeadlineComputed,
    /// The deadline engine could not compute a result (L8.1).
    #[serde(rename = "deadline.failed")]
    DeadlineFailed,
    /// An agent reported itself available.
    #[serde(rename = "agent.connected")]
    AgentConnected,
    /// An agent stopped reporting.
    #[serde(rename = "agent.disconnected")]
    AgentDisconnected,
    /// A run started.
    #[serde(rename = "run.started")]
    RunStarted,
    /// A run reported progress or a log line.
    #[serde(rename = "run.progress")]
    RunProgress,
    /// A run is waiting for a person's decision (§9).
    #[serde(rename = "run.approval_requested")]
    RunApprovalRequested,
    /// The decision arrived; the token was consumed (L4.6).
    #[serde(rename = "run.approval_resolved")]
    RunApprovalResolved,
    /// A run finished, successfully or not.
    #[serde(rename = "run.finished")]
    RunFinished,
    /// An agent asked the person something (§12).
    #[serde(rename = "question.received")]
    QuestionReceived,
    /// The person answered (§12).
    #[serde(rename = "question.answered")]
    QuestionAnswered,
    /// The question expired unanswered (§12).
    #[serde(rename = "question.expired")]
    QuestionExpired,
    /// A calendar connection synced (§10).
    #[serde(rename = "connection.synced")]
    ConnectionSynced,
    /// Orbit sent a proactive notice (§11).
    #[serde(rename = "notice.sent")]
    NoticeSent,
    /// A time block was placed on the board and, when possible, in the calendar.
    #[serde(rename = "block.scheduled")]
    BlockScheduled,
}

impl EventName {
    /// The 22 names of §2, in table order. Handy for tests and for `buscar_api` (§14).
    pub const ALL: [EventName; 22] = [
        EventName::ItemCreated,
        EventName::ItemUpdated,
        EventName::ItemMoved,
        EventName::ItemDeleted,
        EventName::ProjectCreated,
        EventName::ProjectUpdated,
        EventName::ProfileApplied,
        EventName::DeadlineComputed,
        EventName::DeadlineFailed,
        EventName::AgentConnected,
        EventName::AgentDisconnected,
        EventName::RunStarted,
        EventName::RunProgress,
        EventName::RunApprovalRequested,
        EventName::RunApprovalResolved,
        EventName::RunFinished,
        EventName::QuestionReceived,
        EventName::QuestionAnswered,
        EventName::QuestionExpired,
        EventName::ConnectionSynced,
        EventName::NoticeSent,
        EventName::BlockScheduled,
    ];

    /// The dotted wire name, without going through serde.
    pub fn as_str(&self) -> &'static str {
        match self {
            EventName::ItemCreated => "item.created",
            EventName::ItemUpdated => "item.updated",
            EventName::ItemMoved => "item.moved",
            EventName::ItemDeleted => "item.deleted",
            EventName::ProjectCreated => "project.created",
            EventName::ProjectUpdated => "project.updated",
            EventName::ProfileApplied => "profile.applied",
            EventName::DeadlineComputed => "deadline.computed",
            EventName::DeadlineFailed => "deadline.failed",
            EventName::AgentConnected => "agent.connected",
            EventName::AgentDisconnected => "agent.disconnected",
            EventName::RunStarted => "run.started",
            EventName::RunProgress => "run.progress",
            EventName::RunApprovalRequested => "run.approval_requested",
            EventName::RunApprovalResolved => "run.approval_resolved",
            EventName::RunFinished => "run.finished",
            EventName::QuestionReceived => "question.received",
            EventName::QuestionAnswered => "question.answered",
            EventName::QuestionExpired => "question.expired",
            EventName::ConnectionSynced => "connection.synced",
            EventName::NoticeSent => "notice.sent",
            EventName::BlockScheduled => "block.scheduled",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_name_is_unique_and_dotted() {
        let names: Vec<&str> = EventName::ALL.iter().map(EventName::as_str).collect();

        assert_eq!(names.len(), 22, "§2 lists 22 events");

        let mut sorted = names.clone();
        sorted.sort_unstable();
        sorted.dedup();
        assert_eq!(sorted.len(), names.len(), "two events share a name");

        for name in names {
            assert!(name.contains('.'), "{name} is not a dotted name");
            assert!(
                name.chars().all(|c| c.is_ascii_lowercase() || c == '.' || c == '_'),
                "{name} must be lowercase ascii, dots and underscores only"
            );
        }
    }

    #[test]
    fn serde_uses_the_dotted_form() {
        let json = serde_json::to_string(&EventName::ItemCreated).expect("EventName serialises");
        assert_eq!(json, "\"item.created\"");
    }
}
