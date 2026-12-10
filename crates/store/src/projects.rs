use events::Event;
use orbit_core::{EventName, Project, ProjectStatus};
use serde::Deserialize;
use serde_json::json;

use crate::{deserialize_rows, enum_value, Result, Store, StoreError};

#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProjectFilter {
    pub space_id: Option<String>,
    pub status: Option<ProjectStatus>,
}

impl Store {
    pub async fn projects(&self, filter: ProjectFilter) -> Result<Vec<Project>> {
        let rows = sqlx::query_scalar(
            "SELECT json_set(projects.document, '$.progress', COALESCE(
                 SUM(CASE WHEN items.status = 'done' THEN 100 ELSE 0 END) / NULLIF(COUNT(items.id), 0), 0),
                 '$.next_due_date', MIN(CASE WHEN items.status NOT IN ('done', 'cancelled')
                                            THEN items.due_date END))
             FROM projects LEFT JOIN items ON items.project_id = projects.id
             WHERE (?1 IS NULL OR projects.space_id = ?1)
             AND (?2 IS NULL OR projects.status = ?2)
             GROUP BY projects.id ORDER BY projects.rowid",
        )
        .bind(filter.space_id)
        .bind(filter.status.map(enum_value).transpose()?)
        .fetch_all(&self.pool)
        .await?;
        deserialize_rows(rows)
    }

    pub async fn insert_project(&self, project: &Project) -> Result<bool> {
        if project.name.trim().is_empty() {
            return Err(StoreError::Invalid(
                "El nombre del proyecto es obligatorio".into(),
            ));
        }
        let mut tx = self.begin_write().await?;
        let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM spaces WHERE id = ?)")
            .bind(&project.space_id)
            .fetch_one(&mut *tx)
            .await?;
        if !exists {
            return Err(StoreError::Invalid("El espacio no existe".into()));
        }
        let inserted = sqlx::query(
            "INSERT INTO projects (id, document) VALUES (?, ?) ON CONFLICT(id) DO NOTHING",
        )
        .bind(&project.id)
        .bind(serde_json::to_string(project)?)
        .execute(&mut *tx)
        .await?;
        if inserted.rows_affected() == 0 {
            return Ok(false);
        }
        self.commit_events(
            tx,
            [Event::new(
                EventName::ProjectCreated,
                &project.created_by,
                [("project", json!(project))],
            )],
        )
        .await?;
        Ok(true)
    }
}
