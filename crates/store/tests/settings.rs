use orbit_core::QuietHours;
use store::{Store, StoreError};

#[tokio::test]
async fn a_fresh_store_uses_the_documented_default() {
    let store = Store::memory().await.unwrap();
    assert_eq!(store.quiet_hours().await.unwrap(), QuietHours::default());
    assert_eq!(
        store.quiet_hours().await.unwrap(),
        QuietHours {
            enabled: true,
            start_hour: 22,
            end_hour: 7,
        }
    );
}

#[tokio::test]
async fn saves_and_reads_the_window() {
    let store = Store::memory().await.unwrap();
    let saved = QuietHours {
        enabled: true,
        start_hour: 13,
        end_hour: 15,
    };
    assert_eq!(store.save_quiet_hours(saved).await.unwrap(), saved);
    assert_eq!(store.quiet_hours().await.unwrap(), saved);

    let disabled = QuietHours {
        enabled: false,
        ..saved
    };
    store.save_quiet_hours(disabled).await.unwrap();
    assert_eq!(store.quiet_hours().await.unwrap(), disabled);
}

#[tokio::test]
async fn rejects_ambiguous_or_impossible_hours() {
    let store = Store::memory().await.unwrap();
    let equal = QuietHours {
        enabled: true,
        start_hour: 9,
        end_hour: 9,
    };
    assert!(matches!(
        store.save_quiet_hours(equal).await,
        Err(StoreError::Invalid(_))
    ));

    let impossible = QuietHours {
        enabled: true,
        start_hour: 22,
        end_hour: 24,
    };
    assert!(matches!(
        store.save_quiet_hours(impossible).await,
        Err(StoreError::Invalid(_))
    ));
}
