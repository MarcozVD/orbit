use chrono::{SecondsFormat, TimeDelta, Utc};
use events::Event;
use orbit_core::{Actor, ActorKind, EventName, Question, QuestionSource, QuestionState};
use serde_json::json;
use sqlx::{Sqlite, SqliteConnection, Transaction};
use uuid::Uuid;

use crate::{deserialize_rows, enum_value, now, Result, Store, StoreError};

#[derive(Debug)]
pub struct QuestionDraft {
    pub from: Actor,
    pub text: String,
    pub options: Vec<String>,
    pub project_id: Option<String>,
}

impl Store {
    pub async fn create_question(&self, draft: QuestionDraft) -> Result<Question> {
        let mut tx = self.begin_write().await?;
        let (question, event) = insert_question(&mut tx, draft, None)
            .await?
            .ok_or(StoreError::Conflict)?;
        self.commit_events(tx, [event]).await?;
        Ok(question)
    }

    pub async fn question(&self, id: &str) -> Result<Question> {
        get_question(&mut *self.pool.acquire().await?, id).await
    }

    pub async fn questions(&self, state: Option<QuestionState>) -> Result<Vec<Question>> {
        self.expire_questions().await?;
        let rows = sqlx::query_scalar(
            "SELECT document FROM questions WHERE (?1 IS NULL OR state = ?1)
             ORDER BY rowid DESC",
        )
        .bind(state.map(enum_value).transpose()?)
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn expire_questions(&self) -> Result<()> {
        let mut tx = self.begin_write().await?;
        let candidates: Vec<String> = sqlx::query_scalar(
            "SELECT document FROM questions AS q WHERE q.state = 'pending' AND q.expires_at <= ?
             AND NOT EXISTS (SELECT 1 FROM question_answers WHERE question_id = q.id)
             ORDER BY q.rowid",
        )
        .bind(now())
        .fetch_all(&mut *tx)
        .await?;
        let mut events = Vec::new();
        for mut question in deserialize_rows::<Question>(candidates)? {
            save_state(&mut tx, &mut question, QuestionState::Expired).await?;
            events.push(expired_event(&question.id));
        }
        self.commit_events(tx, events).await
    }

    /// Commit an intent first so a restart can finish the same answer if the file write succeeded.
    pub async fn prepare_answer(
        &self,
        id: &str,
        answer: &str,
        actor: &Actor,
        destination: &str,
    ) -> Result<()> {
        validate_line(answer, 8_192)?;
        validate_line(&actor.id, 256)?;
        validate_line(&actor.name, 256)?;
        if actor.kind != ActorKind::Person || actor.simulated {
            return Err(StoreError::Invalid(
                "La respuesta debe venir de una persona".into(),
            ));
        }
        let mut tx = self.begin_write().await?;
        let mut question = get_question(&mut tx, id).await?;
        if question.state != QuestionState::Pending {
            return Err(StoreError::Conflict);
        }
        let existing: Option<(String, String, String)> = sqlx::query_as(
            "SELECT answer, actor, destination FROM question_answers WHERE question_id = ?",
        )
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?;
        let actor = serde_json::to_string(actor)?;
        if let Some(existing) = existing {
            if existing != (answer.to_owned(), actor, destination.to_owned()) {
                return Err(StoreError::Conflict);
            }
        } else {
            let expired: bool =
                sqlx::query_scalar("SELECT expires_at <= ? FROM questions WHERE id = ?")
                    .bind(now())
                    .bind(id)
                    .fetch_one(&mut *tx)
                    .await?;
            if expired {
                save_state(&mut tx, &mut question, QuestionState::Expired).await?;
                self.commit_events(tx, [expired_event(id)]).await?;
                return Err(StoreError::Conflict);
            }
            sqlx::query(
                "INSERT INTO question_answers (question_id, answer, actor, answered_at, destination)
                 VALUES (?, ?, ?, ?, ?)",
            ).bind(id).bind(answer).bind(actor).bind(now()).bind(destination)
                .execute(&mut *tx).await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn pending_answers(&self, destination: &str) -> Result<Vec<String>> {
        Ok(sqlx::query_scalar(
            "SELECT q.id FROM questions q JOIN question_answers a ON a.question_id = q.id
             WHERE q.state = 'pending' AND a.destination = ? ORDER BY q.rowid",
        )
        .bind(destination)
        .fetch_all(&self.pool)
        .await?)
    }

    /// Serialize file appends with all other answer attempts for this database.
    pub async fn finish_answer<F>(&self, id: &str, destination: &str, append: F) -> Result<Question>
    where
        F: FnOnce(&Question, &str, &str) -> std::io::Result<()> + Send + 'static,
    {
        let mut tx = self.begin_write().await?;
        let mut question = get_question(&mut tx, id).await?;
        if question.state != QuestionState::Pending {
            return Err(StoreError::Conflict);
        }
        let (answer, actor, answered_at): (String, String, String) = sqlx::query_as(
            "SELECT answer, actor, answered_at FROM question_answers
             WHERE question_id = ? AND destination = ?",
        )
        .bind(id)
        .bind(destination)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(StoreError::Conflict)?;
        let actor: Actor = serde_json::from_str(&actor)?;
        let file_question = question.clone();
        let file_answer = answer.clone();
        tokio::task::spawn_blocking(move || append(&file_question, &file_answer, &answered_at))
            .await
            .map_err(std::io::Error::other)??;
        save_state(&mut tx, &mut question, QuestionState::Answered).await?;
        self.commit_events(
            tx,
            [Event::new(
                EventName::QuestionAnswered,
                &actor,
                [
                    ("question_id", json!(id)),
                    ("answer", json!(answer)),
                    ("by", json!(actor)),
                ],
            )],
        )
        .await?;
        Ok(question)
    }
}

pub(super) async fn insert_question(
    tx: &mut Transaction<'_, Sqlite>,
    draft: QuestionDraft,
    bridge_key: Option<&str>,
) -> Result<Option<(Question, Event)>> {
    if !matches!(
        draft.from.kind,
        ActorKind::Agent | ActorKind::Orchestrator | ActorKind::Workflow
    ) {
        return Err(StoreError::Invalid(
            "El actor no puede enviar preguntas".into(),
        ));
    }
    validate_line(&draft.from.id, 256)?;
    validate_line(&draft.from.name, 256)?;
    validate_line(&draft.text, 8_192)?;
    if draft.options.len() > 50 {
        return Err(StoreError::Invalid(
            "Demasiadas opciones de respuesta".into(),
        ));
    }
    for option in &draft.options {
        validate_line(option, 1_024)?;
    }
    if let Some(project_id) = &draft.project_id {
        let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM projects WHERE id = ?)")
            .bind(project_id)
            .fetch_one(&mut **tx)
            .await?;
        if !exists {
            return Err(StoreError::Invalid("El proyecto no existe".into()));
        }
    }
    let at = Utc::now();
    let question = Question {
        id: Uuid::new_v4().to_string(),
        from: draft.from,
        text: draft.text,
        options: draft.options,
        project_id: draft.project_id,
        state: QuestionState::Pending,
        asked_at: at.to_rfc3339_opts(SecondsFormat::Nanos, true),
        source: if bridge_key.is_some() {
            QuestionSource::Bridge
        } else {
            QuestionSource::Api
        },
    };
    let inserted = sqlx::query(
        "INSERT INTO questions (id, state, expires_at, document, bridge_key)
         VALUES (?, 'pending', ?, ?, ?) ON CONFLICT(bridge_key) DO NOTHING",
    )
    .bind(&question.id)
    .bind((at + TimeDelta::hours(1)).to_rfc3339_opts(SecondsFormat::Nanos, true))
    .bind(serde_json::to_string(&question)?)
    .bind(bridge_key)
    .execute(&mut **tx)
    .await?;
    if inserted.rows_affected() == 0 {
        return Ok(None);
    }
    let event = Event::new(
        EventName::QuestionReceived,
        &question.from,
        [("question", json!(question))],
    );
    Ok(Some((question, event)))
}

fn validate_line(text: &str, max: usize) -> Result<()> {
    if text.trim().is_empty() || text.len() > max || text.chars().any(char::is_control) {
        return Err(StoreError::Invalid(
            "Se requiere texto válido de una sola línea".into(),
        ));
    }
    Ok(())
}

async fn get_question(connection: &mut SqliteConnection, id: &str) -> Result<Question> {
    let row = sqlx::query_scalar::<_, String>("SELECT document FROM questions WHERE id = ?")
        .bind(id)
        .fetch_optional(connection)
        .await?
        .ok_or(StoreError::NotFound)?;
    Ok(serde_json::from_str(&row)?)
}

async fn save_state(
    connection: &mut SqliteConnection,
    question: &mut Question,
    state: QuestionState,
) -> Result<()> {
    question.state = state;
    sqlx::query("UPDATE questions SET state = ?, document = ? WHERE id = ?")
        .bind(enum_value(state)?)
        .bind(serde_json::to_string(question)?)
        .bind(&question.id)
        .execute(connection)
        .await?;
    Ok(())
}

fn expired_event(id: &str) -> Event {
    let actor = Actor {
        kind: ActorKind::System,
        id: "system:questions".into(),
        name: "Orbit".into(),
        simulated: false,
    };
    Event::new(
        EventName::QuestionExpired,
        &actor,
        [("question_id", json!(id))],
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn expires_once_and_refuses_late_answers() {
        let store = Store::memory().await.unwrap();
        let agent = Actor {
            id: "agent:test".into(),
            name: "Agente".into(),
            kind: ActorKind::Agent,
            simulated: false,
        };
        let question = store
            .create_question(QuestionDraft {
                from: agent,
                text: "¿Avanzo?".into(),
                options: vec![],
                project_id: None,
            })
            .await
            .unwrap();
        sqlx::query("UPDATE questions SET expires_at = ? WHERE id = ?")
            .bind("2000-01-01T00:00:00.000000000Z")
            .bind(&question.id)
            .execute(&store.pool)
            .await
            .unwrap();
        let person = Actor {
            id: "person:test".into(),
            name: "Persona".into(),
            kind: ActorKind::Person,
            simulated: false,
        };
        assert!(matches!(
            store
                .prepare_answer(&question.id, "Sí", &person, "test")
                .await,
            Err(StoreError::Conflict)
        ));
        assert_eq!(
            store.question(&question.id).await.unwrap().state,
            QuestionState::Expired
        );
        store.expire_questions().await.unwrap();
        assert_eq!(
            store
                .events(None)
                .await
                .unwrap()
                .iter()
                .filter(|event| event.name == EventName::QuestionExpired)
                .count(),
            1
        );
    }
}
