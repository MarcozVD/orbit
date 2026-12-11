//! Notification preferences shared by the Rust engine, the local API and the UI.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Quiet hours: the local time window where Orbit stays silent at the OS level (L4.10, T31).
///
/// Hours are local wall-clock hours (`0..=23`). The range goes from `start_hour` (inclusive) to
/// `end_hour` (exclusive) and may cross midnight (`22 → 7`) or stay inside one day (`13 → 15`).
/// The store rejects equal hours so both directions stay unambiguous.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct QuietHours {
    pub enabled: bool,
    pub start_hour: u8,
    pub end_hour: u8,
}

impl Default for QuietHours {
    fn default() -> Self {
        Self {
            enabled: true,
            start_hour: 22,
            end_hour: 7,
        }
    }
}

/// True when `hour` falls inside the configured window; crossing midnight is supported.
pub fn in_quiet_hours(hour: u8, quiet: QuietHours) -> bool {
    if !quiet.enabled {
        return false;
    }
    if quiet.start_hour < quiet.end_hour {
        hour >= quiet.start_hour && hour < quiet.end_hour
    } else {
        hour >= quiet.start_hour || hour < quiet.end_hour
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_range_that_crosses_midnight_wraps() {
        let quiet = QuietHours::default();
        assert!(in_quiet_hours(22, quiet));
        assert!(in_quiet_hours(23, quiet));
        assert!(in_quiet_hours(0, quiet));
        assert!(in_quiet_hours(6, quiet));
        assert!(!in_quiet_hours(7, quiet));
        assert!(!in_quiet_hours(12, quiet));
    }

    #[test]
    fn a_same_day_range_stays_inside() {
        let quiet = QuietHours {
            enabled: true,
            start_hour: 13,
            end_hour: 15,
        };
        assert!(!in_quiet_hours(12, quiet));
        assert!(in_quiet_hours(13, quiet));
        assert!(in_quiet_hours(14, quiet));
        assert!(!in_quiet_hours(15, quiet));
        assert!(!in_quiet_hours(23, quiet));
        assert!(!in_quiet_hours(2, quiet));
    }

    #[test]
    fn disabled_never_silences() {
        let quiet = QuietHours {
            enabled: false,
            ..QuietHours::default()
        };
        for hour in 0..24 {
            assert!(!in_quiet_hours(hour, quiet));
        }
    }
}
