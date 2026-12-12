//! Where the model key lives (T5/T43).
//!
//! The key is read from the OS keychain first (service `orbit`, one account per provider family,
//! L4.12, D13). For development only, `.env` can provide `GROQ_API_KEY`, `OPENAI_API_KEY` or
//! `ANTHROPIC_API_KEY` (D13). The key is never logged, returned over HTTP, written to the
//! database, handoffs or `.team/` (L4.1, L4.12). The settings screen only ever sees the last four
//! characters, computed here and never stored.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use crate::config::ProviderKind;
use crate::error::LlmError;

/// Keychain service name fixed by the contract (`.team/CONTRATOS.md` §13b, L4.12).
const KEYRING_SERVICE: &str = "orbit";

/// Keychain account and development variable of each provider family.
fn account(kind: ProviderKind) -> &'static str {
    match kind {
        ProviderKind::Groq => "groq_api_key",
        ProviderKind::OpenAi => "openai_api_key",
        ProviderKind::Anthropic => "anthropic_api_key",
    }
}

fn env_key(kind: ProviderKind) -> &'static str {
    match kind {
        ProviderKind::Groq => "GROQ_API_KEY",
        ProviderKind::OpenAi => "OPENAI_API_KEY",
        ProviderKind::Anthropic => "ANTHROPIC_API_KEY",
    }
}

/// Returns the key of this provider, trimming surrounding whitespace.
///
/// Order: system keychain, then the environment or `.env` (development only).
pub fn load_key(kind: ProviderKind) -> Option<String> {
    if let Some(key) = read_keychain(kind) {
        return Some(key);
    }
    if kind == ProviderKind::Groq {
        if let Some(key) = agent_config_directory()
            .and_then(|directory| read_agent_keys(&directory).ok())
            .and_then(|mut keys| keys.remove("GROQ_API_KEY"))
        {
            return Some(key);
        }
    }
    read_env(kind)
}

/// Kept for `crates/api` and existing callers: the Groq key.
pub fn load_api_key() -> Option<String> {
    load_key(ProviderKind::Groq)
}

/// Reads the key from the OS keychain. `None` when there is no stored credential.
pub fn read_keychain(kind: ProviderKind) -> Option<String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, account(kind)).ok()?;
    match entry.get_password() {
        Ok(password) => normalize(password),
        // A missing entry is the normal case before the person connects a model.
        Err(_) => None,
    }
}

/// Desktop-provisioned agent credentials are read from a per-user file outside the checkout.
pub fn agent_config_directory() -> Option<PathBuf> {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" })
        .map(|home| PathBuf::from(home).join(".config").join("orbit"))
}

pub fn read_agent_keys(directory: &Path) -> Result<BTreeMap<String, String>, String> {
    match std::fs::read_to_string(directory.join("agentd.env")) {
        Ok(content) => parse_agent_keys(&content),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(BTreeMap::new()),
        Err(_) => Err("No se pudo leer agentd.env.".into()),
    }
}

fn parse_agent_keys(content: &str) -> Result<BTreeMap<String, String>, String> {
    let mut keys = BTreeMap::new();
    for (index, line) in content.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let (name, value) = line.split_once('=').unwrap_or_default();
        let name = name.trim();
        let value = value.trim();
        if !matches!(
            name,
            "TOKENHARBOR_API_KEY" | "TOKENROUTER_API_KEY" | "GROQ_API_KEY"
        ) || value.len() > 512
            || value.chars().any(char::is_whitespace)
            || value.chars().any(char::is_control)
            || value.contains(['"', '\''])
            || keys.contains_key(name)
        {
            return Err(format!("Revisa la línea {} de agentd.env.", index + 1));
        }
        keys.insert(name.to_string(), value.to_string());
    }
    keys.retain(|_, value| !value.is_empty());
    Ok(keys)
}

/// Reads the environment variable after loading `.env` (development fallback, D13).
///
/// `.env` is only loaded in debug builds: a packaged app must never pick up a foreign `.env`
/// from the working directory (L4.12). In release the key comes from the OS keychain.
fn read_env(kind: ProviderKind) -> Option<String> {
    #[cfg(debug_assertions)]
    {
        let _ = dotenvy::dotenv();
    }
    std::env::var(env_key(kind)).ok().and_then(normalize)
}

/// Trims a secret and rejects blank values so an empty string never counts as "connected".
fn normalize(value: String) -> Option<String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

/// Stores the key of a provider in the OS keychain. The key never leaves the core.
pub fn store_key(kind: ProviderKind, key: &str) -> Result<(), LlmError> {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return Err(LlmError::BadRequest(
            "La clave del modelo no puede estar vacía.".to_string(),
        ));
    }
    if trimmed.len() > 512 || trimmed.chars().any(char::is_control) {
        return Err(LlmError::BadRequest(
            "Esa clave no parece válida: revisa que la copiaste completa.".to_string(),
        ));
    }
    let entry =
        keyring::Entry::new(KEYRING_SERVICE, account(kind)).map_err(|_| LlmError::Keychain)?;
    entry.set_password(trimmed).map_err(|_| LlmError::Keychain)
}

/// Removes the stored key of a provider. A missing entry is not an error.
pub fn delete_key(kind: ProviderKind) -> Result<(), LlmError> {
    let entry =
        keyring::Entry::new(KEYRING_SERVICE, account(kind)).map_err(|_| LlmError::Keychain)?;
    match entry.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err(LlmError::Keychain),
    }
}

/// Last four characters of the key, for the settings screen. Never the whole key: a key shorter
/// than twelve characters is shown as dots only, so the hint cannot become the key itself.
pub fn key_hint(kind: ProviderKind) -> Option<String> {
    let key = load_key(kind)?;
    Some(hint_for(&key))
}

fn hint_for(key: &str) -> String {
    let characters: Vec<char> = key.chars().collect();
    if characters.len() < 12 {
        return "····".to_string();
    }
    let tail: String = characters[characters.len() - 4..].iter().collect();
    format!("····{tail}")
}

/// Kept for `crates/api` and existing callers: stores the Groq key.
pub fn store_api_key(key: &str) -> Result<(), LlmError> {
    store_key(ProviderKind::Groq, key)
}

/// Whether a key is configured. Used by `GET /api/assistant/status` without touching the network.
pub fn has_api_key() -> bool {
    load_api_key().is_some()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn agent_env_is_data_and_errors_hide_values() {
        assert_eq!(
            parse_agent_keys("# foo\nGROQ_API_KEY=gsk_example")
                .unwrap()
                .len(),
            1
        );
        assert!(parse_agent_keys("GROQ_API_KEY=\nGROQ_API_KEY=twice").is_err());
        let error = parse_agent_keys("PATH=a-private-value").unwrap_err();
        assert!(!error.contains("a-private-value"));
    }

    #[test]
    fn blank_secrets_are_not_keys() {
        assert_eq!(normalize("   ".to_string()), None);
    }

    #[test]
    fn trims_but_keeps_the_secret() {
        assert_eq!(
            normalize("  gsk_example  ".to_string()),
            Some("gsk_example".to_string())
        );
    }

    #[test]
    fn each_provider_has_its_own_account() {
        let accounts = [
            account(ProviderKind::Groq),
            account(ProviderKind::OpenAi),
            account(ProviderKind::Anthropic),
        ];
        assert_ne!(accounts[0], accounts[1]);
        assert_ne!(accounts[1], accounts[2]);
    }

    #[test]
    fn a_short_key_is_never_shown_in_the_hint() {
        assert_eq!(hint_for("abcd"), "····");
        assert_eq!(hint_for("12345678901"), "····");
        assert_eq!(hint_for("123456789012"), "····9012");
        assert_eq!(hint_for("sk-demo-NOT-A-REAL-KEY-4321"), "····4321");
    }
}
