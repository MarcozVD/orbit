use axum::{
    extract::{rejection::JsonRejection, Path, Query, State},
    Json,
};
use chrono::{DateTime, NaiveDate, Utc};
use orbit_core::{NoticeAnswer, NoticeKind};
use serde::Deserialize;
use serde_json::{json, Value};

use super::{ApiError, Result};
use crate::AppState;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct DayPlanQuery {
    date: Option<NaiveDate>,
}

pub(crate) async fn day_plan(
    State(state): State<AppState>,
    Query(query): Query<DayPlanQuery>,
) -> Result<Json<Value>> {
    let (date, blocks) = state.notices.day_plan(query.date).await?;
    Ok(Json(json!({ "date": date, "suggested_blocks": blocks })))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct NoticeQuery {
    kind: Option<NoticeKind>,
    answered: Option<bool>,
}

pub(crate) async fn list_notices(
    State(state): State<AppState>,
    Query(query): Query<NoticeQuery>,
) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "notices": state.store.notices(query.kind, query.answered).await? }),
    ))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct RespondNotice {
    answer: NoticeAnswer,
    block_id: Option<String>,
}

pub(crate) async fn respond_notice(
    State(state): State<AppState>,
    Path(id): Path<String>,
    body: std::result::Result<Json<RespondNotice>, JsonRejection>,
) -> Result<Json<store::NoticeResponse>> {
    let Json(body) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let response = state
        .notices
        .respond(&id, body.answer, body.block_id, &state.person)
        .await
        .map_err(|error| ApiError::from(error).bad_request())?;
    Ok(Json(response))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ManualTick {
    now: DateTime<Utc>,
}

pub(crate) async fn tick_notices(
    State(state): State<AppState>,
    body: std::result::Result<Json<ManualTick>, JsonRejection>,
) -> Result<Json<Value>> {
    let Json(body) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let notices = state.notices.manual_tick(body.now).await?;
    Ok(Json(json!({ "notices": notices })))
}
