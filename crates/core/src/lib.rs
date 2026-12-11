//! Orbit domain model.
//!
//! This crate is the **single origin of the shared types**: everything the UI, the API,
//! the MCP server and the Code Mode sandbox exchange is written here in Rust and generated
//! to TypeScript under `packages/shared/types` (L2.3, L3.7).
//!
//! Canonical model: `docs/IDEA.md` §6, §7.3, §13, §14. Wire contract: `.team/CONTRATOS.md`.

pub mod actor;
pub mod deadline;
pub mod event;
pub mod ids;
pub mod item;
pub mod notice;
pub mod profile;
pub mod project;
pub mod question;
pub mod run;
pub mod settings;

pub use actor::*;
pub use deadline::*;
pub use event::*;
pub use ids::*;
pub use item::*;
pub use notice::*;
pub use profile::*;
pub use project::*;
pub use question::*;
pub use run::*;
pub use settings::*;

use ts_rs::{Config, ExportError, TS};

/// Regenerates `packages/shared/types` from the Rust model.
///
/// Called by `cargo run -p cli -- gen-types`; never edit the generated files by hand (L3.7).
pub fn export_bindings() -> Result<(), ExportError> {
    let cfg = Config::from_env();

    Actor::export_all(&cfg)?;
    ActorKind::export_all(&cfg)?;
    BoardColumn::export_all(&cfg)?;
    Calculation::export_all(&cfg)?;
    CreateItem::export_all(&cfg)?;
    DeadlineRequest::export_all(&cfg)?;
    DeadlineResult::export_all(&cfg)?;
    DeadlineUnit::export_all(&cfg)?;
    ExcludedDay::export_all(&cfg)?;
    ExclusionReason::export_all(&cfg)?;
    EventName::export_all(&cfg)?;
    Item::export_all(&cfg)?;
    ItemKind::export_all(&cfg)?;
    ItemPriority::export_all(&cfg)?;
    ItemSource::export_all(&cfg)?;
    ItemStatus::export_all(&cfg)?;
    Notice::export_all(&cfg)?;
    NoticeAnswer::export_all(&cfg)?;
    NoticeKind::export_all(&cfg)?;
    ProposedBlock::export_all(&cfg)?;
    PreAction::export_all(&cfg)?;
    Profile::export_all(&cfg)?;
    ProfileKind::export_all(&cfg)?;
    ProfileVocabulary::export_all(&cfg)?;
    Project::export_all(&cfg)?;
    ProjectStatus::export_all(&cfg)?;
    Question::export_all(&cfg)?;
    QuestionSource::export_all(&cfg)?;
    QuestionState::export_all(&cfg)?;
    QuietHours::export_all(&cfg)?;
    RuleRef::export_all(&cfg)?;
    Run::export_all(&cfg)?;
    RunStatus::export_all(&cfg)?;
    Space::export_all(&cfg)?;
    UpdateItem::export_all(&cfg)?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn export_dir_comes_from_cargo_config() {
        // `[env] ... relative = true` in `.cargo/config.toml` resolves to an absolute path,
        // so compare the tail and never the whole thing.
        let cfg = Config::from_env();
        let out = cfg.out_dir();
        let tail: Vec<_> = out
            .components()
            .rev()
            .take(3)
            .map(|part| part.as_os_str().to_string_lossy().into_owned())
            .collect();

        assert_eq!(
            tail,
            vec![
                "types".to_string(),
                "shared".to_string(),
                "packages".to_string()
            ],
            "TS_RS_EXPORT_DIR must point at packages/shared/types (got {})",
            out.display()
        );
    }

    #[test]
    fn item_declaration_is_stable() {
        let decl = Item::decl(&Config::from_env());
        assert!(decl.contains("type Item ="));
        assert!(decl.contains("created_at"));
    }

    #[test]
    fn deadline_result_keeps_the_explanation() {
        let decl = DeadlineResult::decl(&Config::from_env());
        assert!(decl.contains("explanation_es"));
        assert!(decl.contains("excluded_days"));
    }
}
