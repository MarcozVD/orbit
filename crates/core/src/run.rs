//! Runs reported by connected agents (`docs/IDEA.md` §13).

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{AgentId, ItemId, ProjectId, RunId};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RunStatus {
    Queued,
    Running,
    WaitingApproval,
    WaitingAnswer,
    Done,
    Failed,
    Cancelled,
}

/// One execution reported by an agent or orchestrator.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Run {
    pub id: RunId,
    pub project_id: ProjectId,
    /// The card the agent is working on, when it reports one.
    pub item_id: Option<ItemId>,
    pub agent_id: AgentId,
    pub agent_name: String,
    pub status: RunStatus,
    /// 0-100.
    pub progress: u8,
    /// Append-only; the UI shows the tail.
    pub logs: Vec<String>,
    pub started_at: String,
    pub finished_at: Option<String>,
}
