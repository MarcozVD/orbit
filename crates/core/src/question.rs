//! Questions an agent raises for the person (`docs/IDEA.md` §13.3, `CONTRATOS.md` §12).
//!
//! A question is how an agent that needs a decision reaches the person instead of dying in a
//! terminal. It has two entry routes (the file bridge and `POST /api/questions`) and one place to
//! answer in the app, and it expires if nobody answers.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Actor, ProjectId, QuestionId};

/// Where the question entered Orbit. Names are the wire values (`bridge` · `api` · `mcp`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum QuestionSource {
    /// Detected in the watched agent folder by the file bridge (§6, §12).
    Bridge,
    /// `POST /api/questions`, the CLI or Code Mode.
    Api,
    /// The MCP tool `preguntar_usuario` (§4).
    Mcp,
}

/// Lifecycle: `pending` → `answered` | `expired` (§12).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum QuestionState {
    /// Waiting for the person.
    Pending,
    /// The person answered.
    Answered,
    /// Nobody answered before the deadline; `question.expired` was emitted.
    Expired,
}

/// A decision an agent needs from the person (§12).
///
/// `id`, `state`, `asked_at` and `source` are assigned by the server, never by the caller: the
/// question always enters as `pending` with the `source` of the route that received it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Question {
    pub id: QuestionId,
    /// Who asked. An agent-side actor (see §12); a person answers, they do not ask.
    pub from: Actor,
    /// The question itself, one line.
    pub text: String,
    /// Offered answers; empty means free text.
    pub options: Vec<String>,
    /// Related project, when the question belongs to one.
    pub project_id: Option<ProjectId>,
    pub state: QuestionState,
    /// RFC 3339.
    pub asked_at: String,
    pub source: QuestionSource,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wire_names_are_snake_case() {
        assert_eq!(
            serde_json::to_string(&QuestionState::Pending).expect("QuestionState serialises"),
            "\"pending\""
        );
        assert_eq!(
            serde_json::to_string(&QuestionSource::Bridge).expect("QuestionSource serialises"),
            "\"bridge\""
        );
    }
}
