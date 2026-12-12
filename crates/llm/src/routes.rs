//! HTTP handlers and the local-only guard (L4.4).
//!
//! The four routes live under `/api/assistant/*` and are mounted by the host API. Every route
//! validates the local token, `Host` and `Origin` exactly like `crates/api` (L4.4), validates the
//! body before forwarding it, and never logs or returns the API key (L4.1).

use axum::body::Bytes;
use axum::extract::{Query, Request, State};
use axum::http::header::{CONTENT_TYPE, HOST, ORIGIN, RETRY_AFTER};
use axum::http::{HeaderMap, HeaderValue, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use std::time::Instant;

use crate::config::{Limits, ProviderConfig, ProviderKind};
use crate::error::LlmError;
use crate::limit::Bucket;
use crate::provider::{AudioInput, ChatRequest};
use crate::LlmState;

/// `Content-Type` used when the webview does not send one.
const DEFAULT_AUDIO_MIME: &str = "audio/webm";
/// ISO-639-1 language the assistant speaks.
const DEFAULT_LANGUAGE: &str = "es";
/// Hard cap for one audio upload (Groq free tier accepts up to 25 MB).
pub(crate) const MAX_AUDIO_BYTES: usize = 25 * 1024 * 1024;

/// Guard applied to every assistant route: token, `Host` and `Origin` (L4.4).
pub(crate) async fn guard(
    State(state): State<LlmState>,
    request: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let headers = request.headers();
    if !host_allowed(headers) || !origin_allowed(headers) {
        return Err(StatusCode::FORBIDDEN);
    }
    if !token_matches(headers, &state.token) {
        return Err(StatusCode::UNAUTHORIZED);
    }
    Ok(next.run(request).await)
}

/// Local rate limit of the assistant routes (H12): the webview holds the token that spends the
/// provider quota, so a loop must not be able to drain it. Runs after [`guard`], so an
/// unauthorised request never consumes the person's pace.
pub(crate) async fn limited(
    State(state): State<LlmState>,
    request: Request,
    next: Next,
) -> Response {
    let Some(bucket) = Bucket::for_path(request.uri().path()) else {
        return next.run(request).await;
    };
    match state.rate_limit().check(bucket, Instant::now()) {
        Ok(()) => next.run(request).await,
        Err(wait) => {
            let seconds = wait.as_secs().clamp(1, 60);
            let body = Json(json!({
                "error": format!(
                    "Demasiadas solicitudes seguidas al asistente. Espera {seconds} s y vuelve a intentarlo."
                )
            }));
            let mut response = (StatusCode::TOO_MANY_REQUESTS, body).into_response();
            response
                .headers_mut()
                .insert(RETRY_AFTER, HeaderValue::from(seconds));
            response
        }
    }
}

/// Rejects a `Host` that is not the local machine (L4.4).
fn host_allowed(headers: &HeaderMap) -> bool {
    match headers
        .get(HOST)
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
    {
        None => false,
        Some(host) => is_local_host(host),
    }
}

fn is_local_host(host: &str) -> bool {
    if host.eq_ignore_ascii_case("tauri://localhost") {
        return true;
    }
    let host = strip_port(host);
    matches!(host, "127.0.0.1" | "localhost" | "[::1]" | "::1")
}

/// Removes `:port` from `host[:port]`, keeping an IPv6 bracket group intact.
fn strip_port(host: &str) -> &str {
    if let Some(end) = host.find(']') {
        return &host[..=end];
    }
    match host.rsplit_once(':') {
        Some((left, right)) if right.chars().all(|c| c.is_ascii_digit()) && !right.is_empty() => {
            left
        }
        _ => host,
    }
}

/// Rejects an `Origin` from a browser tab that is not the local app (L4.4).
fn origin_allowed(headers: &HeaderMap) -> bool {
    match headers
        .get(ORIGIN)
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
    {
        None => true,
        Some(origin) => is_allowed_origin(origin),
    }
}

fn is_allowed_origin(origin: &str) -> bool {
    matches!(
        origin,
        "tauri://localhost" | "http://tauri.localhost" | "https://tauri.localhost"
    ) || origin == "http://localhost"
        || origin == "http://127.0.0.1"
        || loopback_origin_with_port(origin, "http://localhost:")
        || loopback_origin_with_port(origin, "http://127.0.0.1:")
}

/// Accepts `http://localhost:<port>` only when `<port>` is all digits and fits a `u16`.
fn loopback_origin_with_port(origin: &str, prefix: &str) -> bool {
    match origin.strip_prefix(prefix) {
        Some(port) if !port.is_empty() && port.chars().all(|c| c.is_ascii_digit()) => {
            port.parse::<u16>().is_ok()
        }
        _ => false,
    }
}

/// Constant-time token comparison so a timing side channel cannot reveal the token.
fn token_matches(headers: &HeaderMap, expected: &str) -> bool {
    // Defense in depth: an empty expected token must never match an absent header (L4.4).
    if expected.is_empty() {
        return false;
    }
    let got = headers
        .get("x-orbit-token")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    constant_time_eq(got.as_bytes(), expected.as_bytes())
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    let mut diff = 0u8;
    for (a, b) in left.iter().zip(right.iter()) {
        diff |= a ^ b;
    }
    diff == 0
}

/// `POST /api/assistant/chat` — validates the body and forwards it to the provider unchanged.
pub(crate) async fn chat(
    State(state): State<LlmState>,
    Json(body): Json<Value>,
) -> Result<Json<Value>, LlmError> {
    let messages = body
        .get("messages")
        .ok_or_else(|| LlmError::BadRequest("Falta el arreglo de mensajes.".to_string()))?;
    if !messages.is_array() {
        return Err(LlmError::BadRequest(
            "El campo 'messages' debe ser un arreglo.".to_string(),
        ));
    }
    if messages.as_array().is_some_and(Vec::is_empty) {
        return Err(LlmError::BadRequest(
            "El campo 'messages' no puede estar vacío.".to_string(),
        ));
    }

    let tools = match body.get("tools") {
        None | Some(Value::Null) => None,
        Some(Value::Array(tools)) if state.config().tool_calls && !tools.is_empty() => {
            Some(Value::Array(tools.clone()))
        }
        Some(Value::Array(_)) => None,
        Some(_) => {
            return Err(LlmError::BadRequest(
                "El campo 'tools' debe ser un arreglo.".to_string(),
            ))
        }
    };

    // The model is fixed by the server (see `GroqProvider`); a `model` field in the body is
    // ignored so the webview cannot pick a different model and spend the team's quota (L4.12).
    let temperature = body.get("temperature").and_then(Value::as_f64);

    let request = ChatRequest {
        messages: messages.clone(),
        tools,
        temperature,
        max_tokens: None,
    };

    let response = state.provider().chat(request).await?;
    Ok(Json(response))
}

#[derive(Debug, Deserialize)]
pub(crate) struct TranscribeQuery {
    /// ISO-639-1 hint; defaults to Spanish.
    language: Option<String>,
    /// Optional file name override; otherwise derived from the MIME type.
    filename: Option<String>,
}

/// `POST /api/assistant/transcribe` — raw audio body → `{ text }`.
pub(crate) async fn transcribe(
    State(state): State<LlmState>,
    Query(query): Query<TranscribeQuery>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Json<Value>, LlmError> {
    if body.is_empty() {
        return Err(LlmError::BadRequest("El audio está vacío.".to_string()));
    }
    if body.len() > MAX_AUDIO_BYTES {
        return Err(LlmError::BadRequest(
            "El audio supera el tamaño máximo de 25 MB.".to_string(),
        ));
    }

    let mime = headers
        .get(CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(DEFAULT_AUDIO_MIME)
        .to_string();

    let filename =
        sanitize_filename(query.filename.as_deref()).unwrap_or_else(|| filename_for(&mime));

    let audio = AudioInput {
        bytes: body.to_vec(),
        filename,
        mime,
        language: sanitize_language(query.language.as_deref()),
    };

    let text = state.provider().transcribe(audio).await?;
    Ok(Json(json!({ "text": text })))
}

/// Accepts only a short, safe file name; anything else falls back to the MIME-derived one (L4.2).
fn sanitize_filename(value: Option<&str>) -> Option<String> {
    let name = value?.trim();
    if name.is_empty() || name.len() > 64 || name == "." || name == ".." {
        return None;
    }
    if !name
        .chars()
        .all(|character| character.is_ascii_alphanumeric() || matches!(character, '.' | '_' | '-'))
    {
        return None;
    }
    Some(name.to_string())
}

/// Derives a file name the provider accepts from the upload MIME type.
fn filename_for(mime: &str) -> String {
    let base = mime.split(';').next().unwrap_or(mime).trim();
    let extension = match base {
        "audio/wav" | "audio/x-wav" | "audio/wave" => "wav",
        "audio/ogg" | "audio/opus" => "ogg",
        "audio/mp4" | "audio/m4a" | "audio/x-m4a" => "m4a",
        "audio/mpeg" | "audio/mp3" => "mp3",
        "audio/flac" => "flac",
        _ => "webm",
    };
    format!("audio.{extension}")
}

/// Keeps the language hint to a short alphabetic code, defaulting to Spanish.
fn sanitize_language(value: Option<&str>) -> String {
    match value {
        Some(raw)
            if (2..=10).contains(&raw.len())
                && raw.chars().all(|c| c.is_ascii_alphabetic() || c == '-') =>
        {
            raw.to_ascii_lowercase()
        }
        _ => DEFAULT_LANGUAGE.to_string(),
    }
}

/// `GET /api/assistant/status` — the indicator plus the pace limits and capabilities (§13b).
pub(crate) async fn status(State(state): State<LlmState>) -> Json<Value> {
    let config = state.config();
    let provider = state.provider();
    let has_key = provider.has_key();
    let mut view = config.public(has_key, state.key_hint(config.kind));
    view["connected"] = json!(has_key);
    view["model"] = json!(config.model);
    Json(view)
}

/// `POST /api/assistant/test` — proves the key and connection work and detects tool support.
///
/// The tool probe sends one trivial tool: a model that accepts tool definitions answers with
/// text (support = true); one that does not reject the request (support = false, T43). The result
/// is saved so the assistant can warn in plain Spanish instead of failing mid-run.
pub(crate) async fn test(State(state): State<LlmState>) -> Result<Json<Value>, LlmError> {
    let provider = state.provider();
    provider.probe().await?;

    let tools = json!([{
        "type": "function",
        "function": {
            "name": "orbit_noop",
            "description": "No la uses; solo comprueba si el modelo acepta herramientas.",
            "parameters": { "type": "object", "properties": {} }
        }
    }]);
    let probe = provider
        .chat(ChatRequest {
            messages: json!([{ "role": "user", "content": "Responde exactamente: ok" }]),
            tools: Some(tools),
            temperature: Some(0.0),
            max_tokens: None,
        })
        .await;
    // HUECO: tool support is inferred from the probe's status (400/422 = no tools). A provider
    // that accepts the definitions but silently ignores them is reported as supporting tools;
    // only a real tool round-trip would prove it.
    let tool_calls = match probe {
        Ok(_) => true,
        Err(LlmError::Upstream(400) | LlmError::Upstream(422)) => false,
        Err(error) => return Err(error),
    };

    let config = state.set_tool_calls(&provider, tool_calls)?;
    Ok(Json(json!({
        "connected": true,
        "model": config.model,
        "tool_calls": tool_calls,
    })))
}

/// What the settings screen saves. The key never travels here (it has its own route).
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ConfigBody {
    kind: String,
    base_url: String,
    model: String,
    #[serde(default)]
    fallback_model: Option<String>,
    #[serde(default)]
    requests_per_minute: Option<u32>,
    #[serde(default)]
    tokens_per_minute: Option<u32>,
}

/// `GET /api/assistant/config` — kind, URL, models and limits. Never the key.
pub(crate) async fn config_get(State(state): State<LlmState>) -> Json<Value> {
    let config = state.config();
    let has_key = state.provider().has_key();
    Json(config.public(has_key, state.key_hint(config.kind)))
}

/// `PUT /api/assistant/config` — validated save. Changing the model resets the tool-support
/// flag until the person tests the connection again.
pub(crate) async fn config_put(
    State(state): State<LlmState>,
    Json(body): Json<ConfigBody>,
) -> Result<Json<Value>, LlmError> {
    let kind = ProviderKind::parse(&body.kind).ok_or_else(|| {
        LlmError::BadRequest(
            "Elige uno de los proveedores disponibles: Groq, compatible con OpenAI o Anthropic."
                .to_string(),
        )
    })?;
    let previous = state.config();
    let limits = Limits {
        requests_per_minute: body
            .requests_per_minute
            .unwrap_or(previous.limits.requests_per_minute),
        tokens_per_minute: body
            .tokens_per_minute
            .unwrap_or(previous.limits.tokens_per_minute),
    };
    let config = ProviderConfig {
        kind,
        base_url: body.base_url.trim().trim_end_matches('/').to_string(),
        model: body.model.trim().to_string(),
        fallback_model: body
            .fallback_model
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty()),
        limits,
        tool_calls: if kind == previous.kind && body.model.trim() == previous.model {
            previous.tool_calls
        } else {
            true
        },
    };
    let saved = state.apply(config)?;
    let has_key = state.provider().has_key();
    Ok(Json(saved.public(has_key, state.key_hint(saved.kind))))
}

/// Body of `POST /api/assistant/key` — the only place a key arrives, and it goes to the keychain.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct KeyBody {
    key: String,
}

/// `POST /api/assistant/key` — stores the key in the OS keychain. It is never echoed back.
pub(crate) async fn key_save(
    State(state): State<LlmState>,
    Json(body): Json<KeyBody>,
) -> Result<Json<Value>, LlmError> {
    let config = state.save_key(&body.key)?;
    let has_key = state.provider().has_key();
    Ok(Json(config.public(has_key, state.key_hint(config.kind))))
}

/// `DELETE /api/assistant/key` — forgets the key of the current provider.
pub(crate) async fn key_delete(State(state): State<LlmState>) -> Result<Json<Value>, LlmError> {
    let config = state.forget_key()?;
    Ok(Json(config.public(false, None)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_ports_from_all_host_forms() {
        assert_eq!(strip_port("127.0.0.1:8765"), "127.0.0.1");
        assert_eq!(strip_port("localhost:1420"), "localhost");
        assert_eq!(strip_port("[::1]:8765"), "[::1]");
        assert_eq!(strip_port("127.0.0.1"), "127.0.0.1");
    }

    #[test]
    fn only_local_hosts_pass() {
        assert!(is_local_host("127.0.0.1:8765"));
        assert!(is_local_host("localhost:8765"));
        assert!(is_local_host("tauri://localhost"));
        assert!(!is_local_host("evil.example.com"));
        assert!(!is_local_host("10.0.0.1:8765"));
    }

    #[test]
    fn only_local_origins_pass() {
        assert!(is_allowed_origin("tauri://localhost"));
        assert!(is_allowed_origin("http://localhost:1420"));
        assert!(is_allowed_origin("https://tauri.localhost"));
        assert!(!is_allowed_origin("https://evil.example.com"));
    }

    #[test]
    fn origins_require_a_numeric_port() {
        assert!(is_allowed_origin("http://localhost:1420"));
        assert!(is_allowed_origin("http://127.0.0.1:8765"));
        assert!(!is_allowed_origin("http://localhost:abc"));
        assert!(!is_allowed_origin("http://localhost:"));
        assert!(!is_allowed_origin("http://localhost:99999"));
        assert!(!is_allowed_origin("http://localhost:1420.evil"));
    }

    #[test]
    fn token_comparison_is_exact() {
        assert!(constant_time_eq(b"abc", b"abc"));
        assert!(!constant_time_eq(b"abc", b"abd"));
        assert!(!constant_time_eq(b"abc", b"abcd"));
    }

    #[test]
    fn an_empty_expected_token_never_matches() {
        use axum::http::HeaderValue;

        let mut headers = HeaderMap::new();
        assert!(!token_matches(&headers, ""));
        headers.insert("x-orbit-token", HeaderValue::from_static(""));
        assert!(!token_matches(&headers, ""));
    }

    #[test]
    fn filenames_are_sanitized() {
        assert_eq!(
            sanitize_filename(Some("clip.wav")),
            Some("clip.wav".to_string())
        );
        assert_eq!(sanitize_filename(Some("../../etc/passwd")), None);
        assert_eq!(sanitize_filename(Some("a b.wav")), None);
        assert_eq!(sanitize_filename(Some("..")), None);
        assert_eq!(sanitize_filename(None), None);
    }

    #[test]
    fn language_is_sanitized() {
        assert_eq!(sanitize_language(Some("ES")), "es");
        assert_eq!(sanitize_language(Some("e")), "es");
        assert_eq!(sanitize_language(Some("fr")), "fr");
        assert_eq!(sanitize_language(None), "es");
        assert_eq!(sanitize_language(Some("<script>")), "es");
    }
}
