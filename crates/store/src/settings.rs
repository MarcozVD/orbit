//! Persisted app settings (T31): one small JSON document per key.

use orbit_core::QuietHours;

use super::{Result, Store, StoreError};

/// The one row that holds the notification window shared by the Rust engine and the UI.
const QUIET_HOURS_KEY: &str = "quiet_hours";

impl Store {
    /// The stored quiet hours, or the documented default (22:00–07:00, enabled) on a fresh store.
    pub async fn quiet_hours(&self) -> Result<QuietHours> {
        let document =
            sqlx::query_scalar::<_, String>("SELECT document FROM settings WHERE key = ?")
                .bind(QUIET_HOURS_KEY)
                .fetch_optional(&self.pool)
                .await?;
        match document {
            Some(document) => Ok(serde_json::from_str(&document)?),
            None => Ok(QuietHours::default()),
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
