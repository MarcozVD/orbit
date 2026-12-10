//! Mirrors one team directory into Orbit and appends answers as plain Markdown.
mod folder;
mod parse;

use std::{path::Path, time::Duration};

use folder::TeamFolder;
use notify::{RecursiveMode, Watcher};
use orbit_core::{Actor, Question};
use store::{BridgeSnapshot, Store, StoreError};
use tokio::{
    sync::{mpsc, oneshot},
    task::JoinHandle,
};

pub use store::BRIDGE_PROJECT_ID;

#[derive(Debug, thiserror::Error)]
pub enum BridgeError {
    #[error(transparent)]
    Files(#[from] std::io::Error),
    #[error(transparent)]
    Watch(#[from] notify::Error),
    #[error(transparent)]
    Store(#[from] StoreError),
    #[error(transparent)]
    Task(#[from] tokio::task::JoinError),
}

#[derive(Clone)]
pub struct Bridge {
    folder: TeamFolder,
    store: Store,
    destination: String,
}

pub struct BridgeRuntime {
    bridge: Bridge,
    _watcher: notify::RecommendedWatcher,
    task: JoinHandle<()>,
    stop: Option<oneshot::Sender<()>>,
}

impl BridgeRuntime {
    pub async fn start(store: Store, directory: &Path) -> Result<Self, BridgeError> {
        let folder = TeamFolder::open(directory)?;
        let destination = uuid::Uuid::new_v5(
            &uuid::Uuid::NAMESPACE_OID,
            folder.path().as_os_str().as_encoded_bytes(),
        )
        .to_string();
        let bridge = Bridge {
            folder,
            store,
            destination,
        };
        let (wake, mut changes) = mpsc::channel(1);
        let mut watcher =
            notify::recommended_watcher(move |event: notify::Result<notify::Event>| {
                if event.as_ref().is_ok_and(|event| event.kind.is_access()) {
                    return;
                }
                let _ = wake.try_send(());
            })?;
        // A non-recursive watch never follows unrelated children of the configured directory.
        watcher.watch(bridge.folder.path(), RecursiveMode::NonRecursive)?;
        let mut last = bridge.refresh(None).await?;
        let mut answer_error = bridge.recover_answers().await.is_err();
        if answer_error {
            tracing::warn!("Orbit bridge could not write a pending answer");
        }
        let (stop, mut stopping) = oneshot::channel();
        let worker = bridge.clone();
        let task = tokio::spawn(async move {
            // Also catch nested handoff writes and editor saves missed by a platform watcher.
            let mut poll = tokio::time::interval(Duration::from_secs(1));
            poll.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
            loop {
                tokio::select! {
                    biased;
                    _ = &mut stopping => break,
                    event = changes.recv() => {
                        if event.is_none() { break; }
                        // Coalesce adjacent notifications from an editor save.
                        tokio::time::sleep(Duration::from_millis(55)).await;
                    }
                    _ = poll.tick() => {}
                }
                match worker.refresh(last.as_deref()).await {
                    Ok(next) => last = next,
                    Err(_) => {
                        tracing::warn!("Orbit bridge could not refresh the configured team folder")
                    }
                }
                let failed = worker.recover_answers().await.is_err();
                if failed && !answer_error {
                    tracing::warn!("Orbit bridge could not write a pending answer");
                }
                answer_error = failed;
            }
        });
        Ok(Self {
            bridge,
            _watcher: watcher,
            task,
            stop: Some(stop),
        })
    }

    pub fn bridge(&self) -> Bridge {
        self.bridge.clone()
    }

    pub async fn shutdown(mut self) {
        if let Some(stop) = self.stop.take() {
            let _ = stop.send(());
        }
        let _ = (&mut self.task).await;
    }
}

impl Drop for BridgeRuntime {
    fn drop(&mut self) {
        self.task.abort();
    }
}

impl Bridge {
    pub async fn answer(
        &self,
        id: String,
        answer: String,
        actor: Actor,
    ) -> Result<Question, BridgeError> {
        let worker = self.clone();
        // An HTTP disconnect must not release the writer transaction while its file append runs.
        tokio::spawn(async move {
            worker
                .store
                .prepare_answer(&id, &answer, &actor, &worker.destination)
                .await?;
            match worker.finish_answer(&id).await {
                Err(BridgeError::Store(StoreError::Conflict)) => {
                    // The recovery loop may finish this exact persisted intent first.
                    Ok(worker.store.question(&id).await?)
                }
                result => result,
            }
        })
        .await?
    }

    async fn finish_answer(&self, id: &str) -> Result<Question, BridgeError> {
        let folder = self.folder.clone();
        Ok(self
            .store
            .finish_answer(id, &self.destination, move |question, answer, at| {
                folder.append(question, answer, at)
            })
            .await?)
    }

    async fn recover_answers(&self) -> Result<(), BridgeError> {
        for id in self.store.pending_answers(&self.destination).await? {
            let worker = self.clone();
            match tokio::spawn(async move { worker.finish_answer(&id).await }).await? {
                Ok(_) | Err(BridgeError::Store(StoreError::Conflict)) => {}
                Err(error) => return Err(error),
            }
        }
        Ok(())
    }

    async fn refresh(&self, last: Option<&str>) -> Result<Option<String>, BridgeError> {
        let folder = self.folder.clone();
        let previous = last.map(str::to_owned);
        let (fingerprint, snapshot) = tokio::task::spawn_blocking(move || {
            let mut documents = Vec::new();
            for name in [
                "PLAN.md",
                "log.md",
                "canal.md",
                "DECISIONES.md",
                "HUECOS.md",
            ] {
                if let Some(text) = folder.read(name)? {
                    documents.push((name.to_owned(), text));
                }
            }
            for (name, text) in folder.read_handoffs()? {
                documents.push((format!("handoffs/{name}"), text));
            }
            let mut signature = String::new();
            for (name, document) in &documents {
                signature.push_str(&parse::fingerprint(name));
                signature.push_str(&parse::fingerprint(document));
            }
            let fingerprint = parse::fingerprint(&signature);
            if previous.as_deref() == Some(&fingerprint) {
                return Ok::<_, std::io::Error>((fingerprint, None));
            }
            let mut snapshot = BridgeSnapshot::default();
            for (name, document) in documents {
                match name.as_str() {
                    "PLAN.md" => {
                        parse::plan(&document, &mut snapshot);
                        parse::questions(&name, &document, &mut snapshot);
                    }
                    "log.md" => parse::log(&document, &mut snapshot),
                    "canal.md" => parse::channel(&document, &mut snapshot),
                    name if name.starts_with("handoffs/") => {
                        parse::handoff(name, &document, &mut snapshot)
                    }
                    _ => parse::questions(&name, &document, &mut snapshot),
                }
            }
            Ok((fingerprint, Some(snapshot)))
        })
        .await??;
        if let Some(snapshot) = snapshot {
            self.store.sync_bridge(snapshot).await?;
        }
        Ok(Some(fingerprint))
    }
}
