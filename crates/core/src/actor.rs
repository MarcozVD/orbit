//! Who did something (L2.2: every state change carries its actor).

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The kind of actor behind a change.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ActorKind {
    /// The person using Orbit.
    Person,
    /// The voice/text assistant.
    Assistant,
    /// A connected agent.
    Agent,
    /// An orchestrator driving several agents (herdrapp, Hermes, OpenClaw…).
    Orchestrator,
    /// A workflow.
    Workflow,
    /// A synced connection (calendar, inbox).
    Integration,
    /// A profile rule (for example the deadline engine).
    Rule,
    /// The file bridge reflecting an external team folder.
    Bridge,
    /// Orbit itself (migrations, seeds).
    System,
}

/// A signed change. `id` is stable across views so the UI can group by actor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Actor {
    pub kind: ActorKind,
    /// Stable identifier (`person`, `assistant`, `agent:<id>`, `bridge:.team`, …).
    pub id: String,
    /// Human label shown in the history.
    pub name: String,
    /// Simulated actors are labelled in the UI and never used in the video (H3, H4).
    pub simulated: bool,
}
