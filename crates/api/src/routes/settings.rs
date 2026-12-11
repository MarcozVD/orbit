use axum::{
    extract::{rejection::JsonRejection, State},
    Json,
};
use orbit_core::QuietHours;
use serde_json::{json, Value};

use super::{ApiError, Result};
use crate::AppState;

pub(crate) async fn quiet_hours(State(state): State<AppState>) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "quiet_hours": state.store.quiet_hours().await? }),
    ))
}

pub(crate) async fn save_quiet_hours(
    State(state): State<AppState>,
    body: std::result::Result<Json<QuietHours>, JsonRejection>,
) -> Result<Json<Value>> {
    let Json(hours) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let saved = state.store.save_quiet_hours(hours).await?;
    Ok(Json(json!({ "quiet_hours": saved })))
}
