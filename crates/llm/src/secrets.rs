//! Where the model key lives.
//!
//! The key is read from the OS keychain first (service `orbit`, account `groq_api_key`, L4.12,
//! D13). For development only, `.env` in the repo root can provide `GROQ_API_KEY` as a fallback
//! (D13). The key is never logged, returned over HTTP except to the provider, or written to the
//! database, handoffs or `.team/` (L4.1, L4.12).

use crate::error::LlmError;

/// Keychain service name fixed by the contract (`.team/CONTRATOS.md` §13b, L4.12).
const KEYRING_SERVICE: &str = "orbit";
/// Keychain account for the Groq key.
const KEYRING_ACCOUNT: &str = "groq_api_key";
/// Development fallback read from `.env` (D13).
const ENV_KEY: &str = "GROQ_API_KEY";

/// Returns the Groq API key, trimming surrounding whitespace.
///
/// Order: system keychain, then `GROQ_API_KEY` from the environment or `.env`.
pub fn load_api_key() -> Option<String> {
    if let Some(key) = read_keychain() {
        return Some(key);
    }
    read_env()
}

/// Reads the key from the OS keychain. `None` when there is no stored credential.
fn read_keychain() -> Option<String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).ok()?;
    match entry.get_password() {
        Ok(password) => normalize(password),
        // A missing entry is the normal case before the person connects a model.
        Err(_) => None,
    }
}

/// Reads `GROQ_API_KEY` after loading `.env` (development fallback, D13).
///
/// `.env` is only loaded in debug builds: a packaged app must never pick up a foreign `.env`
/// from the working directory (L4.12). In release the key comes from the OS keychain.
fn read_env() -> Option<String> {
    #[cfg(debug_assertions)]
    {
        let _ = dotenvy::dotenv();
    }
    std::env::var(ENV_KEY).ok().and_then(normalize)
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

/// Stores the key in the OS keychain. Used by the settings screen later; the key never leaves
/// the core. Rejects blank input.
pub fn store_api_key(key: &str) -> Result<(), LlmError> {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return Err(LlmError::BadRequest(
            "La clave del modelo no puede estar vacía.".to_string(),
        ));
    }
    let entry =
        keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).map_err(|_| LlmError::Keychain)?;
    entry
        .set_password(trimmed)
        .map_err(|_| LlmError::Keychain)
}

/// Whether a key is configured. Used by `GET /api/assistant/status` without touching the network.
pub fn has_api_key() -> bool {
    load_api_key().is_some()
}

#[cfg(test)]
mod tests {
    use super::*;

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
}
