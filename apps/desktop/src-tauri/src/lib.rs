//! Orbit desktop shell and in-process API.
mod agents;

use std::path::Path;

use serde::Serialize;
use tauri::{Emitter, Manager, State};

/// Tauri event names allow only `[A-Za-z0-9-/:_]`, so the dotted bus names (`item.created`) cannot
/// be used as names. Every bus event travels under this one name with the event as payload.
const BUS_EVENT: &str = "orbit:event";
const DEFAULT_APP_ZOOM: f64 = 0.9;

#[derive(Debug, Serialize)]
pub struct ShellInfo {
    pub app: String,
    pub version: String,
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

#[tauri::command]
fn api_config(config: State<'_, api::ApiConfig>) -> api::ApiConfig {
    config.inner().clone()
}

fn rules_directory(app: &tauri::App) -> tauri::Result<std::path::PathBuf> {
    if cfg!(debug_assertions) {
        Ok(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../rules"))
    } else {
        Ok(app.path().resource_dir()?.join("rules"))
    }
}

fn start_api(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let data_directory = app.path().app_local_data_dir()?;
    let database = std::env::var_os("ORBIT_DB_PATH")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| data_directory.join("orbit.sqlite"));
    let token_directory = database
        .parent()
        .filter(|path| !path.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    let token_path = token_directory.join("api.token");
    let rules_dir = rules_directory(app)?;
    let port = api::configured_port()?;
    let (server, mut events) = tauri::async_runtime::block_on(async {
        let store = store::Store::open(database).await?;
        let events = store.subscribe();
        let token = api::read_or_create_token(&token_path)?;
        let team_dir = std::env::var_os("ORBIT_BRIDGE_DIR").map(std::path::PathBuf::from);
        let server =
            api::Server::bind_with_bridge(store, &rules_dir, port, token, team_dir).await?;
        Ok::<_, Box<dyn std::error::Error>>((server, events))
    })?;

    let config = server.config().clone();
    eprintln!("Orbit API listening at {}", config.base_url);
    app.manage(config);
    tauri::async_runtime::spawn(async move {
        if let Err(error) = server.serve().await {
            eprintln!("orbit-desktop: local API stopped ({})", error.kind());
        }
    });

    let handle = app.handle().clone();
    tauri::async_runtime::spawn(async move {
        loop {
            match events.recv().await {
                Ok(event) => {
                    if let Err(error) = handle.emit(BUS_EVENT, &event) {
                        eprintln!("orbit-desktop: event delivery failed: {error}");
                    }
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(count)) => {
                    eprintln!("orbit-desktop: missed {count} live events");
                }
                Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
            }
        }
    });
    Ok(())
}

/// The window starts hidden and the page shows it after its first paint. If the page never
/// does (a crash before React mounts), show it anyway so the person is never left with nothing.
fn show_window_after_fallback(app: &mut tauri::App) {
    let handle = app.handle().clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(5)).await;
        if let Some(window) = handle.get_webview_window("main") {
            if let Err(error) = window.show() {
                eprintln!("orbit-desktop: could not show the window: {error}");
            }
        }
    });
}

pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                if let Err(error) = window.set_zoom(DEFAULT_APP_ZOOM) {
                    eprintln!("orbit-desktop: could not set the default zoom: {error}");
                }
            }
            show_window_after_fallback(app);
            agents::start(app);
            start_api(app)
        })
        .invoke_handler(tauri::generate_handler![
            shell_info,
            api_config,
            agents::agent_session,
            agents::agent_registry
        ])
        .run(tauri::generate_context!());

    if let Err(error) = result {
        eprintln!("orbit-desktop: {error}");
        std::process::exit(1);
    }
}
