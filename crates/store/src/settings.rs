//! Persisted app settings (T31): one small JSON document per key.

use orbit_core::QuietHours;

use super::{Result, Store, StoreError};

/// The one row that holds the notification window shared by the Rust engine and the UI.
const QUIET_HOURS_KEY: &str = "quiet_hours";

/// Hours must be real local hours and the range must have a direction.
fn valid(hours: &QuietHours) -> bool {
    hours.start_hour <= 23 && hours.end_hour <= 23 && hours.start_hour != hours.end_hour
}

impl Store {
    /// The stored quiet hours. A missing, corrupt or out-of-range document falls back to the
    /// documented default (22:00–07:00, enabled) and logs, so the engine never fails a tick.
    pub async fn quiet_hours(&self) -> Result<QuietHours> {
        let document =
            sqlx::query_scalar::<_, String>("SELECT document FROM settings WHERE key = ?")
                .bind(QUIET_HOURS_KEY)
                .fetch_optional(&self.pool)
                .await?;
        let Some(document) = document else {
            return Ok(QuietHours::default());
        };
        match serde_json::from_str::<QuietHours>(&document) {
            Ok(hours) if valid(&hours) => Ok(hours),
            Ok(hours) => {
                tracing::warn!(
                    start_hour = hours.start_hour,
                    end_hour = hours.end_hour,
                    "Stored quiet hours are out of range; using the default"
                );
                Ok(QuietHours::default())
            }
            Err(error) => {
                tracing::warn!(%error, "Stored quiet hours are not valid JSON; using the default");
                Ok(QuietHours::default())
            }
        }
    }

    /// Validates and stores the window. Equal hours are rejected: the range would be ambiguous.
    pub async fn save_quiet_hours(&self, hours: QuietHours) -> Result<QuietHours> {
        if hours.start_hour > 23 || hours.end_hour > 23 {
            return Err(StoreError::Invalid(
                "La hora debe estar entre 0 y 23".into(),
            ));
        }
        if hours.start_hour == hours.end_hour {
            return Err(StoreError::Invalid(
                "La hora de inicio y la de fin no pueden ser iguales".into(),
            ));
        }
        sqlx::query(
            "INSERT INTO settings (key, document) VALUES (?, ?) \
             ON CONFLICT(key) DO UPDATE SET document = excluded.document",
        )
        .bind(QUIET_HOURS_KEY)
        .bind(serde_json::to_string(&hours)?)
        .execute(&self.pool)
        .await?;
        Ok(hours)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn write_raw(store: &Store, document: &str) {
        sqlx::query("INSERT INTO settings (key, document) VALUES (?, ?)")
            .bind(QUIET_HOURS_KEY)
            .bind(document)
            .execute(&store.pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn a_corrupt_document_falls_back_to_the_default() {
        let store = Store::memory().await.unwrap();
        write_raw(&store, "{not json").await;
        assert_eq!(store.quiet_hours().await.unwrap(), QuietHours::default());
    }

    #[tokio::test]
    async fn an_out_of_range_document_falls_back_to_the_default() {
        let store = Store::memory().await.unwrap();
        write_raw(
            &store,
            r#"{"enabled":true,"start_hour":25,"end_hour":7}"#,
        )
        .await;
        assert_eq!(store.quiet_hours().await.unwrap(), QuietHours::default());

        let store = Store::memory().await.unwrap();
        write_raw(&store, r#"{"enabled":true,"start_hour":9,"end_hour":9}"#).await;
        assert_eq!(store.quiet_hours().await.unwrap(), QuietHours::default());
    }
}
