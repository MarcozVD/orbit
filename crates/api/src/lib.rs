//! `api` — local HTTP surface.
//!
//! Routes, payloads and errors are frozen in `.team/CONTRATOS.md` §3 (`/api/items`,
//! `/api/agent-events`, `/api/questions`, `/api/approvals`, ICS feed) and §5 (agent webhook).
//!
//! Security (L4.4): binds `127.0.0.1` only, requires the local token and rejects foreign
//! `Host` / `Origin`. Placeholder from T1; builder-nucleo implements it in T2.
