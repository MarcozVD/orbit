//! Layer 8: observability. One record per call, with agent, model, tokens, time, estimated cost
//! and error — and **never the content** (D80).
//!
//! Records are appended as JSON lines to a file the operator mounts, and mirrored to the tracing
//! log. `/metrics` exposes the same counters aggregated, in the shape `apps/cloud` can read.

use std::collections::BTreeMap;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use serde_json::{json, Value};

/// One call of one agent. No text of the person's documents passes through here.
#[derive(Debug, Clone, Serialize)]
pub struct Record {
    pub request_id: String,
    /// Opaque account id from the verified token (`sub`), for support and quota.
    pub account: String,
    pub plan: String,
    pub agent: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub provider: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
    pub tokens_in: u64,
    pub tokens_out: u64,
    pub ms: u64,
    pub cost_usd: f64,
    pub cached: bool,
    /// Our own message, already scrubbed. Never the provider body.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Default, Clone, Serialize)]
pub struct Aggregate {
    pub requests: u64,
    pub errors: u64,
    pub cached: u64,
    pub tokens_in: u64,
    pub tokens_out: u64,
    pub estimated_cost_usd: f64,
    pub latency_ms_total: u64,
}

impl Aggregate {
    fn add(&mut self, record: &Record) {
        self.requests += 1;
        if record.error.is_some() {
            self.errors += 1;
        }
        if record.cached {
            self.cached += 1;
        }
        self.tokens_in += record.tokens_in;
        self.tokens_out += record.tokens_out;
        self.estimated_cost_usd += record.cost_usd;
        self.latency_ms_total += record.ms;
    }
}

#[derive(Default)]
struct Totals {
    all: Aggregate,
    by_agent: BTreeMap<String, Aggregate>,
    by_model: BTreeMap<String, Aggregate>,
}

/// Process-local counters for `/metrics`.
#[derive(Default)]
pub struct Metrics {
    totals: Mutex<Totals>,
}

impl Metrics {
    pub fn observe(&self, record: &Record) {
        let mut totals = self
            .totals
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        totals.all.add(record);
        totals
            .by_agent
            .entry(record.agent.clone())
            .or_default()
            .add(record);
        if let Some(model) = &record.model {
            totals
                .by_model
                .entry(format!(
                    "{}/{}",
                    record.provider.as_deref().unwrap_or("?"),
                    model
                ))
                .or_default()
                .add(record);
        }
    }

    pub fn snapshot(&self) -> Value {
        let totals = self
            .totals
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        json!({
            "requests": totals.all.requests,
            "errors": totals.all.errors,
            "cached": totals.all.cached,
            "tokens_in": totals.all.tokens_in,
            "tokens_out": totals.all.tokens_out,
            "estimated_cost_usd": totals.all.estimated_cost_usd,
            "latency_ms_total": totals.all.latency_ms_total,
            "by_agent": totals.by_agent,
            "by_model": totals.by_model,
        })
    }
}

/// Writes the records. A file is optional: tracing is always there for `docker logs`.
pub struct Recorder {
    file: Option<Mutex<std::fs::File>>,
    path: Option<PathBuf>,
    metrics: Metrics,
}

impl Recorder {
    /// Opens the record file in append mode, creating it when missing. A path that cannot be
    /// opened is a warning, not a reason to stop serving (the tracing log still has the records).
    pub fn new(path: Option<PathBuf>) -> Self {
        let file = path.as_ref().and_then(|path| {
            match std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(path)
            {
                Ok(file) => Some(Mutex::new(file)),
                Err(error) => {
                    tracing::warn!(%error, path = %path.display(), "records file could not be opened; using the log only");
                    None
                }
            }
        });
        Self {
            file,
            path,
            metrics: Metrics::default(),
        }
    }

    /// Appends one record. The caller has already scrubbed it (no keys, no content).
    pub fn record(&self, record: &Record) {
        self.metrics.observe(record);
        tracing::info!(
            request_id = %record.request_id,
            account = %record.account,
            plan = %record.plan,
            agent = %record.agent,
            provider = record.provider.as_deref().unwrap_or(""),
            model = record.model.as_deref().unwrap_or(""),
            tokens_in = record.tokens_in,
            tokens_out = record.tokens_out,
            ms = record.ms,
            cost_usd = record.cost_usd,
            cached = record.cached,
            error = record.error.as_deref().unwrap_or(""),
            "agent call"
        );
        let Some(file) = &self.file else {
            return;
        };
        let Ok(line) = serde_json::to_string(record) else {
            return;
        };
        let mut file = file.lock().unwrap_or_else(|poison| poison.into_inner());
        if let Err(error) = writeln!(file, "{line}") {
            tracing::warn!(%error, path = ?self.path.as_ref().map(|p| p.display().to_string()), "record could not be written");
        }
    }

    pub fn metrics(&self) -> &Metrics {
        &self.metrics
    }
}

static SEQUENCE: AtomicU64 = AtomicU64::new(0);

/// A request id that is unique enough for one process and leaks nothing.
pub fn request_id() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    let sequence = SEQUENCE.fetch_add(1, Ordering::Relaxed);
    format!("{nanos:x}-{sequence:x}")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(agent: &str, model: &str, cached: bool) -> Record {
        Record {
            request_id: request_id(),
            account: "u1".into(),
            plan: "free".into(),
            agent: agent.into(),
            provider: Some("tokenharbor".into()),
            model: Some(model.into()),
            tokens_in: 10,
            tokens_out: 5,
            ms: 30,
            cost_usd: 0.0,
            cached,
            error: None,
        }
    }

    #[test]
    fn metrics_aggregate_by_agent_and_model() {
        let recorder = Recorder::new(None);
        recorder.record(&record("lector", "flash", false));
        recorder.record(&record("lector", "flash", true));
        recorder.record(&record("sintetizador", "flash", false));
        let snapshot = recorder.metrics().snapshot();
        assert_eq!(snapshot["requests"], 3);
        assert_eq!(snapshot["cached"], 1);
        assert_eq!(snapshot["by_agent"]["lector"]["requests"], 2);
        assert_eq!(snapshot["by_model"]["tokenharbor/flash"]["requests"], 3);
    }

    #[test]
    fn a_record_has_no_content_field() {
        let printed = serde_json::to_string(&record("lector", "flash", false)).expect("json");
        assert!(!printed.contains("documento"));
        assert!(printed.contains("\"agent\":\"lector\""));
        let keys: Value = serde_json::from_str(&printed).expect("json");
        assert!(keys.get("content").is_none());
        assert!(keys.get("text").is_none());
    }

    #[test]
    fn records_are_appended_as_one_json_object_per_line() {
        let dir = std::env::temp_dir().join(format!("agentd-records-{}", request_id()));
        std::fs::create_dir_all(&dir).expect("dir");
        let path = dir.join("records.jsonl");
        let recorder = Recorder::new(Some(path.clone()));
        recorder.record(&record("lector", "flash", false));
        recorder.record(&record("clasificador", "flash", false));
        let text = std::fs::read_to_string(&path).expect("file");
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 2);
        for line in lines {
            let parsed: Value = serde_json::from_str(line).expect("json line");
            assert!(parsed.get("agent").is_some());
        }
        let _ = std::fs::remove_dir_all(&dir);
    }
}
