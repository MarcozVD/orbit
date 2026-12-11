//! Anthropic Messages API adapter (T43).
//!
//! The person can connect Claude as their model. Anthropic does not speak OpenAI's
//! `/chat/completions`, so this adapter translates in both directions:
//!
//! - OpenAI-style `messages` (with `tool_calls` and `tool` results) → Anthropic `messages` with
//!   `tool_use` / `tool_result` content blocks, and the system prompt hoisted to its own field.
//! - OpenAI-style tool definitions → Anthropic `tools` (`input_schema`).
//! - Anthropic `content` blocks → an OpenAI-shaped `choices[0].message`, so the app's loop does
//!   not need a second code path.
//!
//! The key lives only here, in memory, for the lifetime of the request (L4.12). Errors never
//! carry it. Audio transcription is not part of this API: `transcribe` explains that in Spanish.

use std::time::Duration;

use axum::http::StatusCode;
use serde_json::{json, Value};

use crate::error::LlmError;
use crate::provider::{BoxFuture, ChatRequest, LlmProvider};

/// Pinned version required by Anthropic (`docs.anthropic.com`, checked 2026-12).
const ANTHROPIC_VERSION: &str = "2023-06-01";
/// Output cap. Tool calls are short; this keeps a runaway answer from billing a fortune.
const MAX_TOKENS: u32 = 4_096;
/// Retry waits shared with the OpenAI-compatible client (T41).
const RETRY_DELAYS_MS: [u64; 5] = [800, 1_800, 4_000, 8_000, 12_000];

/// Client for `POST {base}/messages`.
pub struct AnthropicProvider {
    http: reqwest::Client,
    api_key: String,
    base_url: String,
    model: String,
    fallback_model: Option<String>,
}

impl AnthropicProvider {
    /// Builds the client. `base_url` must be safe (validated by the caller).
    pub fn new(
        api_key: impl Into<String>,
        base_url: impl Into<String>,
        model: impl Into<String>,
        fallback_model: Option<String>,
    ) -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(120))
            // A redirect would forward `x-api-key` to another host (L4.12).
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .unwrap_or_default();
        Self {
            http,
            api_key: api_key.into(),
            base_url: base_url.into().trim_end_matches('/').to_string(),
            model: model.into(),
            fallback_model: fallback_model.filter(|value| !value.trim().is_empty()),
        }
    }

    fn models(&self) -> Vec<&str> {
        let mut models = vec![self.model.as_str()];
        if let Some(fallback) = self.fallback_model.as_deref() {
            if fallback != self.model {
                models.push(fallback);
            }
        }
        models
    }

    fn request_body(&self, model: &str, request: &ChatRequest) -> Value {
        let (system, messages) = anthropic_messages(
            request
                .messages
                .as_array()
                .map(Vec::as_slice)
                .unwrap_or(&[]),
        );
        let mut body = json!({
            "model": model,
            "max_tokens": MAX_TOKENS,
            "messages": messages,
            "temperature": request.temperature.unwrap_or(0.2),
        });
        if let Some(system) = system {
            body["system"] = json!(system);
        }
        if let Some(tools) = &request.tools {
            if let Some(tools) = anthropic_tools(tools) {
                body["tools"] = tools;
                body["tool_choice"] = json!({ "type": "auto" });
            }
        }
        body
    }

    async fn send(&self, body: Value) -> Result<Value, LlmError> {
        crate::provider::ensure_endpoint_allowed(&self.base_url).await?;
        let mut attempt = 0;
        let response = loop {
            let response = self
                .http
                .post(format!("{}/messages", self.base_url))
                .header("x-api-key", &self.api_key)
                .header("anthropic-version", ANTHROPIC_VERSION)
                .json(&body)
                .send()
                .await
                .map_err(|_| LlmError::Http)?;
            if response.status() == StatusCode::TOO_MANY_REQUESTS && attempt < RETRY_DELAYS_MS.len()
            {
                let wait = retry_delay_ms(&response, attempt);
                attempt += 1;
                tracing::warn!(attempt, wait_ms = wait, "Anthropic rate limited; retrying");
                tokio::time::sleep(Duration::from_millis(wait)).await;
                continue;
            }
            break response;
        };

        let status = response.status();
        if !status.is_success() {
            return Err(LlmError::Upstream(status.as_u16()));
        }
        let body = response
            .json::<Value>()
            .await
            .map_err(|_| LlmError::BadResponse)?;
        anthropic_response(&body)
    }
}

/// Uses `retry-after` when the provider sends it, otherwise exponential-ish backoff.
fn retry_delay_ms(response: &reqwest::Response, attempt: usize) -> u64 {
    response
        .headers()
        .get("retry-after")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.trim().parse::<u64>().ok())
        .map(|seconds| seconds.saturating_mul(1_000))
        .unwrap_or(RETRY_DELAYS_MS[attempt.min(RETRY_DELAYS_MS.len() - 1)])
}

impl LlmProvider for AnthropicProvider {
    fn chat<'a>(&'a self, request: ChatRequest) -> BoxFuture<'a, Result<Value, LlmError>> {
        Box::pin(async move {
            let models = self.models();
            let mut last_error = LlmError::BadResponse;
            for (index, model) in models.iter().enumerate() {
                let body = self.request_body(model, &request);
                match self.send(body).await {
                    Ok(mut answer) => {
                        if index > 0 {
                            // Same signal the OpenAI-compatible client uses (T41).
                            answer["orbit_fallback"] = json!(model);
                        }
                        return Ok(answer);
                    }
                    Err(
                        error @ (LlmError::Upstream(429)
                        | LlmError::Upstream(500)
                        | LlmError::Upstream(502)
                        | LlmError::Upstream(503)),
                    ) => {
                        last_error = error;
                        if index + 1 < models.len() {
                            tracing::warn!(model = %model, "Anthropic unavailable; trying the fallback");
                        }
                    }
                    Err(error) => return Err(error),
                }
            }
            Err(last_error)
        })
    }

    fn transcribe<'a>(
        &'a self,
        _audio: crate::provider::AudioInput,
    ) -> BoxFuture<'a, Result<String, LlmError>> {
        Box::pin(async {
            Err(LlmError::BadRequest(
                "Claude no transcribe audio. Conecta Groq (o un modelo compatible que ofrezca Whisper) para dictar y hablar; el texto y las herramientas siguen funcionando."
                    .to_string(),
            ))
        })
    }

    fn probe<'a>(&'a self) -> BoxFuture<'a, Result<(), LlmError>> {
        Box::pin(async move {
            let body = json!({
                "model": self.model,
                "max_tokens": 8,
                "messages": [{ "role": "user", "content": "Responde solo: ok" }],
            });
            self.send(body).await.map(|_| ())
        })
    }

    fn has_key(&self) -> bool {
        !self.api_key.trim().is_empty()
    }
}

/// Translates OpenAI-style messages into Anthropic's `system` + `messages`.
///
/// Tool results become `tool_result` blocks in a user message; `tool_calls` become `tool_use`
/// blocks in an assistant message. Consecutive messages with the same role are merged because
/// Anthropic expects alternating turns.
pub fn anthropic_messages(messages: &[Value]) -> (Option<String>, Vec<Value>) {
    let mut system: Vec<String> = Vec::new();
    let mut turns: Vec<(String, Vec<Value>)> = Vec::new();

    for message in messages {
        let role = message
            .get("role")
            .and_then(Value::as_str)
            .unwrap_or("user");
        if role == "system" {
            if let Some(text) = content_text(message.get("content")) {
                if !text.is_empty() {
                    system.push(text);
                }
            }
            continue;
        }

        let (role, blocks) = if role == "tool" {
            let id = message
                .get("tool_call_id")
                .and_then(Value::as_str)
                .unwrap_or("");
            let text = content_text(message.get("content")).unwrap_or_default();
            (
                "user".to_string(),
                vec![json!({
                    "type": "tool_result",
                    "tool_use_id": id,
                    "content": text,
                })],
            )
        } else if role == "assistant" {
            let mut blocks = Vec::new();
            if let Some(text) = content_text(message.get("content")) {
                if !text.is_empty() {
                    blocks.push(json!({ "type": "text", "text": text }));
                }
            }
            if let Some(calls) = message.get("tool_calls").and_then(Value::as_array) {
                for call in calls {
                    let function = call.get("function").cloned().unwrap_or(Value::Null);
                    let arguments = function
                        .get("arguments")
                        .and_then(Value::as_str)
                        .and_then(|text| serde_json::from_str::<Value>(text).ok())
                        .unwrap_or_else(|| json!({}));
                    blocks.push(json!({
                        "type": "tool_use",
                        "id": call.get("id").and_then(Value::as_str).unwrap_or("tool"),
                        "name": function.get("name").and_then(Value::as_str).unwrap_or("tool"),
                        "input": arguments,
                    }));
                }
            }
            if blocks.is_empty() {
                continue;
            }
            ("assistant".to_string(), blocks)
        } else {
            ("user".to_string(), content_blocks(message.get("content")))
        };

        if let Some(last) = turns.last_mut() {
            if last.0 == role {
                last.1.extend(blocks);
                continue;
            }
        }
        turns.push((role, blocks));
    }

    let messages = turns
        .into_iter()
        .map(|(role, content)| json!({ "role": role, "content": content }))
        .collect();
    let system = if system.is_empty() {
        None
    } else {
        Some(system.join("\n\n"))
    };
    (system, messages)
}

/// Text of an OpenAI `content` (string or array of parts). Empty when there is none.
fn content_text(content: Option<&Value>) -> Option<String> {
    match content? {
        Value::String(text) => Some(text.clone()),
        Value::Array(parts) => {
            let text: String = parts
                .iter()
                .filter_map(|part| {
                    part.get("text")
                        .and_then(Value::as_str)
                        .or_else(|| part.as_str())
                })
                .collect::<Vec<_>>()
                .join("\n");
            Some(text)
        }
        _ => None,
    }
}

/// Content blocks for an Anthropic message.
fn content_blocks(content: Option<&Value>) -> Vec<Value> {
    match content {
        Some(Value::String(text)) if !text.is_empty() => {
            vec![json!({ "type": "text", "text": text })]
        }
        Some(Value::Array(parts)) => parts
            .iter()
            .filter_map(|part| {
                part.get("text")
                    .and_then(Value::as_str)
                    .map(|text| json!({ "type": "text", "text": text }))
            })
            .collect(),
        Some(Value::String(_)) | None => vec![json!({ "type": "text", "text": " " })],
        _ => vec![json!({ "type": "text", "text": " " })],
    }
}

/// OpenAI tool definitions → Anthropic `tools`. `None` when there is nothing usable.
pub fn anthropic_tools(tools: &Value) -> Option<Value> {
    let array = tools.as_array()?;
    let tools: Vec<Value> = array
        .iter()
        .filter_map(|tool| {
            let function = tool.get("function")?;
            let name = function.get("name").and_then(Value::as_str)?;
            let description = function
                .get("description")
                .and_then(Value::as_str)
                .unwrap_or("");
            let schema = function
                .get("parameters")
                .cloned()
                .unwrap_or_else(|| json!({ "type": "object", "properties": {} }));
            Some(json!({
                "name": name,
                "description": description,
                "input_schema": schema,
            }))
        })
        .collect();
    if tools.is_empty() {
        None
    } else {
        Some(Value::Array(tools))
    }
}

/// Anthropic response → the OpenAI envelope the app already validates.
pub fn anthropic_response(body: &Value) -> Result<Value, LlmError> {
    let blocks = body
        .get("content")
        .and_then(Value::as_array)
        .ok_or(LlmError::BadResponse)?;

    let mut text = String::new();
    let mut tool_calls = Vec::new();
    for block in blocks {
        match block.get("type").and_then(Value::as_str) {
            Some("text") => {
                if let Some(part) = block.get("text").and_then(Value::as_str) {
                    if !text.is_empty() {
                        text.push('\n');
                    }
                    text.push_str(part);
                }
            }
            Some("tool_use") => {
                let name = block.get("name").and_then(Value::as_str).unwrap_or("tool");
                let input = block.get("input").cloned().unwrap_or_else(|| json!({}));
                tool_calls.push(json!({
                    "id": block.get("id").and_then(Value::as_str).unwrap_or("tool"),
                    "type": "function",
                    "function": {
                        "name": name,
                        "arguments": input.to_string(),
                    }
                }));
            }
            _ => {}
        }
    }

    let mut message = json!({
        "role": "assistant",
        "content": if text.is_empty() { Value::Null } else { json!(text) },
    });
    if !tool_calls.is_empty() {
        message["tool_calls"] = Value::Array(tool_calls);
    }
    let finish = body
        .get("stop_reason")
        .and_then(Value::as_str)
        .unwrap_or("stop_reason");

    Ok(json!({
        "choices": [{
            "message": message,
            "finish_reason": finish,
        }]
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tool(name: &str) -> Value {
        json!({
            "type": "function",
            "function": {
                "name": name,
                "description": "hace algo",
                "parameters": { "type": "object", "properties": { "x": { "type": "string" } } }
            }
        })
    }

    #[test]
    fn the_system_prompt_is_hoisted_and_turns_alternate() {
        let messages = vec![
            json!({ "role": "system", "content": "eres Orbit" }),
            json!({ "role": "user", "content": "hola" }),
            json!({ "role": "user", "content": "otra cosa" }),
            json!({ "role": "assistant", "content": null, "tool_calls": [{
                "id": "call_1", "type": "function",
                "function": { "name": "navigate", "arguments": "{\"section\":\"calendar\"}" }
            }] }),
            json!({ "role": "tool", "tool_call_id": "call_1", "content": "ok" }),
        ];
        let (system, turns) = anthropic_messages(&messages);
        assert_eq!(system.as_deref(), Some("eres Orbit"));
        assert_eq!(turns.len(), 3);
        assert_eq!(turns[0]["role"], "user");
        assert_eq!(turns[0]["content"].as_array().unwrap().len(), 2);
        assert_eq!(turns[1]["role"], "assistant");
        assert_eq!(turns[1]["content"][0]["type"], "tool_use");
        assert_eq!(turns[1]["content"][0]["input"]["section"], "calendar");
        assert_eq!(turns[2]["role"], "user");
        assert_eq!(turns[2]["content"][0]["type"], "tool_result");
        assert_eq!(turns[2]["content"][0]["tool_use_id"], "call_1");
    }

    #[test]
    fn tools_are_translated_with_their_schema() {
        let tools = anthropic_tools(&json!([tool("navigate")])).expect("tools");
        assert_eq!(tools[0]["name"], "navigate");
        assert_eq!(tools[0]["input_schema"]["type"], "object");
        assert!(tools[0].get("function").is_none());
    }

    #[test]
    fn an_empty_tool_list_is_none() {
        assert!(anthropic_tools(&json!([])).is_none());
    }

    #[test]
    fn a_text_answer_becomes_an_openai_choice() {
        let answer = anthropic_response(&json!({
            "content": [{ "type": "text", "text": "listo" }],
            "stop_reason": "end_turn"
        }))
        .expect("answer");
        assert_eq!(answer["choices"][0]["message"]["content"], "listo");
        assert!(answer["choices"][0]["message"].get("tool_calls").is_none());
    }

    #[test]
    fn a_tool_use_becomes_a_tool_call_with_json_arguments() {
        let answer = anthropic_response(&json!({
            "content": [{ "type": "tool_use", "id": "toolu_1", "name": "navigate", "input": { "section": "agents" } }],
            "stop_reason": "tool_use"
        }))
        .expect("answer");
        let call = &answer["choices"][0]["message"]["tool_calls"][0];
        assert_eq!(call["id"], "toolu_1");
        assert_eq!(call["function"]["name"], "navigate");
        assert_eq!(call["function"]["arguments"], "{\"section\":\"agents\"}");
    }

    #[test]
    fn a_malformed_answer_is_a_clear_error() {
        assert!(anthropic_response(&json!({ "nope": true })).is_err());
    }
}
