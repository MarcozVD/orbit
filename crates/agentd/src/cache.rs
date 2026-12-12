//! Layer 6: cache of agent answers by fingerprint. Short-lived, bounded, and it stores **only the
//! answer**, never the input text (D80).
//!
//! The fingerprint is a SHA-256 of: account, agent, prompt version, profile and the exact step input. Two
//! runs of the same case hit the cache; a prompt change or a different document misses it.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde_json::Value;
use sha2::{Digest, Sha256};

struct Entry {
    value: Value,
    expires: Instant,
    inserted: u64,
}

/// A process-local TTL cache. A single mutex is enough: entries are tiny and the server is one
/// small box.
pub struct Cache {
    ttl: Duration,
    max_entries: usize,
    entries: Mutex<HashMap<String, Entry>>,
    sequence: Mutex<u64>,
}

impl Cache {
    /// `ttl_seconds = 0` disables storing; the cache still answers `None`.
    pub fn new(ttl_seconds: u64, max_entries: usize) -> Self {
        Self {
            ttl: Duration::from_secs(ttl_seconds),
            max_entries: max_entries.max(1),
            entries: Mutex::new(HashMap::new()),
            sequence: Mutex::new(0),
        }
    }

    /// Builds the fingerprint. Only the **hash** of the content leaves this function.
    pub fn fingerprint(
        account: &str,
        agent: &str,
        prompt_version: &str,
        content: &str,
        extra: &str,
    ) -> String {
        let mut hasher = Sha256::new();
        hasher.update(account.len().to_le_bytes());
        hasher.update(account.as_bytes());
        hasher.update(agent.as_bytes());
        hasher.update([0]);
        hasher.update(prompt_version.as_bytes());
        hasher.update([0]);
        hasher.update(content.as_bytes());
        hasher.update([0]);
        hasher.update(extra.as_bytes());
        format!("{:x}", hasher.finalize())
    }

    pub fn get(&self, key: &str) -> Option<Value> {
        let mut entries = self
            .entries
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        match entries.get(key) {
            Some(entry) if entry.expires > Instant::now() => Some(entry.value.clone()),
            Some(_) => {
                entries.remove(key);
                None
            }
            None => None,
        }
    }

    pub fn put(&self, key: String, value: Value) {
        if self.ttl.is_zero() {
            return;
        }
        let mut entries = self
            .entries
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        let now = Instant::now();
        if entries.len() >= self.max_entries && !entries.contains_key(&key) {
            entries.retain(|_, entry| entry.expires > now);
            if entries.len() >= self.max_entries {
                // Still full: evict the oldest insertion. The map is small and bounded by config.
                if let Some(oldest) = entries
                    .iter()
                    .min_by_key(|(_, entry)| entry.inserted)
                    .map(|(key, _)| key.clone())
                {
                    entries.remove(&oldest);
                }
            }
        }
        let mut sequence = self
            .sequence
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        *sequence += 1;
        entries.insert(
            key,
            Entry {
                value,
                expires: now + self.ttl,
                inserted: *sequence,
            },
        );
    }

    pub fn len(&self) -> usize {
        self.entries
            .lock()
            .unwrap_or_else(|poison| poison.into_inner())
            .len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn key(content: &str) -> String {
        Cache::fingerprint("account", "lector", "v1", content, "perfil=abogado")
    }

    #[test]
    fn the_same_case_hits_and_a_different_document_misses() {
        let cache = Cache::new(60, 16);
        cache.put(key("documento A"), json!({ "hechos": ["uno"] }));
        assert!(cache.get(&key("documento A")).is_some());
        assert!(cache.get(&key("documento B")).is_none());
    }

    #[test]
    fn changing_the_agent_or_the_prompt_version_misses() {
        let cache = Cache::new(60, 16);
        cache.put(
            Cache::fingerprint("account", "lector", "v1", "texto", ""),
            json!({ "hechos": [] }),
        );
        assert!(cache
            .get(&Cache::fingerprint(
                "account",
                "sintetizador",
                "v1",
                "texto",
                ""
            ))
            .is_none());
        assert!(cache
            .get(&Cache::fingerprint("account", "lector", "v2", "texto", ""))
            .is_none());
    }

    #[test]
    fn the_fingerprint_carries_no_text() {
        let printed = key("mi documento secreto");
        assert!(!printed.contains("documento"));
        assert_eq!(printed.len(), 64, "hex sha-256");
    }

    #[test]
    fn entries_expire() {
        let cache = Cache::new(0, 4);
        cache.put(key("texto"), json!({}));
        assert_eq!(cache.len(), 0, "a zero ttl stores nothing");

        let cache = Cache {
            ttl: Duration::from_millis(10),
            ..Cache::new(10, 4)
        };
        cache.put(key("texto"), json!({}));
        assert!(cache.get(&key("texto")).is_some());
        std::thread::sleep(Duration::from_millis(25));
        assert!(cache.get(&key("texto")).is_none(), "expired");
    }

    #[test]
    fn the_cache_never_grows_past_its_limit() {
        let cache = Cache::new(60, 3);
        for index in 0..10 {
            cache.put(key(&format!("documento {index}")), json!({ "n": index }));
        }
        assert!(cache.len() <= 3);
    }
}
