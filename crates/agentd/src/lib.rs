//! `agentd` — Orbit's agent service (D77–D81).
//!
//! A small Rust/axum server that runs on the person's Linux box:
//!
//! - Five agents with a model (Conversador, Lector, Sintetizador, Clasificador, Planificador) and
//!   an orchestrator that is code, not a model.
//! - The eight layers: prompts (`agents`), RAG from the request and `rules/` (`orchestrator`),
//!   tools (`tools`), signed tokens (`auth`), guards (`guards`), cache (`cache`), model router with
//!   per-plan limits (`router`, `limits`) and records (`observability`).
//! - Model keys live **only** here, in environment variables (`secrets`). The desktop app never
//!   sees them.
//!
//! Routes: `POST /v1/run` (SSE chain), `POST /v1/chat`, `GET /healthz`, `GET /metrics`.
//! Nothing in this server writes to the person's data: the Planificador proposes actions and the
//! app decides.

pub mod agents;
pub mod auth;
pub mod cache;
pub mod config;
pub mod guards;
pub mod http;
pub mod limits;
pub mod local;
pub mod observability;
pub mod orchestrator;
pub mod router;
pub mod secrets;
pub mod state;
pub mod tools;

pub use config::{Config, ConfigError};
pub use router::Level;
pub use state::AppState;
