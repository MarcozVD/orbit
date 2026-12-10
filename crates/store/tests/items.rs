use events::Event;
use orbit_core::{
    Actor, ActorKind, EventName, Item, ItemKind, ItemPriority, ItemSource, ItemStatus,
};
use serde_json::json;
use store::{ItemFilter, Store, StoreError};

#[tokio::test]
async fn creates_queries_patches_and_moves_items_with_a_durable_log() {
    let store = Store::memory().await.unwrap();
    let actor = Actor {
        kind: ActorKind::Person,
        id: "person:test".into(),
        name: "Test".into(),
        simulated: false,
    };
    let mut live = store.subscribe();
    assert!(store.spaces(None).await.unwrap().is_empty());
    store.apply_profile("profile:lawyer", &actor).await.unwrap();
    assert_eq!(live.recv().await.unwrap().name, EventName::ProfileApplied);
    store.apply_profile("profile:lawyer", &actor).await.unwrap();
    assert_eq!(store.spaces(Some("profile:lawyer")).await.unwrap().len(), 3);
    let now = store::now();
    let item = Item {
        id: "item:fixture".into(),
        kind: ItemKind::Task,
        title: "Tarea de ejemplo".into(),
        description: Some("Descripción".into()),
        status: ItemStatus::Todo,
        space_id: "space:procesos".into(),
        project_id: None,
        assignee: None,
        starts_at: None,
        ends_at: None,
        due_date: Some("2026-12-10".into()),
        calculation_id: None,
        estimated_minutes: None,
        priority: ItemPriority::Medium,
        tags: vec![],
        depends_on: vec![],
        recurrence: None,
        source: ItemSource::Manual,
        created_by: actor.clone(),
        updated_by: actor.clone(),
        created_at: now.clone(),
        updated_at: now,
    };
    assert!(store.insert_item(&item).await.unwrap());
    assert!(!store.insert_item(&item).await.unwrap());
    let created: Event = live.recv().await.unwrap();
    assert_eq!(created.name, EventName::ItemCreated);
    assert_eq!(created.actor, actor);
    assert_eq!(created.payload["actor"], json!(actor));
    assert_eq!(store.item(&item.id).await.unwrap(), item);
    assert_eq!(
        store
            .items(ItemFilter {
                status: Some(ItemStatus::Todo),
                kind: Some(ItemKind::Task),
                due_before: Some("2026-12-11".parse().unwrap()),
                ..ItemFilter::default()
            })
            .await
            .unwrap()
            .as_slice(),
        std::slice::from_ref(&item)
    );

    let patched = store
        .update_item(
            &item.id,
            serde_json::from_value(json!({"description": null})).unwrap(),
            &actor,
        )
        .await
        .unwrap();
    assert_eq!(patched.description, None);

    let moved = store
        .move_item(&item.id, ItemStatus::Done, Some(1.0), &actor)
        .await
        .unwrap();
    assert_eq!(moved.status, ItemStatus::Done);
    assert_eq!(store.item(&item.id).await.unwrap(), moved);
    let logged = store.events(None).await.unwrap();
    assert_eq!(logged.len(), 4);
    assert_eq!(logged[1].id, created.id);
    assert_eq!(logged[2].payload["changed"], json!(["description"]));
    assert_eq!(logged[3].name, EventName::ItemMoved);
    assert_eq!(logged[3].payload["from"], "todo");
    assert_eq!(logged[3].payload["to"], "done");
    store.delete_item(&item.id, &actor).await.unwrap();
    assert!(matches!(
        store.item(&item.id).await,
        Err(StoreError::NotFound)
    ));
}
