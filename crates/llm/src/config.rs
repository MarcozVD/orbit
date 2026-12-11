//! The model the person connected (T43).
//!
//! Three kinds are supported: Groq (the default), any OpenAI-compatible endpoint (OpenRouter,
//! TokenRouter, LM Studio, Ollama…) and Anthropic. Only **what is not secret** lives here: kind,
//! base URL, model names and the pace limits. The API key never touches this file, the database
//! or the logs; it lives in the OS keychain (`secrets.rs`, L4.12).
//!
//! The file is small JSON at the OS config directory (`%APPDATA%\orbit\llm.json` on Windows), or
//! `ORBIT_LLM_CONFIG` when set (tests, portable installs). Writes are atomic: a temporary file
//! next to it is renamed, so a crash never leaves half a config.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::error::LlmError;

/// Which family of API the endpoint speaks.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProviderKind {
    /// Groq: OpenAI-compatible chat with tools plus Whisper.
    Groq,
    /// Anything OpenAI-compatible (OpenRouter, TokenRouter, LM Studio, Ollama…).
    ///
    /// The canonical spelling is `openai`, the one the app and `as_str` use; `snake_case` would
    /// write `open_ai`. Both are accepted when the file is read, so a hand-written config never
    /// silently falls back to Groq (T47).
    #[serde(
        rename = "openai",
        alias = "open_ai",
        alias = "openai_compatible",
        alias = "compatible"
    )]
    OpenAi,
    /// Anthropic's Messages API (no audio transcription).
    Anthropic,
}

impl ProviderKind {
    /// Key used in the payloads of the app and the settings file.
    pub fn as_str(self) -> &'static str {
        match self {
            ProviderKind::Groq => "groq",
            ProviderKind::OpenAi => "openai",
            ProviderKind::Anthropic => "anthropic",
        }
    }

    /// Parses the value the settings screen sends; `None` when it is not one of the three.
    pub fn parse(value: &str) -> Option<Self> {
        match value.trim().to_ascii_lowercase().as_str() {
            "groq" => Some(ProviderKind::Groq),
            "openai" | "openai_compatible" | "compatible" => Some(ProviderKind::OpenAi),
            "anthropic" => Some(ProviderKind::Anthropic),
            _ => None,
        }
    }

    /// Default base URL of the family.
    pub fn default_base_url(self) -> &'static str {
        match self {
            ProviderKind::Groq => "https://api.groq.com/openai/v1",
            ProviderKind::OpenAi => "https://api.openai.com/v1",
            ProviderKind::Anthropic => "https://api.anthropic.com/v1",
        }
    }

    /// Default chat model, verified against the provider's docs (2026-12).
    pub fn default_model(self) -> &'static str {
        match self {
            ProviderKind::Groq => "openai/gpt-oss-120b",
            ProviderKind::OpenAi => "gpt-4.1-mini",
            ProviderKind::Anthropic => "claude-sonnet-4-5",
        }
    }

    /// Whether this family can transcribe audio. Only OpenAI-compatible endpoints expose
    /// `/audio/transcriptions`; Anthropic does not, and the UI says so instead of failing.
    pub fn transcribes(self) -> bool {
        !matches!(self, ProviderKind::Anthropic)
    }
}

/// Requests and tokens allowed per minute, used by the app's queue (T41/T43).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Limits {
    pub requests_per_minute: u32,
    pub tokens_per_minute: u32,
}

impl Default for Limits {
    /// Medidos de Groq gratis (T37/T41): 1 000 peticiones y 8 000 tokens por minuto.
    fn default() -> Self {
        Self {
            requests_per_minute: 1_000,
            tokens_per_minute: 8_000,
        }
    }
}

impl Limits {
    /// Rejects nonsense values so a typo cannot stop the assistant forever.
    pub fn validate(&self) -> Result<(), LlmError> {
        if self.requests_per_minute == 0 || self.requests_per_minute > 100_000 {
            return Err(LlmError::BadRequest(
                "El límite de peticiones por minuto debe estar entre 1 y 100 000.".to_string(),
            ));
        }
        if self.tokens_per_minute < 256 || self.tokens_per_minute > 10_000_000 {
            return Err(LlmError::BadRequest(
                "El límite de tokens por minuto debe estar entre 256 y 10 000 000.".to_string(),
            ));
        }
        Ok(())
    }
}

/// The saved configuration (never the key).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProviderConfig {
    pub kind: ProviderKind,
    pub base_url: String,
    pub model: String,
    /// Second model tried when the primary stays limited (T41); `None` disables it.
    #[serde(default)]
    pub fallback_model: Option<String>,
    #[serde(default)]
    pub limits: Limits,
    /// Result of the last connection test: `false` when the model ignored the tool definitions.
    #[serde(default = "default_tool_calls")]
    pub tool_calls: bool,
}

fn default_tool_calls() -> bool {
    true
}

impl Default for ProviderConfig {
    fn default() -> Self {
        Self {
            kind: ProviderKind::Groq,
            base_url: ProviderKind::Groq.default_base_url().to_string(),
            model: ProviderKind::Groq.default_model().to_string(),
            fallback_model: None,
            limits: Limits::default(),
            tool_calls: true,
        }
    }
}

impl ProviderConfig {
    /// Keeps the defaults consistent with the kind: a new provider starts from its own URL and
    /// model, never from the previous one.
    pub fn for_kind(kind: ProviderKind) -> Self {
        Self {
            kind,
            base_url: kind.default_base_url().to_string(),
            model: kind.default_model().to_string(),
            ..Self::default()
        }
    }

    /// Validates everything a person can type. Base URLs follow the same rule as the environment
    /// override: HTTPS or an explicit loopback endpoint, so the key never travels in clear text
    /// to an arbitrary host (L4.12).
    pub fn validate(&self) -> Result<(), LlmError> {
        if !crate::provider::is_safe_base_url(&self.base_url) {
            return Err(LlmError::BadRequest(
                "La dirección debe empezar por https:// (o ser http://127.0.0.1 para un modelo en este equipo).".to_string(),
            ));
        }
        let model = self.model.trim();
        if model.is_empty() || model.len() > 120 {
            return Err(LlmError::BadRequest(
                "Escribe el nombre del modelo que quieres usar.".to_string(),
            ));
        }
        if self
            .fallback_model
            .as_deref()
            .is_some_and(|value| value.len() > 120)
        {
            return Err(LlmError::BadRequest(
                "El nombre del modelo de respaldo es demasiado largo.".to_string(),
            ));
        }
        self.limits.validate()
    }

    /// Everything the app needs to render the settings screen, without the key.
    pub fn public(&self, has_key: bool, key_hint: Option<String>) -> serde_json::Value {
        serde_json::json!({
            "kind": self.kind.as_str(),
            "base_url": self.base_url,
            "model": self.model,
            "fallback_model": self.fallback_model,
            "requests_per_minute": self.limits.requests_per_minute,
            "tokens_per_minute": self.limits.tokens_per_minute,
            "tool_calls": self.tool_calls,
            "has_key": has_key,
            "key_hint": key_hint,
            "transcribes": self.kind.transcribes(),
        })
    }
}

/// Where the config file lives: `ORBIT_LLM_CONFIG`, else the per-user config directory.
pub fn default_path() -> PathBuf {
    if let Some(path) = std::env::var_os("ORBIT_LLM_CONFIG") {
        if !path.is_empty() {
            return PathBuf::from(path);
        }
    }
    platform_config_dir().join("orbit").join("llm.json")
}

#[cfg(target_os = "windows")]
fn platform_config_dir() -> PathBuf {
    std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
}

#[cfg(not(target_os = "windows"))]
fn platform_config_dir() -> PathBuf {
    if let Some(dir) = std::env::var_os("XDG_CONFIG_HOME") {
        return PathBuf::from(dir);
    }
    std::env::var_os("HOME")
        .map(|home| PathBuf::from(home).join(".config"))
        .unwrap_or_else(|| PathBuf::from("."))
}

/// Reads the saved config, or the defaults when the file does not exist or is unreadable.
/// A corrupt file never blocks the assistant: it falls back to Groq and gets rewritten on save.
pub fn load(path: &Path) -> ProviderConfig {
    let Ok(text) = fs::read_to_string(path) else {
        return ProviderConfig::default();
    };
    serde_json::from_str::<ProviderConfig>(&text).unwrap_or_default()
}

/// Writes the config atomically (temporary file + rename) and creates its directory.
pub fn save(path: &Path, config: &ProviderConfig) -> Result<(), LlmError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|_| LlmError::Config)?;
    }
    let text = serde_json::to_string_pretty(config).map_err(|_| LlmError::Config)?;
    let temporary = path.with_extension(format!("json.{}.tmp", crate::provider::random_suffix()));
    fs::write(&temporary, text).map_err(|_| LlmError::Config)?;
    fs::rename(&temporary, path).map_err(|_| {
        let _ = fs::remove_file(&temporary);
        LlmError::Config
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_default_is_groq_without_a_fallback() {
        let config = ProviderConfig::default();
        assert_eq!(config.kind, ProviderKind::Groq);
        assert_eq!(config.base_url, "https://api.groq.com/openai/v1");
        assert_eq!(config.model, "openai/gpt-oss-120b");
        assert_eq!(config.fallback_model, None);
        assert_eq!(
            config.limits,
            Limits {
                requests_per_minute: 1_000,
                tokens_per_minute: 8_000
            }
        );
        assert!(config.tool_calls);
    }

    #[test]
    fn each_kind_starts_from_its_own_endpoint() {
        let anthropic = ProviderConfig::for_kind(ProviderKind::Anthropic);
        assert_eq!(anthropic.base_url, "https://api.anthropic.com/v1");
        assert_eq!(anthropic.model, "claude-sonnet-4-5");
        assert!(!anthropic.kind.transcribes());
    }

    #[test]
    fn plain_http_to_a_foreign_host_is_rejected() {
        let config = ProviderConfig {
            base_url: "http://evil.example.com/v1".into(),
            ..ProviderConfig::default()
        };
        assert!(config.validate().is_err());
    }

    #[test]
    fn loopback_and_https_are_accepted() {
        for url in [
            "https://openrouter.ai/api/v1",
            "http://127.0.0.1:11434/v1",
            "http://localhost:1234/v1",
        ] {
            let config = ProviderConfig {
                base_url: url.into(),
                ..ProviderConfig::default()
            };
            assert!(config.validate().is_ok(), "{url}");
        }
    }

    #[test]
    fn an_empty_model_is_rejected() {
        let config = ProviderConfig {
            model: "   ".into(),
            ..ProviderConfig::default()
        };
        assert!(config.validate().is_err());
    }

    #[test]
    fn limits_have_a_sane_range() {
        assert!(Limits {
            requests_per_minute: 0,
            tokens_per_minute: 8_000
        }
        .validate()
        .is_err());
        assert!(Limits {
            requests_per_minute: 10,
            tokens_per_minute: 10
        }
        .validate()
        .is_err());
        assert!(Limits {
            requests_per_minute: 10,
            tokens_per_minute: 2_000
        }
        .validate()
        .is_ok());
    }

    #[test]
    fn the_public_view_never_carries_the_key() {
        let view = ProviderConfig::default().public(true, Some("·1234".into()));
        let text = view.to_string();
        assert!(text.contains("\"has_key\":true"));
        assert!(text.contains("·1234"));
        assert!(!text.contains("sk-"));
    }

    #[test]
    fn a_hand_written_openai_config_keeps_its_kind() {
        // T47: the settings file says `"kind": "openai"`. Without the alias serde wanted `open_ai`,
        // the file failed to parse, and the bridge quietly fell back to Groq.
        for spelling in ["openai", "open_ai"] {
            let text = format!(
                r#"{{"kind":"{spelling}","base_url":"https://tokenharbor.ai/v1","model":"m"}}"#
            );
            let config: ProviderConfig = serde_json::from_str(&text).expect("parse");
            assert_eq!(config.kind, ProviderKind::OpenAi, "{spelling}");
            assert_eq!(config.base_url, "https://tokenharbor.ai/v1");
        }
        // And the file we write uses the canonical spelling.
        let written = serde_json::to_string(&ProviderConfig::for_kind(ProviderKind::OpenAi))
            .expect("serialize");
        assert!(written.contains(r#""kind":"openai""#), "{written}");
    }

    #[test]
    fn a_saved_config_round_trips() {
        let dir = std::env::temp_dir().join(format!(
            "orbit-llm-config-{}",
            crate::provider::random_suffix()
        ));
        let path = dir.join("llm.json");
        let config = ProviderConfig {
            kind: ProviderKind::OpenAi,
            base_url: "http://127.0.0.1:11434/v1".into(),
            model: "qwen3".into(),
            fallback_model: Some("qwen3-small".into()),
            limits: Limits {
                requests_per_minute: 60,
                tokens_per_minute: 20_000,
            },
            tool_calls: false,
        };
        save(&path, &config).expect("save");
        assert_eq!(load(&path), config);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn a_corrupt_file_falls_back_to_the_defaults() {
        let dir = std::env::temp_dir().join(format!(
            "orbit-llm-bad-{}",
            crate::provider::random_suffix()
        ));
        fs::create_dir_all(&dir).expect("dir");
        let path = dir.join("llm.json");
        fs::write(&path, "not json").expect("write");
        assert_eq!(load(&path), ProviderConfig::default());
        let _ = fs::remove_dir_all(dir);
    }
}
