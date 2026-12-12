//! Model keys live **only** on the person's server (D77, L4.1): never in the repository, the
//! desktop app, the configuration file or the logs. This module is the single door they come
//! through.
//!
//! A key is read from a process environment variable whose *name* the configuration carries
//! (`key_env`). Values are kept in memory and never serialized; [`Secrets::redact`] scrubs them
//! from any text on its way to a log or a record.

use std::collections::BTreeMap;

/// Only an environment variable *name* is accepted here: uppercase letters, digits and `_`,
/// starting with a letter. Anything else is a configuration mistake, not a key.
pub fn is_env_name(name: &str) -> bool {
    let bytes = name.as_bytes();
    let Some(first) = bytes.first() else {
        return false;
    };
    first.is_ascii_uppercase()
        && bytes
            .iter()
            .all(|byte| byte.is_ascii_uppercase() || byte.is_ascii_digit() || *byte == b'_')
}

/// The keys available to this process, keyed by the name of their variable.
#[derive(Clone, Default)]
pub struct Secrets {
    values: BTreeMap<String, String>,
}

impl std::fmt::Debug for Secrets {
    /// Never prints a value, only the names of the variables that are present.
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("Secrets")
            .field("names", &self.values.keys().collect::<Vec<_>>())
            .finish()
    }
}

/// Why a key could not be loaded.
#[derive(Debug, thiserror::Error, PartialEq)]
pub enum SecretError {
    /// The configuration named something that is not an environment variable.
    #[error("{0} is not an environment variable name")]
    InvalidName(String),
    /// The variable exists but is empty; an empty key is the same as no key.
    #[error("{0} is empty")]
    Empty(String),
}

impl Secrets {
    /// Reads exactly the named variables from the process environment. Missing variables are not
    /// an error here: the router decides whether a level can run without that target.
    pub fn from_env(names: impl IntoIterator<Item = String>) -> Result<Self, SecretError> {
        let mut values = BTreeMap::new();
        for name in names {
            if !is_env_name(&name) {
                return Err(SecretError::InvalidName(name));
            }
            if let Ok(value) = std::env::var(&name) {
                let value = value.trim().to_string();
                if value.is_empty() {
                    return Err(SecretError::Empty(name));
                }
                values.insert(name, value);
            }
        }
        Ok(Self { values })
    }

    /// For tests and for a supervisor that injects keys from a secret manager.
    pub fn from_map(values: BTreeMap<String, String>) -> Result<Self, SecretError> {
        for (name, value) in &values {
            if !is_env_name(name) {
                return Err(SecretError::InvalidName(name.clone()));
            }
            if value.trim().is_empty() {
                return Err(SecretError::Empty(name.clone()));
            }
        }
        Ok(Self { values })
    }

    /// The key for a variable name, if it was loaded.
    pub fn get(&self, name: &str) -> Option<&str> {
        self.values.get(name).map(String::as_str)
    }

    /// Names that were loaded; used by `/healthz` to say *which* model is missing without
    /// revealing anything.
    pub fn names(&self) -> Vec<&str> {
        self.values.keys().map(String::as_str).collect()
    }

    /// Replaces every known key in `text` with `[clave]`. A last line of defence for logs.
    pub fn redact(&self, text: &str) -> String {
        let mut redacted = text.to_string();
        for value in self.values.values() {
            if value.len() >= 8 {
                redacted = redacted.replace(value.as_str(), "[clave]");
            }
        }
        redacted
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_variable_names_are_accepted() {
        assert!(is_env_name("TOKENHARBOR_API_KEY"));
        assert!(!is_env_name("sk-live-abc123"), "a key is not a name");
        assert!(!is_env_name("tokenharbor_key"));
        assert!(!is_env_name(""));
    }

    #[test]
    fn a_key_named_instead_of_a_variable_is_refused() {
        let error = Secrets::from_map(BTreeMap::from([(
            "sk-live-abc".to_string(),
            "value".to_string(),
        )]))
        .expect_err("invalid");
        assert_eq!(error, SecretError::InvalidName("sk-live-abc".to_string()));
    }

    #[test]
    fn an_empty_key_counts_as_missing() {
        let error = Secrets::from_map(BTreeMap::from([(
            "GROQ_API_KEY".to_string(),
            "   ".to_string(),
        )]))
        .expect_err("empty");
        assert_eq!(error, SecretError::Empty("GROQ_API_KEY".to_string()));
    }

    #[test]
    fn redact_removes_every_known_value_and_nothing_else() {
        let secrets = Secrets::from_map(BTreeMap::from([(
            "GROQ_API_KEY".to_string(),
            "gsk_super_secret_value".to_string(),
        )]))
        .expect("secrets");
        let text = secrets.redact("failed with gsk_super_secret_value and more");
        assert!(!text.contains("gsk_super_secret_value"));
        assert!(text.contains("[clave]"));
        assert!(text.contains("and more"));
    }

    #[test]
    fn debug_never_prints_a_value() {
        let secrets = Secrets::from_map(BTreeMap::from([(
            "GROQ_API_KEY".to_string(),
            "gsk_super_secret_value".to_string(),
        )]))
        .expect("secrets");
        let printed = format!("{secrets:?}");
        assert!(printed.contains("GROQ_API_KEY"));
        assert!(!printed.contains("gsk_super_secret_value"));
    }
}
