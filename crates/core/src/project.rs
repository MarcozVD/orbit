//! Projects: anything with a goal and progress (`docs/IDEA.md` §9).

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Actor, ProjectId, SpaceId};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ProjectStatus {
    Active,
    Paused,
    Done,
    Archived,
}

/// A judicial process, a thesis, a client, a construction job or a software project.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Project {
    pub id: ProjectId,
    pub name: String,
    pub description: Option<String>,
    pub space_id: SpaceId,
    pub status: ProjectStatus,
    /// 0-100, derived from the items in "done" columns.
    pub progress: u8,
    /// `YYYY-MM-DD`. Next key date.
    pub next_due_date: Option<String>,
    pub created_by: Actor,
    pub updated_by: Actor,
    pub created_at: String,
    pub updated_at: String,
}
