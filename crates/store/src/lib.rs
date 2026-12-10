//! `store` — SQLite (sqlx) + append-only event log.
//!
//! Delivered by builder-nucleo in T2. This is only the compiling placeholder so the workspace,
//! the CI job and the type pipeline exist before the implementation lands (T1).
//!
//! Responsibility (`docs/IDEA.md` §21): migrations run on an empty database (L7.1, L7.2) and
//! every write goes through the event bus with its actor (L2.2).
