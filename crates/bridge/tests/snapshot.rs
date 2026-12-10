use std::{fs, path::PathBuf, time::Duration};

use bridge::BridgeRuntime;
use chrono::{DateTime, Local, SecondsFormat};
use orbit_core::{Actor, ActorKind, EventName, ItemStatus, QuestionState, RunStatus};
use store::{ItemFilter, RunFilter, Store, StoreError};
use uuid::Uuid;

struct TeamCopy(PathBuf);

impl TeamCopy {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!("orbit-bridge-{}", Uuid::new_v4()));
        fs::create_dir_all(path.join("handoffs")).unwrap();
        Self(path)
    }

    fn put(&self, name: &str, contents: &str) {
        fs::write(self.0.join(name), contents).unwrap();
    }
}

impl Drop for TeamCopy {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap();
    }
}

const PLAN: &str = "## Tareas previas
| ID | Tarea | Estado |
| T100 | Fuera de alcance | ✅ |

## Tareas
| ID | Tarea | Agente | Rama | Paso de demo | Estado |
|---|---|---|---|---|---|
| T1 | Preparar núcleo | integrador | feat/core | 2 | ⏳ |
| T2a | Revisar \\| casos | qa-demo | feat/qa | 3 | 🔄 |
| T3 | Prueba | qa-demo | feat/qa | 3 | 🧪 |
| T4 | Publicación | integrador | feat/core | 3 | 🔀 |
| T5 | Terminada | líder | feat/core | 3 | ✅ |
| T6 | Hueco | integrador | feat/core | 3 | 🕳️ |
| T7 | Recortada | líder | — | — | ✂️ |
| T8 | Bloqueada | builder (simulado) | feat/core | 6 | ⛔ |
";

fn person() -> Actor {
    Actor {
        kind: ActorKind::Person,
        id: "person:test".into(),
        name: "Persona".into(),
        simulated: false,
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn imports_fixture_idempotently_and_updates_in_under_two_seconds() {
    let team = TeamCopy::new();
    team.put("PLAN.md", PLAN);
    team.put(
        "log.md",
        "14:00 | integrador | T1 | 🔄 | Construcción iniciada\n\
                         - 2026-12-10 · integrador · T1 compiló\nesta línea es desconocida\n",
    );
    team.put("handoffs/T1-integrador.md", "# T1 — integrador — HECHO\n");
    team.put(
        "handoffs/T2a-qa-demo.md",
        "# Handoff T2a — qa-demo: revisión\n\n## Hecho\n",
    );
    team.put("canal.md", "### 14:15 · T2a · qa-demo → líder · ESCALA\n\nConfirma el alcance.\n\n\
                        ### 14:16 · T2a · qa-demo → líder · AVISO\nPREGUNTA ¿Seguimos? → @usuario\n");
    team.put(".env", "PREGUNTA Archivo ajeno → @usuario\n");

    let store = Store::memory().await.unwrap();
    let runtime = BridgeRuntime::start(store.clone(), &team.0).await.unwrap();
    let before = store.events(None).await.unwrap();
    let items = store
        .items(ItemFilter {
            project_id: Some(bridge::BRIDGE_PROJECT_ID.into()),
            ..ItemFilter::default()
        })
        .await
        .unwrap();
    assert_eq!(items.len(), 8);
    assert_eq!(
        items.iter().map(|item| item.status).collect::<Vec<_>>(),
        [
            ItemStatus::Backlog,
            ItemStatus::InProgress,
            ItemStatus::InProgress,
            ItemStatus::InProgress,
            ItemStatus::Done,
            ItemStatus::Done,
            ItemStatus::Cancelled,
            ItemStatus::Blocked,
        ]
    );
    assert!(items[1].title.contains("Revisar | casos"));
    assert!(items[1].tags.contains(&"branch:feat/qa".into()));
    assert!(items[7].assignee.as_ref().unwrap().simulated);
    assert_eq!(items[0].assignee.as_ref().unwrap().id, "bridge:integrador");
    let runs = store
        .runs(RunFilter {
            status: Some(RunStatus::Done),
            ..RunFilter::default()
        })
        .await
        .unwrap();
    assert_eq!(runs.len(), 2);
    let core_run = runs
        .iter()
        .find(|run| run.item_id.as_deref() == Some("item:bridge:T1"))
        .unwrap();
    assert_eq!(core_run.logs, ["Construcción iniciada", "T1 compiló"]);
    assert_eq!(
        store
            .questions(Some(QuestionState::Pending))
            .await
            .unwrap()
            .len(),
        2
    );
    assert!(before
        .iter()
        .any(|event| event.name == EventName::AgentConnected
            && event.actor.id == "bridge:integrador"));
    assert!(before
        .iter()
        .any(|event| event.name == EventName::RunProgress));
    assert!(before
        .iter()
        .any(|event| event.name == EventName::RunFinished));

    runtime.shutdown().await;
    let runtime = BridgeRuntime::start(store.clone(), &team.0).await.unwrap();
    assert_eq!(store.events(None).await.unwrap().len(), before.len());

    let mut events = store.subscribe();
    let replacement = team.0.join("PLAN.tmp");
    fs::write(
        &replacement,
        PLAN.replace("Preparar núcleo", "Núcleo listo")
            .replace("2 | ⏳", "2 | ✅"),
    )
    .unwrap();
    fs::rename(replacement, team.0.join("PLAN.md")).unwrap();
    let item = tokio::time::timeout(Duration::from_secs(2), async {
        loop {
            let event = events.recv().await.unwrap();
            if event.name == EventName::ItemMoved {
                break event.payload["item"].clone();
            }
        }
    })
    .await
    .unwrap();
    assert_eq!(item["status"], "done");
    assert_eq!(item["title"], "T1 · Núcleo listo");
    assert_eq!(item["updated_by"]["id"], "bridge:integrador");
    assert!(store.events(None).await.unwrap().iter().any(|event| {
        event.name == EventName::ItemUpdated
            && event.payload["item"]["title"] == "T1 · Núcleo listo"
    }));
    runtime.shutdown().await;
}

#[tokio::test]
async fn answers_once_and_preserves_the_existing_file() {
    let team = TeamCopy::new();
    team.put("canal.md", "PREGUNTA ¿Seguimos? → @usuario\n");
    team.put("respuestas.md", "Texto existente.\r\n");
    let store = Store::memory().await.unwrap();
    let runtime = BridgeRuntime::start(store.clone(), &team.0).await.unwrap();
    let bridge = runtime.bridge();
    let question = store.questions(None).await.unwrap().pop().unwrap();
    let (one, two) = tokio::join!(
        bridge.answer(question.id.clone(), "Sí".into(), person()),
        bridge.answer(question.id.clone(), "No".into(), person()),
    );
    assert_ne!(one.is_ok(), two.is_ok());
    let denied = if one.is_err() { one } else { two };
    assert!(matches!(
        denied,
        Err(bridge::BridgeError::Store(StoreError::Conflict))
    ));
    let content = fs::read_to_string(team.0.join("respuestas.md")).unwrap();
    assert!(content.starts_with("Texto existente.\r\n"));
    assert_eq!(content.matches(&question.id).count(), 1);
    let header = content
        .lines()
        .find_map(|line| line.strip_prefix("### "))
        .unwrap();
    let (stamp, id) = header.split_once(" · ").unwrap();
    assert_eq!(id, question.id);
    assert_eq!(
        stamp,
        DateTime::parse_from_rfc3339(stamp)
            .unwrap()
            .with_timezone(&Local)
            .to_rfc3339_opts(SecondsFormat::Secs, false)
    );
    assert!(content.contains("- **Pregunta:** ¿Seguimos?\n"));
    assert_eq!(
        fs::read_to_string(team.0.join("canal.md")).unwrap(),
        "PREGUNTA ¿Seguimos? → @usuario\n"
    );
    assert_eq!(
        store.question(&question.id).await.unwrap().state,
        QuestionState::Answered
    );
    let events = store.events(None).await.unwrap();
    assert_eq!(
        events
            .iter()
            .filter(|event| event.name == EventName::QuestionAnswered)
            .count(),
        1
    );
    runtime.shutdown().await;
}

#[tokio::test]
async fn rejects_traversal_and_a_linked_answers_file() {
    let team = TeamCopy::new();
    let outside = TeamCopy::new();
    team.put("canal.md", "PREGUNTA ¿Seguimos? → @usuario\n");
    outside.put("protected.md", "Fuera\n");
    let store = Store::memory().await.unwrap();
    assert!(
        BridgeRuntime::start(store.clone(), &team.0.join("handoffs/.."))
            .await
            .is_err()
    );
    fs::hard_link(outside.0.join("protected.md"), team.0.join("respuestas.md")).unwrap();
    let runtime = BridgeRuntime::start(store.clone(), &team.0).await.unwrap();
    let question = store.questions(None).await.unwrap().pop().unwrap();
    assert!(runtime
        .bridge()
        .answer(question.id.clone(), "Sí".into(), person())
        .await
        .is_err());
    assert_eq!(
        fs::read_to_string(outside.0.join("protected.md")).unwrap(),
        "Fuera\n"
    );
    assert_eq!(
        store.question(&question.id).await.unwrap().state,
        QuestionState::Pending
    );
    runtime.shutdown().await;
    // If the sink failed, restart should resume the first answer exactly once.
    fs::remove_file(team.0.join("respuestas.md")).unwrap();
    let runtime = BridgeRuntime::start(store.clone(), &team.0).await.unwrap();
    assert_eq!(
        store.question(&question.id).await.unwrap().state,
        QuestionState::Answered
    );
    let written = fs::read_to_string(team.0.join("respuestas.md")).unwrap();
    assert_eq!(written.matches(&question.id).count(), 1);
    assert!(written.contains("- **Respuesta:** Sí"));
    assert_eq!(
        fs::read_to_string(outside.0.join("protected.md")).unwrap(),
        "Fuera\n"
    );
    runtime.shutdown().await;
}

#[cfg(unix)]
#[tokio::test]
async fn rejects_a_symlink_to_an_outside_plan() {
    let team = TeamCopy::new();
    let outside = TeamCopy::new();
    outside.put("protected.md", PLAN);
    std::os::unix::fs::symlink(outside.0.join("protected.md"), team.0.join("PLAN.md")).unwrap();
    let store = Store::memory().await.unwrap();
    assert!(BridgeRuntime::start(store.clone(), &team.0).await.is_err());
    assert!(store.items(ItemFilter::default()).await.unwrap().is_empty());
}
