use axum::{
    extract::{rejection::JsonRejection, Path, State},
    http::StatusCode,
    Json,
};
use events::Event;
use orbit_core::{Actor, ActorKind, DeadlineRequest, DeadlineResult, DeadlineUnit, EventName};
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
    // Bound work and response size before an untrusted client reaches the engine.
    let maximum = match request.unit {
        DeadlineUnit::BusinessDays | DeadlineUnit::CalendarDays => 36_600,
        DeadlineUnit::Months => 1_200,
    };
    let outcome = if request.amount > maximum {
        Err(format!("La cantidad máxima admitida es {maximum}"))
    } else {
        rules::compute(request.clone(), &state.calendar).map_err(|error| error.to_string())
    };
    match outcome {
        Ok(result) => Ok(result),
        Err(reason) => {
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
