use std::{
    path::Path,
    sync::{Arc, Mutex},
};

use chrono::{DateTime, NaiveTime, Utc};
use notify::{Clock, Engine, InApp};
use orbit_core::{
    Actor, ActorKind, EventName, Item, ItemKind, ItemPriority, ItemSource, ItemStatus,
    NoticeAnswer, NoticeKind, QuietHours,
};
use rules::Calendar;
use store::Store;

struct TestClock(Mutex<DateTime<Utc>>);

impl TestClock {
    fn new(text: &str) -> Self {
        Self(Mutex::new(text.parse().unwrap()))
    }
    fn set(&self, text: &str) {
        *self.0.lock().unwrap() = text.parse().unwrap();
    }
}

impl Clock for TestClock {
    fn now(&self) -> DateTime<Utc> {
        *self.0.lock().unwrap()
    }
}

async fn fixture(clock: Arc<TestClock>, digest: &str) -> (Engine, Store, Actor) {
    let store = Store::memory().await.unwrap();
    let actor = Actor {
        id: "person:test".into(),
        name: "Persona".into(),
        kind: ActorKind::Person,
        simulated: false,
    };
    store.apply_profile("profile:lawyer", &actor).await.unwrap();
    let calendar =
        Calendar::load(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules")).unwrap();
    let engine = Engine::new(
        store.clone(),
        Arc::new(calendar),
        digest.parse::<NaiveTime>().unwrap(),
        clock,
        InApp,
    )
    .unwrap();
    (engine, store, actor)
}

#[tokio::test]
async fn delivers_a_reminder_once_at_its_time() {
    let clock = Arc::new(TestClock::new("2026-09-10T09:59:00-05:00"));
    let (engine, store, actor) = fixture(clock.clone(), "08:00").await;
    reminder(&store, &actor, "2026-09-10T10:00:00-05:00").await;

    assert!(
        engine
            .tick()
            .await
            .unwrap()
            .iter()
            .all(|notice| notice.message.contains("Resumen")),
        "only the digest before the reminder time"
    );

    clock.set("2026-09-10T10:00:20-05:00");
    let sent = engine.tick().await.unwrap();
    assert_eq!(sent.len(), 1);
    assert_eq!(sent[0].kind, NoticeKind::Reminder);
    assert!(sent[0].message.contains("Recordatorio: Llamar al juzgado"));
    assert_eq!(sent[0].payload["item_id"], "reminder:1");
    assert_eq!(sent[0].payload["at"], "2026-09-10T10:00:00-05:00");

    assert!(engine.tick().await.unwrap().is_empty(), "delivered only once");
}

#[tokio::test]
async fn reminders_respect_quiet_hours() {
    let clock = Arc::new(TestClock::new("2026-09-10T23:00:00-05:00"));
    let (engine, store, actor) = fixture(clock.clone(), "08:00").await;
    reminder(&store, &actor, "2026-09-10T23:00:00-05:00").await;
    assert!(engine.tick().await.unwrap().is_empty());
}

#[tokio::test]
async fn quiet_hours_come_from_the_stored_setting() {
    let clock = Arc::new(TestClock::new("2026-09-10T02:30:00-05:00"));
    let (engine, store, actor) = fixture(clock.clone(), "08:00").await;
    reminder(&store, &actor, "2026-09-10T02:30:00-05:00").await;

    // The default window (22:00–07:00) covers 02:30.
    assert!(engine.tick().await.unwrap().is_empty());

    // A same-day window (13:00–15:00) makes 02:30 audible without touching the engine.
    store
        .save_quiet_hours(QuietHours {
            enabled: true,
            start_hour: 13,
            end_hour: 15,
        })
        .await
        .unwrap();
    let sent = engine.tick().await.unwrap();
    assert_eq!(sent.len(), 1);
    assert_eq!(sent[0].kind, NoticeKind::Reminder);
}

#[tokio::test]
async fn turning_quiet_hours_off_delivers_at_night() {
    let clock = Arc::new(TestClock::new("2026-09-10T23:00:00-05:00"));
    let (engine, store, actor) = fixture(clock.clone(), "08:00").await;
    reminder(&store, &actor, "2026-09-10T23:00:00-05:00").await;
    store
        .save_quiet_hours(QuietHours {
            enabled: false,
            start_hour: 22,
            end_hour: 7,
        })
        .await
        .unwrap();
    let sent = engine.tick().await.unwrap();
    assert!(
        sent.iter().any(|notice| notice.kind == NoticeKind::Reminder),
        "with quiet hours off, the night reminder is delivered"
    );
}

async fn reminder(store: &Store, actor: &Actor, at: &str) {
    let now = store::now();
    store
        .insert_item(&Item {
            id: "reminder:1".into(),
            title: "Llamar al juzgado".into(),
            kind: ItemKind::Reminder,
            source: ItemSource::Assistant,
            description: None,
            status: ItemStatus::Todo,
            space_id: "space:procesos".into(),
            project_id: None,
            assignee: None,
            starts_at: Some(at.into()),
            ends_at: None,
            due_date: None,
            calculation_id: None,
            estimated_minutes: None,
            priority: ItemPriority::Medium,
            tags: vec![],
            depends_on: vec![],
            recurrence: None,
            created_by: actor.clone(),
            updated_by: actor.clone(),
            created_at: now.clone(),
            updated_at: now,
        })
        .await
        .unwrap();
}

async fn deadline(store: &Store, actor: &Actor, id: usize, due: &str) {
    let now = store::now();
    store
        .insert_item(&Item {
            id: format!("deadline:{id}"),
            title: format!("Vencimiento {id}"),
            kind: ItemKind::Deadline,
            source: ItemSource::Manual,
            description: None,
            status: ItemStatus::Todo,
            space_id: "space:procesos".into(),
            project_id: None,
            assignee: None,
            starts_at: None,
            ends_at: None,
            due_date: Some(due.into()),
            calculation_id: None,
            estimated_minutes: None,
            priority: ItemPriority::Medium,
            tags: vec![],
            depends_on: vec![],
            recurrence: None,
            created_by: actor.clone(),
            updated_by: actor.clone(),
            created_at: now.clone(),
            updated_at: now,
        })
        .await
        .unwrap();
}

#[tokio::test]
async fn enforces_daily_quota_and_summarizes_overflow_without_repeating() {
    let clock = Arc::new(TestClock::new("2026-09-10T07:30:00-05:00"));
    let (engine, store, actor) = fixture(clock.clone(), "08:00").await;
    for id in 0..8 {
        deadline(&store, &actor, id, "2026-09-11").await;
    }
    let (first, second) = tokio::join!(engine.tick(), engine.tick());
    let standalone: Vec<_> = first.unwrap().into_iter().chain(second.unwrap()).collect();
    assert_eq!(standalone.len(), 5);
    assert!(standalone
        .iter()
        .all(|notice| notice.kind == NoticeKind::DeadlineSoon));
    clock.set("2026-09-10T08:00:00-05:00");
    let sent = engine.tick().await.unwrap();
    assert_eq!(sent.len(), 1);
    assert_eq!(sent[0].kind, NoticeKind::DailyDigest);
    assert_eq!(sent[0].payload["due_soon"].as_array().unwrap().len(), 8);
    assert_eq!(store.notices(None, None).await.unwrap().len(), 6);
    assert!(engine.tick().await.unwrap().is_empty());
    assert_eq!(
        store
            .events(None)
            .await
            .unwrap()
            .iter()
            .filter(|event| event.name == EventName::NoticeSent)
            .count(),
        6
    );
}

#[tokio::test]
async fn honors_quiet_hours_and_skips_weekends_and_holidays_in_the_day_plan() {
    let clock = Arc::new(TestClock::new("2026-12-09T06:30:00-05:00"));
    let (engine, store, actor) = fixture(clock.clone(), "06:30").await;
    deadline(&store, &actor, 1, "2026-12-10").await;
    let quiet = engine.tick().await.unwrap();
    assert_eq!(quiet.len(), 1);
    assert_eq!(quiet[0].kind, NoticeKind::DailyDigest);
    clock.set("2026-12-09T07:30:00-05:00");
    let notices = engine.tick().await.unwrap();
    assert_eq!(notices.len(), 1);
    assert_eq!(notices[0].kind, NoticeKind::DeadlineSoon);
    clock.set("2026-12-10T23:00:00-05:00");
    assert!(engine.tick().await.unwrap().is_empty());
    for closed in ["2026-12-06", "2026-12-08"] {
        assert!(engine
            .day_plan(Some(closed.parse().unwrap()))
            .await
            .unwrap()
            .1
            .is_empty());
    }
    let (date, blocks) = engine
        .day_plan(Some("2026-12-09".parse().unwrap()))
        .await
        .unwrap();
    assert_eq!(date.to_string(), "2026-12-09");
    assert_eq!(blocks[0].start, "2026-12-09T08:00:00-05:00");
    let dismissed = engine
        .respond(&notices[0].id, NoticeAnswer::No, None, &actor)
        .await
        .unwrap();
    assert_eq!(dismissed.notice.answer, Some(NoticeAnswer::No));
    assert!(dismissed.item.is_none());
}
