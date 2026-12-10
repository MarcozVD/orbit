//! Orbit's loopback API and real-time event stream.
mod routes;
mod security;
mod token;

pub use token::{new_token, read_or_create_token, write_private_file};

use std::{net::Ipv4Addr, path::Path, sync::Arc};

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
    notices: notify::Engine,
}

pub struct Server {
    listener: TcpListener,
    router: Router,
    config: ApiConfig,
    notices: notify::Engine,
}

impl Server {
    pub async fn bind(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
    ) -> Result<Self, StartError> {
        Self::bind_mode(store, rules_dir, port, token, false).await
    }

    pub async fn bind_demo(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
    ) -> Result<Self, StartError> {
        Self::bind_mode(store, rules_dir, port, token, true).await
    }

    async fn bind_mode(
        store: Store,
        rules_dir: &Path,
        port: u16,
        token: String,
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
        let state = AppState {
            store,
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
            .route("/api/day-plan", get(routes::day_plan))
            .route("/api/notices", get(routes::list_notices))
            .route("/api/notices/{id}/respond", post(routes::respond_notice))
            .route("/ws", get(routes::websocket));
        let router = if demo || cfg!(debug_assertions) {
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
            notices,
        })
    }

    pub fn config(&self) -> &ApiConfig {
        &self.config
    }

    pub async fn serve(self) -> std::io::Result<()> {
        tokio::select! {
            result = axum::serve(self.listener, self.router) => result,
            () = self.notices.run() => Ok(()),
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
    Notices(#[from] notify::ConfigError),
    #[error(transparent)]
    Io(#[from] std::io::Error),
}
