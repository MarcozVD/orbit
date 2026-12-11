mod deadlines;
mod items;
mod notices;
mod questions;
mod settings;

pub(super) use deadlines::*;
pub(super) use items::*;
pub(super) use notices::*;
pub(super) use questions::*;
pub(super) use settings::*;

use axum::{
    extract::{
        rejection::JsonRejection,
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, Query, State,
    },
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use chrono::{DateTime, Utc};
use events::Event;
use orbit_core::{Project, ProjectStatus};
use serde::Deserialize;
use serde_json::{json, Value};
use store::{ProjectFilter, StoreError};
use tokio::sync::broadcast;
use uuid::Uuid;

use crate::AppState;

type Result<T> = std::result::Result<T, ApiError>;

pub(super) struct ApiError(StatusCode, String);

impl ApiError {
    fn bad_request(self) -> Self {
        if self.0 == StatusCode::UNPROCESSABLE_ENTITY {
            Self(StatusCode::BAD_REQUEST, self.1)
        } else {
            self
        }
    }
}

impl From<StoreError> for ApiError {
    fn from(error: StoreError) -> Self {
        match error {
            StoreError::NotFound => Self(StatusCode::NOT_FOUND, error.to_string()),
            StoreError::Conflict => Self(StatusCode::CONFLICT, error.to_string()),
            StoreError::NoticeConflict(message) => Self(StatusCode::CONFLICT, message),
            StoreError::Invalid(message) => Self(StatusCode::UNPROCESSABLE_ENTITY, message),
            _ => {
                tracing::error!("Local store operation failed");
                Self(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Error de almacenamiento".into(),
                )
            }
        }
    }
}

impl From<JsonRejection> for ApiError {
    fn from(error: JsonRejection) -> Self {
        let status = match error.status() {
            StatusCode::UNSUPPORTED_MEDIA_TYPE => StatusCode::BAD_REQUEST,
            status => status,
        };
        Self(status, error.body_text())
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1 }))).into_response()
    }
}

pub(crate) async fn health(State(state): State<AppState>) -> Response {
    let healthy = state.store.ping().await.is_ok();
    let status = if healthy {
        StatusCode::OK
    } else {
        StatusCode::INTERNAL_SERVER_ERROR
    };
    (
        status,
        Json(json!({
            "status": "ok",
            "version": env!("CARGO_PKG_VERSION"),
            "db": if healthy { "ok" } else { "error" }
        })),
    )
        .into_response()
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct SpaceFilter {
    profile_id: Option<String>,
}

pub(crate) async fn spaces(
    State(state): State<AppState>,
    Query(filter): Query<SpaceFilter>,
) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "spaces": state.store.spaces(filter.profile_id.as_deref()).await? }),
    ))
}

pub(crate) async fn profiles(State(state): State<AppState>) -> Result<Json<Value>> {
    Ok(Json(json!({ "profiles": state.store.profiles().await? })))
}

pub(crate) async fn apply_profile(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>> {
    let (profile, spaces) = state.store.apply_profile(&id, &state.person).await?;
    Ok(Json(json!({ "profile": profile, "spaces": spaces })))
}

pub(crate) async fn projects(
    State(state): State<AppState>,
    Query(filter): Query<ProjectFilter>,
) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "projects": state.store.projects(filter).await? }),
    ))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateProject {
    name: String,
    description: Option<String>,
    space_id: String,
    status: Option<ProjectStatus>,
}

pub(crate) async fn create_project(
    State(state): State<AppState>,
    body: std::result::Result<Json<CreateProject>, JsonRejection>,
) -> Result<(StatusCode, Json<Value>)> {
    let Json(input) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let now = store::now();
    let project = Project {
        id: Uuid::new_v4().to_string(),
        name: input.name,
        description: input.description,
        space_id: input.space_id,
        status: input.status.unwrap_or(ProjectStatus::Active),
        progress: 0,
        next_due_date: None,
        created_by: state.person.clone(),
        updated_by: state.person,
        created_at: now.clone(),
        updated_at: now,
    };
    if !state
        .store
        .insert_project(&project)
        .await
        .map_err(|error| ApiError::from(error).bad_request())?
    {
        return Err(ApiError(
            StatusCode::CONFLICT,
            "El proyecto ya existe".into(),
        ));
    }
    Ok((StatusCode::CREATED, Json(json!({ "project": project }))))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct EventFilter {
    since: Option<DateTime<Utc>>,
}

pub(crate) async fn events(
    State(state): State<AppState>,
    Query(filter): Query<EventFilter>,
) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "events": state.store.events(filter.since).await? }),
    ))
}

pub(crate) async fn websocket(State(state): State<AppState>, ws: WebSocketUpgrade) -> Response {
    let receiver = state.store.subscribe();
    ws.max_message_size(1024)
        .max_frame_size(1024)
        .on_upgrade(|socket| stream_events(socket, receiver))
}

async fn stream_events(mut socket: WebSocket, mut receiver: broadcast::Receiver<Event>) {
    loop {
        tokio::select! {
            message = socket.recv() => {
                match message {
                    None | Some(Err(_)) | Some(Ok(Message::Close(_))) => break,
                    _ => {}
                }
            }
            event = receiver.recv() => {
                let Ok(event) = event else { break; };
                let Ok(text) = serde_json::to_string(&event) else {
                    tracing::error!("Failed to serialize local event");
                    break;
                };
                if socket.send(Message::Text(text.into())).await.is_err() { break; }
            }
        }
    }
}
