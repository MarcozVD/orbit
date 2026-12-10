//! Profiles: a package of vocabulary, spaces, rules and pre-actions (`docs/IDEA.md` §7).

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{BoardColumn, ProfileId, SpaceId};

/// The profiles the product knows about. `Student` and `Lawyer` are the two built for the
/// hackathon (`D6`); the rest are listed so the onboarding can offer them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum ProfileKind {
    Lawyer,
    Student,
    Accountant,
    Developer,
    Personal,
    Custom,
}

/// A space is a category or niche inside a profile: Procesos, Clientes, Materias, Casa…
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Space {
    pub id: SpaceId,
    pub profile_id: ProfileId,
    pub name: String,
    pub order: i32,
    pub columns: Vec<BoardColumn>,
}

/// What the profile calls things, so the UI never has to hardcode vocabulary (L3.1).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ProfileVocabulary {
    /// e.g. `proceso` for the lawyer, `materia` for the student.
    pub project: String,
    /// e.g. `actuación`, `entrega`.
    pub item: String,
    /// e.g. `audiencia`, `parcial`.
    pub event: String,
}

/// A pre-action button of the profile (L8, §12).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PreAction {
    pub id: String,
    pub label: String,
    pub action: String,
    /// Pre-actions that need the assistant jump to the text box first.
    pub conversational: bool,
}

/// Package applied when the person picks (or describes) a profession.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct Profile {
    pub id: ProfileId,
    pub kind: ProfileKind,
    pub name: String,
    /// Ids of the spaces created by this profile.
    pub space_ids: Vec<SpaceId>,
    pub vocabulary: ProfileVocabulary,
    pub pre_actions: Vec<PreAction>,
    /// Ids of the rules in `rules/` this profile activates.
    pub rule_ids: Vec<String>,
    /// Which view opens first: `today`, `kanban`, `calendar`, `list`, `table`.
    pub default_view: String,
    /// Shown in the onboarding as "coming soon" (H3).
    pub available: bool,
}
