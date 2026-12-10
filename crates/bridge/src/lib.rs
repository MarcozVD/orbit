//! `bridge` — the file bridge (`docs/IDEA.md` §13.2, §13.3).
//!
//! Reads the configured folder (a `.team/` of any agent kit: `PLAN.md`, `log.md`, handoffs,
//! `canal.md`) and reflects tasks, actors and states on the board. Writes **only** to the
//! configured answers file, in append mode, and never executes what a question says
//! (L4.8, L4.9). Mapping rules: `.team/CONTRATOS.md` §6 and §12.
//!
//! Placeholder from T1; builder-nucleo implements it in T8.
