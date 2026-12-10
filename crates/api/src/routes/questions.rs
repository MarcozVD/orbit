use axum::{
    extract::{rejection::JsonRejection, Path, Query, State},
    http::StatusCode,
    Json,
};
use orbit_core::{Actor, QuestionState};
use serde::Deserialize;
use serde_json::{json, Value};
use store::{QuestionDraft, StoreError};

use super::{ApiError, Result};
use crate::AppState;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateQuestion {
    from: Actor,
    text: String,
    #[serde(default)]
    options: Vec<String>,
    project_id: Option<String>,
}

pub(crate) async fn create_question(
    State(state): State<AppState>,
    body: std::result::Result<Json<CreateQuestion>, JsonRejection>,
) -> Result<(StatusCode, Json<Value>)> {
    let Json(body) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let question = state
        .store
        .create_question(QuestionDraft {
            from: body.from,
            text: body.text,
            options: body.options,
            project_id: body.project_id,
        })
        .await
        .map_err(|error| ApiError::from(error).bad_request())?;
    Ok((StatusCode::CREATED, Json(json!({ "question": question }))))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct QuestionFilter {
    state: Option<QuestionState>,
}

pub(crate) async fn list_questions(
    State(state): State<AppState>,
    Query(filter): Query<QuestionFilter>,
) -> Result<Json<Value>> {
    Ok(Json(
        json!({ "questions": state.store.questions(filter.state).await? }),
    ))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct AnswerQuestion {
    answer: String,
    actor: Option<Actor>,
}

pub(crate) async fn answer_question(
    State(state): State<AppState>,
    Path(id): Path<String>,
    body: std::result::Result<Json<AnswerQuestion>, JsonRejection>,
) -> Result<Json<Value>> {
    let Json(body) = body.map_err(|error| ApiError::from(error).bad_request())?;
    let bridge = match state.bridge {
        Some(bridge) => bridge,
        None => {
            state.store.expire_questions().await?;
            if state.store.question(&id).await?.state != QuestionState::Pending {
                return Err(StoreError::Conflict.into());
            }
            return Err(ApiError(
                StatusCode::SERVICE_UNAVAILABLE,
                "Configura la carpeta de respuestas de Orbit".into(),
            ));
        }
    };
    let question = bridge
        .answer(id, body.answer, body.actor.unwrap_or(state.person))
        .await
        .map_err(|error| match error {
            bridge::BridgeError::Store(error) => ApiError::from(error).bad_request(),
            _ => ApiError(
                StatusCode::INTERNAL_SERVER_ERROR,
                "No se pudo guardar la respuesta en la carpeta del equipo".into(),
            ),
        })?;
    Ok(Json(json!({ "question": question })))
}

pub(crate) async fn runs(
    State(state): State<AppState>,
    Query(filter): Query<store::RunFilter>,
) -> Result<Json<Value>> {
    Ok(Json(json!({ "runs": state.store.runs(filter).await? })))
}
