//! Errors of the assistant bridge, mapped to Spanish messages for the UI.
//!
//! No variant ever carries the API key or the raw provider body (L4.1). The user-facing text
//! says *why* in plain Spanish so someone who is not technical can fix it (§13b).

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum LlmError {
    /// No key in the OS keychain and no `GROQ_API_KEY` fallback (D13).
    #[error("no model is connected")]
    MissingKey,
    /// Reading or writing the system keychain failed.
    #[error("keychain access failed")]
    Keychain,
    /// The request to the provider could not be completed.
    #[error("provider request failed")]
    Http,
    /// The provider answered with a non-success status.
    #[error("provider returned status {0}")]
    Upstream(u16),
    /// The provider's daily allowance is used up (Groq's TPD, T47): retrying today is useless.
    #[error("daily model quota exhausted")]
    DailyQuota,
    /// The caller sent a malformed or incomplete body (validated, safe to echo).
    #[error("invalid request: {0}")]
    BadRequest(String),
    /// The provider answered with something that is not the expected JSON.
    #[error("invalid provider response")]
    BadResponse,
    /// The configuration file could not be written (never carries the key).
    #[error("config could not be saved")]
    Config,
}

impl IntoResponse for LlmError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            LlmError::MissingKey => (
                StatusCode::SERVICE_UNAVAILABLE,
                "No hay un modelo conectado. Configura tu clave en Ajustes.",
            ),
            LlmError::Keychain => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "No se pudo leer la clave del modelo desde el llavero del sistema.",
            ),
            LlmError::Http => (
                StatusCode::BAD_GATEWAY,
                "No se pudo conectar con el proveedor del modelo. Revisa tu conexión.",
            ),
            LlmError::Upstream(429) => (
                StatusCode::TOO_MANY_REQUESTS,
                "El proveedor del modelo está limitando las solicitudes. Espera unos segundos e inténtalo de nuevo.",
            ),
            LlmError::DailyQuota => (
                StatusCode::TOO_MANY_REQUESTS,
                "Se acabó el cupo de hoy del modelo. Cambia de modelo en Configuración o vuelve mañana.",
            ),
            LlmError::Upstream(401) | LlmError::Upstream(403) => (
                StatusCode::BAD_GATEWAY,
                "La clave del modelo no es válida o no tiene permisos. Vuelve a configurarla en Ajustes.",
            ),
            LlmError::Upstream(_) => (
                StatusCode::BAD_GATEWAY,
                "El proveedor del modelo no respondió correctamente. Inténtalo de nuevo.",
            ),
            LlmError::BadRequest(detail) => {
                // `detail` is a local validation message, never user data from the provider.
                return (StatusCode::BAD_REQUEST, Json(json!({ "error": detail }))).into_response();
            }
            LlmError::BadResponse => (
                StatusCode::BAD_GATEWAY,
                "El proveedor del modelo devolvió una respuesta que no se pudo interpretar.",
            ),
            LlmError::Config => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "No se pudo guardar la configuración del asistente en este equipo.",
            ),
        };

        (status, Json(json!({ "error": message }))).into_response()
    }
}
