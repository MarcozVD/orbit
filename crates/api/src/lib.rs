//! Orbit's loopback API and real-time event stream.
mod routes;
mod security;
mod token;

pub use token::{new_token, read_or_create_token, read_token, write_private_file};

use std::{
    net::Ipv4Addr,
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use axum::{
    extract::DefaultBodyLimit,
    middleware,
    routing::{get, post},
    Router,
};
use orbit_core::{Actor, ActorKind};
use rules::Calendar;
use serde::Serialize;
use store::Store;
use tokio::net::TcpListener;

pub const DEFAULT_PORT: u16 = 8765;
pub const UI_PORT: u16 = 1420;

#[derive(Clone, Serialize)]
pub struct ApiConfig {
    pub base_url: String,
    pub token: String,
}

#[derive(Clone)]
struct AppState {
    store: Store,
    calendar: Arc<Calendar>,
    person: Actor,
    bridge: Option<bridge::Bridge>,
    notices: notify::Engine,
}

pub struct Server {
    listener: TcpListener,
    router: Router,
    config: ApiConfig,
    bridge_runtime: Option<bridge::BridgeRuntime>,
    store: Store,
    notices: notify::Engine,
}

impl Server {
    pub async fn bind(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
    ) -> Result<Self, StartError> {
        Self::bind_mode(store, rules_dir, port, token, None, false).await
    }

    pub async fn bind_with_bridge(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
        team_dir: Option<PathBuf>,
    ) -> Result<Self, StartError> {
        Self::bind_mode(store, rules_dir, port, token, team_dir, false).await
    }

    pub async fn bind_demo(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
        team_dir: Option<PathBuf>,
    ) -> Result<Self, StartError> {
        Self::bind_mode(store, rules_dir, port, token, team_dir, true).await
    }

    async fn bind_mode(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
        team_dir: Option<PathBuf>,
        demo: bool,
    ) -> Result<Self, StartError> {
        if token.len() != 64 || !token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            return Err(StartError::InvalidToken);
        }
        let calendar = Arc::new(Calendar::load(rules_dir)?);
        let notices = notify::Engine::configured(store.clone(), calendar.clone())?;
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port)).await?;
        let port = listener.local_addr()?.port();
        let config = ApiConfig {
            base_url: format!("http://127.0.0.1:{port}"),
            token,
        };
        let bridge_runtime = match team_dir {
            Some(path) => Some(bridge::BridgeRuntime::start(store.clone(), &path).await?),
            None => None,
        };
        let state = AppState {
            store: store.clone(),
            bridge: bridge_runtime.as_ref().map(bridge::BridgeRuntime::bridge),
            calendar,
            notices: notices.clone(),
            person: Actor {
                kind: ActorKind::Person,
                id: "person:local".into(),
                name: "Persona".into(),
                simulated: false,
            },
        };
        // HUECO: collection responses are unpaginated for the demo.
        // The assistant bridge shares the API's local token and keeps its own guard (L4.4).
        let assistant = llm::LlmState::for_token(config.token.clone())?;
        let router = Router::new()
            .route("/api/health", get(routes::health))
            .route("/api/items", get(routes::items).post(routes::create_item))
            .route(
                "/api/items/{id}",
                get(routes::item)
                    .patch(routes::update_item)
                    .delete(routes::delete_item),
            )
            .route("/api/items/{id}/move", post(routes::move_item))
            .route("/api/spaces", get(routes::spaces))
            .route("/api/profiles", get(routes::profiles))
            .route("/api/profiles/{id}/apply", post(routes::apply_profile))
            .route(
                "/api/projects",
                get(routes::projects).post(routes::create_project),
            )
            .route("/api/deadlines/calculate", post(routes::preview_deadline))
            .route(
                "/api/items/{id}/deadlines/calculate",
                post(routes::calculate_deadline),
            )
            .route("/api/calculations/{id}", get(routes::calculation))
            .route("/api/events", get(routes::events))
            .route("/api/runs", get(routes::runs))
            .route(
                "/api/questions",
                get(routes::list_questions).post(routes::create_question),
            )
            .route("/api/questions/{id}/answer", post(routes::answer_question))
            .route("/api/day-plan", get(routes::day_plan))
            .route("/api/notices", get(routes::list_notices))
            .route("/api/notices/{id}/respond", post(routes::respond_notice))
            .route(
                "/api/settings/quiet-hours",
                get(routes::quiet_hours).put(routes::save_quiet_hours),
            )
            .route("/ws", get(routes::websocket));
        // Demo-only hook (H72): `orbit demo` sets ORBIT_DEMO=1, so an installed release build can
        // trigger the scripted notice at the recording without opening the route to everyone.
        let router = if demo_hooks(demo, std::env::var_os("ORBIT_DEMO").as_deref()) {
            router.route("/api/notices/tick", post(routes::tick_notices))
        } else {
            router
        };
        let router = router
            .with_state(state)
            .layer(DefaultBodyLimit::max(1024 * 1024))
            .merge(llm::router(assistant))
            .layer(middleware::from_fn_with_state(
                security::Access::new(port, &config.token),
                security::check,
            ));
        Ok(Self {
            listener,
            router,
            config,
            bridge_runtime,
            store,
            notices,
        })
    }

    pub fn config(&self) -> &ApiConfig {
        &self.config
    }

    pub async fn serve(self) -> std::io::Result<()> {
        let result = tokio::select! {
            result = axum::serve(self.listener, self.router) => result,
            () = self.notices.run() => Ok(()),
            () = expire_questions(self.store) => Ok(()),
        };
        if let Some(bridge) = self.bridge_runtime {
            bridge.shutdown().await;
        }
        result
    }
}

async fn expire_questions(store: Store) {
    let mut interval = tokio::time::interval(Duration::from_secs(5));
    interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    loop {
        interval.tick().await;
        if store.expire_questions().await.is_err() {
            tracing::warn!("Orbit could not expire pending questions");
        }
    }
}

pub fn configured_port() -> Result<u16, StartError> {
    match std::env::var("ORBIT_API_PORT") {
        Ok(port) => port.parse().map_err(|_| StartError::InvalidPort),
        Err(std::env::VarError::NotPresent) => Ok(DEFAULT_PORT),
        Err(_) => Err(StartError::InvalidPort),
    }
}

/// Whether the demo-only routes (`POST /api/notices/tick`, H72) are mounted.
///
/// The explicit flag and debug builds always get them; `ORBIT_DEMO=1` lets an installed release
/// build trigger the scripted notice at the recording. Anything else (a normal installed app)
/// keeps the route absent, as the release-mode test expects.
pub fn demo_hooks(demo_flag: bool, demo_env: Option<&std::ffi::OsStr>) -> bool {
    demo_flag
        || cfg!(debug_assertions)
        || demo_env.is_some_and(|value| !value.is_empty() && value != "0")
}

#[cfg(test)]
mod demo_hooks_tests {
    use super::demo_hooks;
    use std::ffi::OsStr;

    #[test]
    fn the_env_flag_only_enables_the_demo_route_when_set() {
        let debug = cfg!(debug_assertions);
        assert!(demo_hooks(false, Some(OsStr::new("1"))));
        assert!(demo_hooks(true, None));
        // A zero or empty value does not turn the hook on; debug builds have it anyway.
        assert_eq!(demo_hooks(false, Some(OsStr::new("0"))), debug);
        assert_eq!(demo_hooks(false, Some(OsStr::new(""))), debug);
        // Without the variable, only the explicit flag or a debug build opens it.
        assert_eq!(demo_hooks(false, None), debug);
    }
}

#[derive(Debug, thiserror::Error)]
pub enum StartError {
    #[error("ORBIT_API_PORT debe ser un número de puerto")]
    InvalidPort,
    #[error("El archivo de autenticación local tiene un formato inválido")]
    InvalidToken,
    #[error(transparent)]
    Calendar(#[from] rules::RulesError),
    #[error(transparent)]
    Llm(#[from] llm::LlmError),
    #[error(transparent)]
    Bridge(#[from] bridge::BridgeError),
    #[error(transparent)]
    Notices(#[from] notify::ConfigError),
    #[error(transparent)]
    Io(#[from] std::io::Error),
}
