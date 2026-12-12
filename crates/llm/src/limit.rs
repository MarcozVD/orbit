//! Local rate limit for the assistant routes (H12).
//!
//! The assistant bridge spends the person's provider quota, and the webview holds the local
//! token that opens it: a page bug or a compromised script could call `/api/assistant/chat` in a
//! loop. This is a fixed-window counter per kind of route, in memory, per app process: it caps
//! abusive bursts without touching the real paces of the app, and it resets when the window
//! ends. It never evades the provider's own 429 (L9.3). `check` takes the clock so the tests can
//! replay the live paces without sleeping.
//!
//! The numbers are paced by what the app really does (P2 of #68):
//!
//! - Live dictation uploads one audio chunk every 1.5 s (`voiceLive.ts`), i.e. ~40 per minute;
//!   the take aborts on the first 429, so `Transcribe` leaves a 3× margin.
//! - The demo's step 3 plus step 5 spend about twenty chat turns back to back; two runs per
//!   minute still pass.
//! - Settings (status, config, key, connection test) are cheap and rare: 30 per minute.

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
    /// `/api/assistant/transcribe`: live dictation uploads a chunk every 1.5 s.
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

    /// Requests allowed per window. A live dictation sends ~40 chunks a minute and a demo run
    /// spends ~10 chat turns; the limits leave room for several of those without letting a loop
    /// run for long.
    pub fn limit(self) -> u32 {
        match self {
            Self::Chat => 120,
            Self::Transcribe => 120,
            Self::Settings => 30,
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
    fn live_dictation_never_reaches_the_limit() {
        // `voiceLive.ts` flushes a chunk every 1.5 s: 40 uploads in the first minute, and a
        // second minute keeps going without a single 429 (the take would abort on the first).
        let limiter = RateLimit::new();
        let start = Instant::now();
        for call in 0..80u32 {
            let at = start + Duration::from_millis(1_500 * u64::from(call));
            assert!(
                limiter.check(Bucket::Transcribe, at).is_ok(),
                "chunk {call} ({} s)",
                f64::from(call) * 1.5
            );
        }
    }

    #[test]
    fn two_demo_runs_back_to_back_are_not_limited() {
        // Step 3 (~6 turns) and step 5 (~4) twice over, plus a retry each: 40 chat calls in the
        // first minute, one every 1.5 s at most.
        let limiter = RateLimit::new();
        let start = Instant::now();
        for call in 0..40u32 {
            let at = start + Duration::from_millis(1_500 * u64::from(call));
            assert!(limiter.check(Bucket::Chat, at).is_ok(), "call {call}");
        }
    }

    #[test]
    fn a_runaway_loop_is_cut_off_and_reports_the_wait() {
        let limiter = RateLimit::new();
        let start = Instant::now();
        for _ in 0..Bucket::Chat.limit() {
            assert!(limiter.check(Bucket::Chat, start).is_ok());
        }
        let wait = limiter
            .check(Bucket::Chat, start)
            .expect_err("the call past the limit must be rejected");
        assert_eq!(wait, WINDOW);
        assert_eq!(Bucket::Settings.limit(), 30);
    }

    #[test]
    fn a_new_window_starts_when_the_old_one_ends() {
        let limiter = RateLimit::new();
        let start = Instant::now();
        for _ in 0..Bucket::Transcribe.limit() {
            assert!(limiter.check(Bucket::Transcribe, start).is_ok());
        }
        assert!(limiter.check(Bucket::Transcribe, start).is_err());
        assert!(limiter.check(Bucket::Transcribe, start + WINDOW).is_ok());
    }

    #[test]
    fn buckets_do_not_close_each_other() {
        let limiter = RateLimit::new();
        let start = Instant::now();
        for _ in 0..Bucket::Settings.limit() {
            assert!(limiter.check(Bucket::Settings, start).is_ok());
        }
        assert!(limiter.check(Bucket::Settings, start).is_err());
        assert!(limiter.check(Bucket::Transcribe, start).is_ok());
        assert!(limiter.check(Bucket::Chat, start).is_ok());
    }
}
