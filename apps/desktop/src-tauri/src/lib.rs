//! Orbit desktop shell.
//!
//! This crate only wires Tauri to the Rust core. Commands, events and state are added by the
//! builders in their own tasks; today the shell exposes a single `shell_info` command so the
//! typed round trip Rust → TypeScript can be verified from the UI (L2.3).
//!
//! Security (L4.4): nothing here opens a socket. The local API and the MCP server bind
//! `127.0.0.1` with a local token and live in `crates/api` and `crates/mcp`.

use serde::Serialize;

/// What the UI shows to confirm which core build it is talking to.
#[derive(Debug, Serialize)]
pub struct ShellInfo {
    /// Product name.
    pub app: String,
    /// Core version.
    pub version: String,
    /// Where the shared types come from, so the link is never a mystery.
    pub types_origin: String,
}

#[tauri::command]
fn shell_info() -> ShellInfo {
    ShellInfo {
        app: "Orbit".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        types_origin: "crates/core → packages/shared/types".to_string(),
    }
}

/// Starts the Tauri application.
pub fn run() {
    let result = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![shell_info])
        .run(tauri::generate_context!());

    if let Err(error) = result {
        eprintln!("orbit-desktop: {error}");
        std::process::exit(1);
    }
}
