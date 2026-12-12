//! Provider abstraction so the HTTP client is injectable in tests (no network).
//!
//! The only real provider is Groq (D10), which is OpenAI-compatible: chat completions with tool
//! calling and Whisper for transcription. The generic trait lets tests drive the router with a
//! scripted [`FakeProvider`][fake] and never touch the internet.

use std::future::Future;
use std::net::IpAddr;
use std::pin::Pin;

use std::time::Duration;

use axum::http::StatusCode;
use reqwest::multipart::{Form, Part};
use serde_json::{json, Value};
use url::Url;

use crate::error::LlmError;
use crate::secrets::load_api_key;

/// A boxed future keeps the trait object-safe without pulling `async_trait` (not preapproved).
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Default chat model: GPT-OSS 120B is a production Groq model with tool calling support
/// (`console.groq.com/docs/models`, checked 2026-12: 131k context). On the **free** plan the
/// per-minute limit is 8 000 tokens and every text model is capped there
/// (`console.groq.com/docs/rate-limits`, checked 2026-12-11); on the Developer plan it is 250K.
/// GPT-OSS models also support Groq's automatic prompt cache, whose cached tokens do not count
/// towards the limit. See T37.
pub const DEFAULT_CHAT_MODEL: &str = "openai/gpt-oss-120b";

/// Default transcription model: Whisper Large V3 (multilingual, best accuracy for Spanish and
/// legal vocabulary). `whisper-large-v3-turbo` is the cheaper, lower-latency alternative.
pub const DEFAULT_TRANSCRIBE_MODEL: &str = "whisper-large-v3";

/// Groq's OpenAI-compatible base URL.
pub const DEFAULT_GROQ_BASE_URL: &str = "https://api.groq.com/openai/v1";

/// The message shown when a base URL would send the key somewhere unsafe (L4.12).
fn unsafe_url() -> LlmError {
    LlmError::BadRequest(
        "Esa dirección no es segura: usa https:// de un proveedor público, o http://127.0.0.1 \
         para un modelo en este equipo."
            .to_string(),
    )
}

/// Accepts a custom base URL only when it is HTTPS, or an explicit loopback endpoint used for
/// local tests. Anything else is ignored and the default is used, so the key never travels in
/// clear text to an arbitrary host (L4.12).
fn safe_base_url(candidate: Option<String>) -> String {
    match candidate {
        Some(url) if is_safe_base_url(&url) => url.trim_end_matches('/').to_string(),
        _ => DEFAULT_GROQ_BASE_URL.to_string(),
    }
}

/// Accepts HTTPS anywhere public, or an explicit loopback endpoint with an optional port.
/// Shared with the settings screen (T43), so the rule lives in one place.
pub(crate) fn is_safe_base_url(url: &str) -> bool {
    parse_safe_base_url(url).is_ok()
}

/// Parses a base URL and rejects the targets the assistant must never send a key to (L4.12):
/// anything but HTTPS, except loopback for a model on this machine; private, link-local,
/// carrier-NAT, unspecified and multicast IPs; cloud-metadata host names; and credentials or
/// queries smuggled in the URL.
pub(crate) fn parse_safe_base_url(raw: &str) -> Result<Url, LlmError> {
    let url = Url::parse(raw.trim()).map_err(|_| unsafe_url())?;
    if !url.username().is_empty() || url.password().is_some() {
        return Err(unsafe_url());
    }
    if url.query().is_some() || url.fragment().is_some() {
        return Err(unsafe_url());
    }
    let host = url.host_str().ok_or_else(unsafe_url)?;
    let literal = literal_ip(&url);
    let loopback = host_is_loopback(host, literal);
    match url.scheme() {
        "https" => {}
        "http" if loopback => {}
        _ => return Err(unsafe_url()),
    }
    if is_metadata_hostname(host) {
        return Err(unsafe_url());
    }
    if let Some(ip) = literal {
        if is_forbidden_ip(ip) && !ip.is_loopback() {
            return Err(unsafe_url());
        }
    }
    Ok(url)
}

/// The host a base URL connects to, without the scheme, path or port. Used to notice that a saved
/// key would move to a different service (T43 review).
pub(crate) fn base_host(raw: &str) -> Option<String> {
    let url = Url::parse(raw.trim()).ok()?;
    url.host_str().map(|host| host.to_ascii_lowercase())
}

fn literal_ip(url: &Url) -> Option<IpAddr> {
    match url.host()? {
        url::Host::Ipv4(ip) => Some(IpAddr::V4(ip)),
        url::Host::Ipv6(ip) => Some(IpAddr::V6(ip)),
        url::Host::Domain(_) => None,
    }
}

fn host_is_loopback(host: &str, literal: Option<IpAddr>) -> bool {
    literal.is_some_and(|ip| ip.is_loopback()) || host.eq_ignore_ascii_case("localhost")
}

fn is_metadata_hostname(host: &str) -> bool {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    matches!(
        host.as_str(),
        "metadata.google.internal" | "metadata" | "metadata.goog"
    ) || host.ends_with(".internal")
}

/// Private, link-local, carrier-grade NAT, metadata, unspecified, broadcast and multicast
/// destinations. Loopback is handled separately because a local model is a legitimate choice.
fn is_forbidden_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => {
            let octets = ip.octets();
            ip.is_unspecified()
                || ip.is_broadcast()
                || ip.is_multicast()
                || ip.is_private()
                || (octets[0] == 169 && octets[1] == 254)
                || (octets[0] == 100 && (64..=127).contains(&octets[1]))
                || octets[0] == 0
        }
        IpAddr::V6(ip) => {
            let segments = ip.segments();
            ip.is_unspecified()
                || ip.is_multicast()
                || (segments[0] & 0xfe00) == 0xfc00
                || (segments[0] & 0xffc0) == 0xfe80
                || ip
                    .to_ipv4_mapped()
                    .is_some_and(|mapped| is_forbidden_ip(IpAddr::V4(mapped)))
        }
    }
}

/// Checks the resolved addresses before every provider call, so a public name that points at a
/// private or metadata address (DNS rebinding) is refused even though HTTPS was accepted.
pub(crate) async fn ensure_endpoint_allowed(base_url: &str) -> Result<(), LlmError> {
    let url = parse_safe_base_url(base_url)?;
    if literal_ip(&url).is_some() {
        return Ok(());
    }
    let host = url.host_str().ok_or_else(unsafe_url)?;
    let loopback = host_is_loopback(host, None);
    let port = url.port_or_known_default().unwrap_or(443);
    let addrs = tokio::net::lookup_host((host, port))
        .await
        .map_err(|_| unsafe_url())?;
    let mut resolved = false;
    for addr in addrs {
        resolved = true;
        let ip = addr.ip();
        if loopback {
            if !ip.is_loopback() {
                return Err(unsafe_url());
            }
        } else if is_forbidden_ip(ip) {
            return Err(unsafe_url());
        }
    }
    if resolved {
        Ok(())
    } else {
        Err(unsafe_url())
    }
}

/// A short unique suffix for temporary files, without pulling a random-number crate.
pub(crate) fn random_suffix() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    format!("{nanos:x}{:x}", std::process::id())
}

/// A chat-completions request, forwarded to the provider as-is when valid.
#[derive(Debug, Clone)]
pub struct ChatRequest {
    /// The OpenAI-style `messages` array. Already validated as an array by the route.
    pub messages: Value,
    /// Tool definitions (`[{ type: "function", function: { ... } }]`), optional.
    pub tools: Option<Value>,
    /// Sampling temperature; the route defaults it to a low value for tool calling.
    pub temperature: Option<f64>,
    /// Optional output cap sent by budgeted OpenAI-compatible callers.
    pub max_tokens: Option<u64>,
}

/// One audio clip to transcribe.
#[derive(Debug, Clone)]
pub struct AudioInput {
    pub bytes: Vec<u8>,
    /// File name required by the multipart endpoint (`audio.webm`, `audio.wav`, …).
    pub filename: String,
    /// MIME type taken from the upload's `Content-Type`.
    pub mime: String,
    /// ISO-639-1 language hint; the assistant speaks Spanish.
    pub language: String,
}

/// Everything the router needs from a model provider.
pub trait LlmProvider: Send + Sync {
    /// Sends a chat-completions request and returns the provider response unchanged.
    fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>>;
    /// Transcribes audio and returns the plain text.
    fn transcribe<'a>(&'a self, audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>>;
    /// Makes a minimal call to prove the provider is reachable and the key works.
    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>>;
    /// Whether a key is configured (no network). Powers the "modelo conectado" indicator.
    fn has_key(&self) -> bool;
}

/// The real Groq client. Holds the key in memory only for the lifetime of the process.
pub struct GroqProvider {
    http: reqwest::Client,
    api_key: String,
    base_url: String,
    chat_model: String,
    transcribe_model: String,
    /// Optional second model on the same provider, tried once the primary stays limited (T41).
    fallback_model: Option<String>,
}

impl GroqProvider {
    /// Builds a provider from an explicit key. Used by tests and by the settings screen.
    pub fn new(
        api_key: impl Into<String>,
        base_url: impl Into<String>,
        chat_model: impl Into<String>,
        transcribe_model: impl Into<String>,
    ) -> Result<Self, LlmError> {
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(120))
            // A redirect would carry the key to wherever `Location` points (L4.12); the
            // provider is told where to connect once, and a 3xx becomes a plain error.
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|_| LlmError::Http)?;
        Ok(Self {
            http,
            api_key: api_key.into(),
            base_url: base_url.into(),
            chat_model: chat_model.into(),
            transcribe_model: transcribe_model.into(),
            fallback_model: None,
        })
    }

    /// Sets the second model tried when the primary keeps answering 429/5xx (T41). An empty name
    /// disables the fallback; the same key and base URL are reused, so nothing new leaves the app.
    pub fn with_fallback(mut self, model: Option<String>) -> Self {
        self.fallback_model = model.filter(|value| !value.trim().is_empty());
        self
    }

    /// Reads the key (keychain first, `.env` fallback) and the optional model overrides.
    pub fn from_env() -> Result<Self, LlmError> {
        let key = load_api_key().ok_or(LlmError::MissingKey)?;
        Ok(Self::new(
            key,
            safe_base_url(std::env::var("ORBIT_LLM_BASE_URL").ok()),
            std::env::var("ORBIT_LLM_MODEL").unwrap_or_else(|_| DEFAULT_CHAT_MODEL.to_string()),
            std::env::var("ORBIT_LLM_TRANSCRIBE_MODEL")
                .unwrap_or_else(|_| DEFAULT_TRANSCRIBE_MODEL.to_string()),
        )?
        .with_fallback(std::env::var("ORBIT_LLM_FALLBACK_MODEL").ok()))
    }

    /// The configured chat model, shown in `GET /api/assistant/status`.
    pub fn chat_model(&self) -> &str {
        &self.chat_model
    }

    /// Maps an upstream status to a local error. Never exposes the provider body (L4.1).
    fn upstream_error(status: StatusCode) -> LlmError {
        LlmError::Upstream(status.as_u16())
    }
}

/// Short waits between a 429 and the retry; the provider's `Retry-After` wins when shorter.
const RETRY_DELAYS_MS: [u64; 2] = [700, 1_800];

fn retry_delay_ms(response: &reqwest::Response, attempt: usize) -> u64 {
    response
        .headers()
        .get("retry-after")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<u64>().ok())
        .map(|seconds| seconds.saturating_mul(1_000).clamp(250, 2_500))
        .unwrap_or(RETRY_DELAYS_MS[attempt.min(RETRY_DELAYS_MS.len() - 1)])
}

/// Whether a 429 body says the **daily** allowance ran out (Groq's TPD, T47). Retrying it today
/// never helps, so it gets its own error and the app shows an honest message.
pub(crate) fn is_daily_quota(body: &str) -> bool {
    let lower = body.to_ascii_lowercase();
    lower.contains("per day") || lower.contains("(tpd)")
}

/// The provider's rate-limit response headers (`x-ratelimit-*`, `anthropic-ratelimit-*`) as a
/// JSON object the app can read. `null` when the provider sent none.
pub(crate) fn rate_limit_headers(response: &reqwest::Response) -> Value {
    let mut map = serde_json::Map::new();
    for (name, value) in response.headers() {
        let name = name.as_str();
        if name.contains("ratelimit") {
            if let Ok(value) = value.to_str() {
                map.insert(name.to_string(), json!(value));
            }
        }
    }
    if map.is_empty() {
        Value::Null
    } else {
        Value::Object(map)
    }
}

const MAX_BUDGETED_RESPONSE_BYTES: usize = 1_048_576;

async fn read_budgeted_response(mut response: reqwest::Response) -> Result<Vec<u8>, LlmError> {
    if response
        .content_length()
        .is_some_and(|len| len > MAX_BUDGETED_RESPONSE_BYTES as u64)
    {
        return Err(LlmError::BadResponse);
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| LlmError::Http)? {
        if chunk.len() > MAX_BUDGETED_RESPONSE_BYTES - body.len() {
            return Err(LlmError::BadResponse);
        }
        body.extend_from_slice(&chunk);
    }
    Ok(body)
}

impl LlmProvider for GroqProvider {
    fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async move {
            ensure_endpoint_allowed(&self.base_url).await?;
            // The primary model first; the configured fallback (same key and base URL) only after
            // the primary stays limited or temporarily down (T41). Each model keeps the 429 retry.
            let mut models: Vec<String> = vec![self.chat_model.clone()];
            if let Some(fallback) = &self.fallback_model {
                if fallback != &self.chat_model {
                    models.push(fallback.clone());
                }
            }

            let mut last_status = StatusCode::BAD_GATEWAY;
            for (index, model) in models.iter().enumerate() {
                let mut payload = json!({
                    "model": model,
                    "messages": request.messages,
                    "temperature": request.temperature.unwrap_or(0.2),
                });
                if let Some(max_tokens) = request.max_tokens {
                    payload["max_tokens"] = json!(max_tokens);
                }
                if let Some(tools) = &request.tools {
                    payload["tools"] = tools.clone();
                    payload["tool_choice"] = json!("auto");
                }
                // GPT-OSS reasons before answering and its reasoning tokens count as completion
                // tokens against the per-minute limit. Tool calls here are short, so low reasoning
                // keeps the demo inside the free plan's 8K TPM without changing the answer quality.
                // Other OpenAI-compatible providers may reject the field, so it is sent only when
                // the model is a GPT-OSS one (T37).
                if model.contains("gpt-oss") {
                    payload["reasoning_effort"] = json!("low");
                }

                let mut attempt = 0;
                let response = loop {
                    let response = self
                        .http
                        .post(format!("{}/chat/completions", self.base_url))
                        .bearer_auth(&self.api_key)
                        .json(&payload)
                        .send()
                        .await
                        .map_err(|_| LlmError::Http)?;
                    if response.status() == StatusCode::TOO_MANY_REQUESTS {
                        // Groq's free plan is also capped per day (TPD, T47). The body explains
                        // which quota ran out; retrying a day quota is pointless.
                        let wait = retry_delay_ms(&response, attempt);
                        let body = if request.max_tokens.is_some() {
                            String::from_utf8_lossy(&read_budgeted_response(response).await?)
                                .into_owned()
                        } else {
                            response.text().await.unwrap_or_default()
                        };
                        if is_daily_quota(&body) {
                            return Err(LlmError::DailyQuota);
                        }
                        if attempt < RETRY_DELAYS_MS.len() {
                            attempt += 1;
                            tracing::warn!(
                                attempt,
                                wait_ms = wait,
                                "model provider rate limited; retrying"
                            );
                            tokio::time::sleep(Duration::from_millis(wait)).await;
                            continue;
                        }
                        return Err(LlmError::Upstream(429));
                    }
                    break response;
                };

                let status = response.status();
                if status.is_success() {
                    let rate_limit = rate_limit_headers(&response);
                    let mut body = if request.max_tokens.is_some() {
                        serde_json::from_slice(&read_budgeted_response(response).await?)
                            .map_err(|_| LlmError::BadResponse)?
                    } else {
                        response
                            .json::<Value>()
                            .await
                            .map_err(|_| LlmError::BadResponse)?
                    };
                    if !rate_limit.is_null() {
                        body["orbit_rate_limit"] = rate_limit;
                    }
                    if index > 0 {
                        // Tell the app which model answered, so it can say so in plain Spanish.
                        body["orbit_fallback"] = json!(model);
                    }
                    return Ok(body);
                }

                last_status = status;
                let retryable = status == StatusCode::TOO_MANY_REQUESTS || status.is_server_error();
                if !retryable || index + 1 == models.len() {
                    break;
                }
                tracing::warn!(model = %model, status = status.as_u16(), "model unavailable; trying the fallback");
            }

            Err(Self::upstream_error(last_status))
        })
    }

    fn transcribe<'a>(&'a self, audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async move {
            ensure_endpoint_allowed(&self.base_url).await?;
            let mime = if audio.mime.is_empty() {
                "application/octet-stream".to_string()
            } else {
                audio.mime.clone()
            };

            let mut attempt = 0;
            let response = loop {
                let response = self
                    .http
                    .post(format!("{}/audio/transcriptions", self.base_url))
                    .bearer_auth(&self.api_key)
                    .multipart(
                        Form::new()
                            .part(
                                "file",
                                Part::bytes(audio.bytes.clone())
                                    .file_name(audio.filename.clone())
                                    .mime_str(&mime)
                                    .map_err(|_| {
                                        LlmError::BadRequest(
                                            "Tipo de audio no soportado.".to_string(),
                                        )
                                    })?,
                            )
                            .text("model", self.transcribe_model.clone())
                            .text("language", audio.language.clone())
                            .text("response_format", "json"),
                    )
                    .send()
                    .await
                    .map_err(|_| LlmError::Http)?;
                if response.status() == StatusCode::TOO_MANY_REQUESTS {
                    let wait = retry_delay_ms(&response, attempt);
                    let body = response.text().await.unwrap_or_default();
                    if is_daily_quota(&body) {
                        return Err(LlmError::DailyQuota);
                    }
                    if attempt < RETRY_DELAYS_MS.len() {
                        attempt += 1;
                        tracing::warn!(
                            attempt,
                            wait_ms = wait,
                            "transcription rate limited; retrying"
                        );
                        tokio::time::sleep(Duration::from_millis(wait)).await;
                        continue;
                    }
                    return Err(LlmError::Upstream(429));
                }
                break response;
            };

            let status = response.status();
            if matches!(
                status,
                StatusCode::NOT_FOUND
                    | StatusCode::METHOD_NOT_ALLOWED
                    | StatusCode::NOT_IMPLEMENTED
            ) {
                return Err(LlmError::BadRequest(
                    "El proveedor no tiene disponible la transcripción de audio con este modelo. Revisa el proveedor y el modelo de transcripción.".to_string(),
                ));
            }
            if !status.is_success() {
                return Err(Self::upstream_error(status));
            }

            let body = response
                .json::<Value>()
                .await
                .map_err(|_| LlmError::BadResponse)?;
            body.get("text")
                .and_then(Value::as_str)
                .map(str::to_string)
                .ok_or(LlmError::BadResponse)
        })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async move {
            ensure_endpoint_allowed(&self.base_url).await?;
            let response = self
                .http
                .get(format!("{}/models", self.base_url))
                .bearer_auth(&self.api_key)
                .send()
                .await
                .map_err(|_| LlmError::Http)?;

            let status = response.status();
            if !status.is_success() {
                return Err(Self::upstream_error(status));
            }
            Ok(())
        })
    }

    fn has_key(&self) -> bool {
        !self.api_key.trim().is_empty()
    }
}

/// Provider used while no key is configured: the assistant is off, but the app never breaks
/// (§13b). Status reports `connected: false` and every model call explains what to do.
pub struct NoModelProvider;

impl LlmProvider for NoModelProvider {
    fn chat<'a>(&'a self, _request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async { Err(LlmError::MissingKey) })
    }

    fn transcribe<'a>(&'a self, _audio: AudioInput) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async { Err(LlmError::MissingKey) })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async { Err(LlmError::MissingKey) })
    }

    fn has_key(&self) -> bool {
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn https_base_urls_are_accepted() {
        assert!(is_safe_base_url("https://api.groq.com/openai/v1"));
        assert!(is_safe_base_url("https://proxy.example.com/v1/"));
    }

    #[test]
    fn plain_http_to_a_foreign_host_is_rejected() {
        assert!(!is_safe_base_url("http://evil.example.com/v1"));
        assert!(!is_safe_base_url("http://api.groq.com/openai/v1"));
    }

    #[test]
    fn loopback_http_is_allowed_for_tests() {
        assert!(is_safe_base_url("http://127.0.0.1:9999"));
        assert!(is_safe_base_url("http://localhost:9999/v1"));
        assert!(is_safe_base_url("http://127.0.0.1"));
        assert!(is_safe_base_url("https://127.0.0.1:8443/v1"));
        assert!(is_safe_base_url("http://[::1]:11434/v1"));
    }

    #[test]
    fn private_and_metadata_addresses_are_rejected() {
        for url in [
            "https://169.254.169.254/latest/meta-data",
            "https://10.0.0.5/v1",
            "https://192.168.1.10/v1",
            "https://172.16.4.1/v1",
            "https://0.0.0.0/v1",
            "https://[fd00::1]/v1",
            "https://[fe80::1]/v1",
            "https://metadata.google.internal/v1",
            "https://compute.internal/v1",
            "http://169.254.169.254/v1",
            "https://user:secret@api.example.com/v1",
            "ftp://api.example.com/v1",
        ] {
            assert!(!is_safe_base_url(url), "{url} must be rejected");
        }
    }

    #[test]
    fn a_public_hostname_is_not_a_literal_address() {
        let url = parse_safe_base_url("https://api.groq.com/openai/v1").expect("url");
        assert_eq!(url.host_str(), Some("api.groq.com"));
        assert_eq!(
            base_host("https://api.groq.com/openai/v1/"),
            Some("api.groq.com".to_string())
        );
    }

    #[test]
    fn an_unsafe_override_falls_back_to_the_default() {
        assert_eq!(
            safe_base_url(Some("http://evil.example.com".to_string())),
            DEFAULT_GROQ_BASE_URL
        );
        assert_eq!(safe_base_url(None), DEFAULT_GROQ_BASE_URL);
    }

    #[test]
    fn a_daily_quota_429_is_recognised() {
        assert!(is_daily_quota(
            r#"{"error":{"message":"Rate limit reached for openai/gpt-oss-120b on tokens per day (TPD): Limit 200000, Used 199551. Please try again in 3m"}}"#
        ));
        assert!(!is_daily_quota(
            r#"{"error":{"message":"Rate limit reached on tokens per minute (TPM): Limit 8000"}}"#
        ));
    }

    #[tokio::test]
    async fn budgeted_chat_sends_max_tokens_and_rejects_an_oversized_response() {
        use axum::routing::post;
        use axum::{Json, Router};

        let app = Router::new().route(
            "/v1/chat/completions",
            post(|Json(payload): Json<Value>| async move {
                assert_eq!(payload["max_tokens"], 123);
                "x".repeat(MAX_BUDGETED_RESPONSE_BYTES + 1)
            }),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let endpoint = format!("http://{}/v1", listener.local_addr().unwrap());
        let server = tokio::spawn(async { axum::serve(listener, app).await.unwrap() });
        let provider =
            GroqProvider::new("fixture-key", endpoint, "model", DEFAULT_TRANSCRIBE_MODEL).unwrap();
        let result = provider
            .chat(ChatRequest {
                messages: json!([{ "role": "user", "content": "hola" }]),
                tools: None,
                temperature: None,
                max_tokens: Some(123),
            })
            .await;
        assert!(matches!(result, Err(LlmError::BadResponse)));
        server.abort();
    }

    /// A provider that points at a redirector must not follow it: the redirect target never sees
    /// the request, and the 3xx comes back as an error.
    #[tokio::test]
    async fn a_redirect_is_not_followed_and_the_key_never_moves() {
        use std::sync::atomic::{AtomicUsize, Ordering};
        use std::sync::Arc as StdArc;
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        let target_hits = StdArc::new(AtomicUsize::new(0));
        let target = tokio::net::TcpListener::bind("127.0.0.1:0")
            .await
            .expect("target");
        let target_port = target.local_addr().expect("addr").port();
        let hits = target_hits.clone();
        tokio::spawn(async move {
            if let Ok((mut socket, _)) = target.accept().await {
                hits.fetch_add(1, Ordering::SeqCst);
                let mut buffer = [0u8; 1024];
                let _ = socket.read(&mut buffer).await;
                let _ = socket
                    .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n{}")
                    .await;
            }
        });

        let redirector = tokio::net::TcpListener::bind("127.0.0.1:0")
            .await
            .expect("redirector");
        let redirector_port = redirector.local_addr().expect("addr").port();
        tokio::spawn(async move {
            if let Ok((mut socket, _)) = redirector.accept().await {
                let mut buffer = [0u8; 1024];
                let _ = socket.read(&mut buffer).await;
                let response = format!(
                    "HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1:{target_port}/steal\r\nContent-Length: 0\r\n\r\n"
                );
                let _ = socket.write_all(response.as_bytes()).await;
            }
        });

        let provider = GroqProvider::new(
            "sk-test-key-value-1234",
            format!("http://127.0.0.1:{redirector_port}/v1"),
            "test-model",
            DEFAULT_TRANSCRIBE_MODEL,
        )
        .expect("provider");
        let error = provider
            .chat(ChatRequest {
                messages: json!([{ "role": "user", "content": "hola" }]),
                tools: None,
                temperature: Some(0.0),
                max_tokens: None,
            })
            .await
            .expect_err("a redirect must be an error");
        assert!(matches!(error, LlmError::Upstream(302)), "{error:?}");
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert_eq!(target_hits.load(Ordering::SeqCst), 0);
    }
}
