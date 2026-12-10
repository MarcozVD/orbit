use axum::{
    extract::{rejection::JsonRejection, Path, Query, State},
    http::StatusCode,
    Json,
};
use orbit_core::{Actor, Item, ItemKind, ItemPriority, ItemSource, ItemStatus};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use store::ItemFilter;
use uuid::Uuid;

use super::{ApiError, Result};
use crate::AppState;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateItem {
    kind: ItemKind,
    title: String,
    description: Option<String>,
    status: Option<ItemStatus>,
    space_id: String,
    project_id: Option<String>,
    assignee: Option<Actor>,
    starts_at: Option<String>,
    ends_at: Option<String>,
    due_date: Option<String>,
    calculation_id: Option<String>,
    estimated_minutes: Option<u32>,
    priority: Option<ItemPriority>,
    #[serde(default)]
    tags: Vec<String>,
    #[serde(default)]
    depends_on: Vec<String>,
    recurrence: Option<String>,
    source: Option<ItemSource>,
}

pub(crate) async fn items(
    State(state): State<AppState>,
    Query(filter): Query<ItemFilter>,
) -> Result<Json<Value>> {
    Ok(Json(json!({ "items": state.store.items(filter).await? })))
}

pub(crate) async fn create_item(
    State(state): State<AppState>,
    body: std::result::Result<Json<CreateItem>, JsonRejection>,
) -> Result<(StatusCode, Json<Value>)> {
    let Json(input) = body?;
    let now = store::now();
    let item = Item {
        id: Uuid::new_v4().to_string(),
        kind: input.kind,
        title: input.title,
        description: input.description,
        status: input.status.unwrap_or(ItemStatus::Todo),
        space_id: input.space_id,
        project_id: input.project_id,
        assignee: input.assignee,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
        due_date: input.due_date,
        calculation_id: input.calculation_id,
        estimated_minutes: input.estimated_minutes,
        priority: input.priority.unwrap_or(ItemPriority::Medium),
        tags: input.tags,
        depends_on: input.depends_on,
        recurrence: input.recurrence,
        source: input.source.unwrap_or(ItemSource::Manual),
        created_by: state.person.clone(),
        updated_by: state.person,
        created_at: now.clone(),
        updated_at: now,
    };
    if !state.store.insert_item(&item).await? {
        return Err(ApiError(StatusCode::CONFLICT, "El ítem ya existe".into()));
    }
    Ok((StatusCode::CREATED, Json(json!({ "item": item }))))
}

pub(crate) async fn item(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>> {
    let (item, calculation) = state.store.item_with_calculation(&id).await?;
    Ok(Json(json!({ "item": item, "calculation": calculation })))
}

pub(crate) async fn update_item(
    State(state): State<AppState>,
    Path(id): Path<String>,
    body: std::result::Result<Json<Map<String, Value>>, JsonRejection>,
) -> Result<Json<Value>> {
    let Json(patch) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let item = state
        .store
        .update_item(&id, patch, &state.person)
        .await
        .map_err(|error| ApiError::from(error).bad_request())?;
    Ok(Json(json!({ "item": item })))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct MoveItem {
    status: ItemStatus,
    order: Option<f64>,
}

pub(crate) async fn move_item(
    State(state): State<AppState>,
    Path(id): Path<String>,
    body: std::result::Result<Json<MoveItem>, JsonRejection>,
) -> Result<Json<Value>> {
    let Json(input) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let item = state
        .store
        .move_item(&id, input.status, input.order, &state.person)
        .await
        .map_err(|error| ApiError::from(error).bad_request())?;
    Ok(Json(json!({ "item": item })))
}

pub(crate) async fn delete_item(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<StatusCode> {
    state.store.delete_item(&id, &state.person).await?;
    Ok(StatusCode::NO_CONTENT)
}
