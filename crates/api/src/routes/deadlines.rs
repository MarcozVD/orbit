use axum::{
    extract::{rejection::JsonRejection, Path, State},
    http::StatusCode,
    Json,
};
use events::Event;
use orbit_core::{Actor, ActorKind, DeadlineRequest, DeadlineResult, EventName};
use serde_json::{json, Value};

use super::{ApiError, Result};
use crate::AppState;

pub(crate) async fn preview_deadline(
    State(state): State<AppState>,
    body: std::result::Result<Json<DeadlineRequest>, JsonRejection>,
) -> Result<Json<Value>> {
    let Json(request) = body?;
    let result = compute(&state, &request, &rule_actor()).await?;
    Ok(Json(json!({ "result": result })))
}

pub(crate) async fn calculate_deadline(
    State(state): State<AppState>,
    Path(id): Path<String>,
    body: std::result::Result<Json<DeadlineRequest>, JsonRejection>,
) -> Result<Json<Value>> {
    state.store.item(&id).await?;
    let Json(request) = body?;
    let actor = rule_actor();
    let result = compute(&state, &request, &actor).await?;
    let calculation = state
        .store
        .save_calculation(&id, request, result, &actor)
        .await?;
    Ok(Json(
        json!({ "result": calculation.result, "calculation": calculation }),
    ))
}

pub(crate) async fn calculation(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "calculation": state.store.calculation(&id).await? }),
    ))
}

async fn compute(
    state: &AppState,
    request: &DeadlineRequest,
    actor: &Actor,
) -> Result<DeadlineResult> {
    match rules::compute_bounded(request.clone(), &state.calendar) {
        Ok(result) => Ok(result),
        Err(error) => {
            let reason = error.to_string();
            state
                .store
                .record_event(Event::new(
                    EventName::DeadlineFailed,
                    actor,
                    [("request", json!(request)), ("reason", json!(reason))],
                ))
                .await?;
            Err(ApiError(StatusCode::UNPROCESSABLE_ENTITY, reason))
        }
    }
}

fn rule_actor() -> Actor {
    Actor {
        kind: ActorKind::Rule,
        id: "rule:co-judicial".into(),
        name: "Motor de vencimientos".into(),
        simulated: false,
    }
}
