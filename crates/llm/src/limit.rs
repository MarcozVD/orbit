//! Local rate limit for the assistant routes (H12).
//!
//! The assistant bridge spends the person's provider quota, and the webview holds the local
//! token that opens it: a page bug or a compromised script could call `/api/assistant/chat` in a
//! loop. This is a fixed-window counter per kind of route, in memory, per app process: it caps
//! the pace without ever evading the provider's own 429 (L9.3), and it resets when the window
//! ends. `check` takes the clock so the tests do not sleep.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Length of one window of the local limit.
pub const WINDOW: Duration = Duration::from_secs(60);

/// What a route spends, so a burst of one kind does not close the others.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Bucket {
    /// `/api/assistant/chat`: each call is a provider round-trip.
    Chat,
    /// `/api/assistant/transcribe`: audio upload, the most expensive call.
    Transcribe,
    /// Status, config, key and connection test.
    Settings,
}

impl Bucket {
    /// Bucket of an assistant route; `None` for any other path.
    pub fn for_path(path: &str) -> Option<Self> {
        match path {
            "/api/assistant/chat" => Some(Self::Chat),
            "/api/assistant/transcribe" => Some(Self::Transcribe),
            "/api/assistant/status"
            | "/api/assistant/config"
            | "/api/assistant/key"
            | "/api/assistant/test" => Some(Self::Settings),
            _ => None,
        }
    }

    /// Requests allowed per window. The demo's two phrases spend about ten chat calls, so thirty
    /// leaves room for a retry without letting a loop burn the quota.
    pub fn limit(self) -> u32 {
        match self {
            Self::Chat => 30,
            Self::Transcribe => 10,
            Self::Settings => 20,
        }
    }
}

#[derive(Debug)]
struct Window {
    started: Instant,
    used: u32,
}

/// Counters of the assistant routes, one window per bucket.
#[derive(Debug, Default)]
pub struct RateLimit {
    windows: Mutex<HashMap<Bucket, Window>>,
}

impl RateLimit {
    pub fn new() -> Self {
        Self::default()
    }

    /// Counts one request of `bucket` at `now`. `Err(wait)` when the window is full; `wait` is
    /// what is left of it, so the caller can send `Retry-After`.
    pub fn check(&self, bucket: Bucket, now: Instant) -> Result<(), Duration> {
        let mut windows = match self.windows.lock() {
            Ok(windows) => windows,
            // A panicking handler must not turn the limiter into an open door: keep counting.
            Err(poisoned) => poisoned.into_inner(),
        };
        let window = windows.entry(bucket).or_insert(Window {
            started: now,
            used: 0,
        });
        let elapsed = now.saturating_duration_since(window.started);
        if elapsed >= WINDOW {
            *window = Window {
                started: now,
                used: 1,
            };
            return Ok(());
        }
        if window.used >= bucket.limit() {
            return Err(WINDOW - elapsed);
        }
        window.used += 1;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_assistant_route_has_a_bucket_and_others_have_none() {
        assert_eq!(Bucket::for_path("/api/assistant/chat"), Some(Bucket::Chat));
        assert_eq!(
            Bucket::for_path("/api/assistant/transcribe"),
            Some(Bucket::Transcribe)
        );
        for path in [
            "/api/assistant/status",
            "/api/assistant/config",
            "/api/assistant/key",
            "/api/assistant/test",
        ] {
            assert_eq!(Bucket::for_path(path), Some(Bucket::Settings), "{path}");
        }
        assert_eq!(Bucket::for_path("/api/items"), None);
        assert_eq!(Bucket::for_path("/api/assistant/unknown"), None);
    }

    #[test]
    fn the_chat_window_closes_after_its_limit_and_reports_the_wait() {
        let limiter = RateLimit::new();
        let start = Instant::now();
        for call in 0..Bucket::Chat.limit() {
            assert!(
                limiter
                    .check(Bucket::Chat, start + Duration::from_secs(u64::from(call)))
                    .is_ok(),
                "call {call}"
            );
        }
        let wait = limiter
            .check(Bucket::Chat, start + Duration::from_secs(30))
            .expect_err("the 31st call must be limited");
        assert_eq!(wait, WINDOW - Duration::from_secs(30));
    }

    #[test]
    fn a_new_window_starts_when_the_old_one_ends() {
        let limiter = RateLimit::new();
        let start = Instant::now();
        for _ in 0..Bucket::Chat.limit() {
            assert!(limiter.check(Bucket::Chat, start).is_ok());
        }
        assert!(limiter.check(Bucket::Chat, start).is_err());
        assert!(limiter.check(Bucket::Chat, start + WINDOW).is_ok());
    }

    #[test]
    fn buckets_do_not_close_each_other() {
        let limiter = RateLimit::new();
        let start = Instant::now();
        for _ in 0..Bucket::Chat.limit() {
            assert!(limiter.check(Bucket::Chat, start).is_ok());
        }
        assert!(limiter.check(Bucket::Chat, start).is_err());
        assert!(limiter.check(Bucket::Transcribe, start).is_ok());
        assert!(limiter.check(Bucket::Settings, start).is_ok());
    }
}
