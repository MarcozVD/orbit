//! In-process delivery of committed events.
use chrono::{SecondsFormat, Utc};
use orbit_core::{Actor, EventId, EventName};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use tokio::sync::broadcast;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Event {
    pub id: EventId,
    pub name: EventName,
    pub actor: Actor,
    pub payload: Map<String, Value>,
    pub at: String,
}

impl Event {
    pub fn new(
        name: EventName,
        actor: &Actor,
        fields: impl IntoIterator<Item = (&'static str, Value)>,
    ) -> Self {
        let mut payload = fields
            .into_iter()
            .map(|(key, value)| (key.into(), value))
            .collect::<Map<_, _>>();
        payload.insert("actor".into(), serde_json::json!(actor));
        Self {
            id: Uuid::new_v4().to_string(),
            name,
            actor: actor.clone(),
            payload,
            at: Utc::now().to_rfc3339_opts(SecondsFormat::Nanos, true),
        }
    }
}

#[derive(Clone)]
pub struct EventBus(broadcast::Sender<Event>);

impl Default for EventBus {
    fn default() -> Self {
        Self(broadcast::channel(256).0)
    }
}

impl EventBus {
    pub fn subscribe(&self) -> broadcast::Receiver<Event> {
        self.0.subscribe()
    }

    pub fn publish(&self, event: Event) {
        // Subscribers are optional. Durable delivery is available through the store.
        let _ = self.0.send(event);
    }
}
