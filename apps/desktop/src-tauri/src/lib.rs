//! Orbit desktop shell and in-process API.
mod agents;
mod webview;

use std::path::Path;

use serde::Serialize;
use tauri::{window::Color, Emitter, Manager, State, WebviewWindow};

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

/// Smallest and largest zoom the settings may ask for (T57: the presets go from 80 % to 125 %).
const ZOOM_RANGE: std::ops::RangeInclusive<f64> = 0.5..=2.0;

/// Window background behind the page, per theme (the `--background` tokens of `styles.css`). While
/// the window is resized WebView2 paints this colour before the page catches up, so it must match the
/// theme or a pale band flashes on a dark app (T57).
const DARK_BACKGROUND: Color = Color(6, 6, 6, 255);
const LIGHT_BACKGROUND: Color = Color(230, 230, 230, 255);

fn checked_zoom(factor: f64) -> Result<f64, String> {
    if factor.is_finite() && ZOOM_RANGE.contains(&factor) {
        Ok(factor)
    } else {
        Err("El tamaño pedido está fuera del rango permitido.".to_string())
    }
}

const fn background_for(dark: bool) -> Color {
    if dark {
        DARK_BACKGROUND
    } else {
        LIGHT_BACKGROUND
    }
}

/// Native page zoom ("Tamaño de la app", T57). The WebView recomputes the viewport, so the layout
/// still fills the window at every size, unlike CSS `zoom` on `<html>`.
#[tauri::command]
fn set_app_zoom(window: WebviewWindow, factor: f64) -> Result<(), String> {
    let factor = checked_zoom(factor)?;
    window.set_zoom(factor).map_err(|error| error.to_string())
}

/// Paints the window background with the theme colour (T57: no white flash while resizing).
#[tauri::command]
fn set_app_background(window: WebviewWindow, dark: bool) -> Result<(), String> {
    window
        .set_background_color(Some(background_for(dark)))
        .map_err(|error| error.to_string())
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
                webview::harden(&window);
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
            agents::agent_registry,
            set_app_zoom,
            set_app_background
        ])
        .run(tauri::generate_context!());

    if let Err(error) = result {
        eprintln!("orbit-desktop: {error}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod appearance_tests {
    use super::*;

    #[test]
    fn the_zoom_presets_are_accepted_and_nonsense_is_refused() {
        for preset in [0.8, 0.9, 1.0, 1.1, 1.25] {
            assert_eq!(checked_zoom(preset), Ok(preset));
        }
        for bad in [0.0, -1.0, 0.49, 2.01, f64::NAN, f64::INFINITY] {
            assert!(checked_zoom(bad).is_err(), "{bad} should be refused");
        }
    }

    #[test]
    fn the_window_background_follows_the_theme() {
        assert_eq!(background_for(true), Color(6, 6, 6, 255));
        assert_eq!(background_for(false), Color(230, 230, 230, 255));
    }
}
