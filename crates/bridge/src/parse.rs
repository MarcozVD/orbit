mod handoff;

pub(super) use handoff::read as handoff;

use orbit_core::{Actor, ActorKind, ItemStatus, RunStatus};
use store::{BridgeLog, BridgeRun, BridgeSnapshot, BridgeTask, QuestionDraft, BRIDGE_PROJECT_ID};
use uuid::Uuid;

pub(super) fn plan(document: &str, snapshot: &mut BridgeSnapshot) {
    let mut in_tasks = false;
    let mut columns = Vec::new();
    for line in visible_lines(document) {
        if line.starts_with("## ") {
            in_tasks = line.trim_start_matches("## ").trim() == "Tareas";
            columns.clear();
        }
        if !in_tasks || !line.starts_with('|') {
            continue;
        }
        let row = table_cells(line);
        if row
            .first()
            .is_some_and(|cell| cell.eq_ignore_ascii_case("ID"))
        {
            columns = row.iter().map(|cell| cell.to_lowercase()).collect();
            continue;
        }
        let cell = |names: &[&str]| {
            columns
                .iter()
                .position(|label| names.contains(&label.as_str()))
                .and_then(|index| row.get(index))
                .map(|cell| cell.trim_matches('`').trim())
        };
        let (Some(key), Some(title), Some(status)) = (
            cell(&["id"]).and_then(task_key),
            cell(&["tarea", "título", "descripción"]).filter(|text| !text.is_empty()),
            cell(&["estado"]).and_then(item_status),
        ) else {
            continue;
        };
        let mut actors = cell(&["agente", "responsable"])
            .into_iter()
            .flat_map(|agents| agents.split(" + "))
            .filter_map(actor)
            .collect::<Vec<_>>();
        for actor in &actors {
            remember(snapshot, actor);
        }
        let assignee = actors.drain(..).next();
        let mut tags = vec![format!("task:{key}")];
        for (column, label) in [("rama", "branch"), ("paso de demo", "demo")] {
            if let Some(value) = cell(&[column]).filter(|value| meaningful(value)) {
                tags.push(format!("{label}:{value}"));
            }
        }
        let task = BridgeTask {
            key,
            title: title.into(),
            status,
            assignee,
            tags,
            fingerprint: fingerprint(line),
        };
        if let Some(previous) = snapshot
            .tasks
            .iter_mut()
            .find(|entry| entry.key == task.key)
        {
            *previous = task;
        } else {
            snapshot.tasks.push(task);
        }
    }
}

pub(super) fn log(document: &str, snapshot: &mut BridgeSnapshot) {
    for line in visible_lines(document) {
        let entry = line.trim_start_matches("- ").trim();
        let (actor, task, status, text) = if entry.contains(" | ") {
            let columns: Vec<_> = entry.splitn(5, '|').map(str::trim).collect();
            let [time, name, key, state, text] = columns.as_slice() else {
                continue;
            };
            if !is_clock(time) {
                continue;
            }
            let Some(actor) = actor(name) else {
                continue;
            };
            (
                actor,
                task_key(key),
                item_status(state)
                    .map(run_from_item)
                    .or_else(|| run_status(state)),
                *text,
            )
        } else {
            let columns: Vec<_> = entry.splitn(3, '·').map(str::trim).collect();
            let [date, name, text] = columns.as_slice() else {
                continue;
            };
            if !date
                .get(..10)
                .is_some_and(|date| date.parse::<chrono::NaiveDate>().is_ok())
            {
                continue;
            }
            let Some(actor) = actor(name) else {
                continue;
            };
            let task = text
                .split(|ch: char| !ch.is_ascii_alphanumeric())
                .find_map(task_key);
            (actor, task, None, *text)
        };
        if text.is_empty() {
            continue;
        }
        remember(snapshot, &actor);
        let run = BridgeRun {
            id: run_id(task.as_deref(), &actor),
            task,
            actor: actor.clone(),
            status: status.unwrap_or(RunStatus::Running),
        };
        snapshot.logs.push(BridgeLog {
            id: fingerprint(entry),
            run,
            text: text.into(),
        });
        if let Some(text) = question_text(text) {
            push_question(
                snapshot,
                &actor,
                text,
                &format!("log:{}", fingerprint(entry)),
            );
        }
    }
}

pub(super) fn channel(document: &str, snapshot: &mut BridgeSnapshot) {
    let mut context = String::new();
    let mut speaker = None;
    let mut first_escalation_line = false;
    for line in visible_lines(document) {
        if let Some(heading) = line.strip_prefix("### ") {
            let columns: Vec<_> = heading.split('·').map(str::trim).collect();
            speaker = columns
                .get(2)
                .and_then(|route| route.split_once('→'))
                .and_then(|(name, _)| actor(name));
            context = heading.to_owned();
            first_escalation_line = columns
                .last()
                .is_some_and(|kind| kind.eq_ignore_ascii_case("ESCALA"));
            continue;
        }
        if let Some(text) = question_text(line) {
            push_question(
                snapshot,
                &speaker.clone().unwrap_or_else(team_actor),
                text,
                &context,
            );
            first_escalation_line = false;
        } else if first_escalation_line && !line.starts_with('#') {
            push_question(
                snapshot,
                &speaker.clone().unwrap_or_else(team_actor),
                line,
                &context,
            );
            first_escalation_line = false;
        }
    }
}

pub(super) fn questions(name: &str, document: &str, snapshot: &mut BridgeSnapshot) {
    for line in visible_lines(document) {
        if let Some(text) = question_text(line) {
            push_question(snapshot, &team_actor(), text, name);
        }
    }
}

fn visible_lines(document: &str) -> impl Iterator<Item = &str> {
    let mut fence = None;
    document
        .lines()
        .map(str::trim)
        .filter(move |line| match line.get(..3) {
            Some(marker @ ("```" | "~~~")) if fence.is_none() => {
                fence = Some(marker);
                false
            }
            Some(marker) if fence == Some(marker) => {
                fence = None;
                false
            }
            _ => fence.is_none() && !line.is_empty(),
        })
}

fn table_cells(line: &str) -> Vec<String> {
    let mut cells = Vec::new();
    let mut cell = String::new();
    let mut chars = line.trim_start_matches('|').chars().peekable();
    while let Some(ch) = chars.next() {
        match ch {
            '\\' if chars.peek() == Some(&'|') => {
                chars.next();
                cell.push('|');
            }
            '|' => {
                cells.push(cell.trim().to_owned());
                cell.clear();
            }
            _ => cell.push(ch),
        }
    }
    if !cell.trim().is_empty() {
        cells.push(cell.trim().to_owned());
    }
    cells
}

fn question_text(line: &str) -> Option<&str> {
    let line = line.strip_prefix("- ").unwrap_or(line);
    let text = line.strip_prefix("PREGUNTA ")?;
    let (text, recipient) = text.rsplit_once('→')?;
    (recipient.trim() == "@usuario")
        .then_some(text.trim())
        .filter(|text| !text.is_empty())
}

fn push_question(snapshot: &mut BridgeSnapshot, actor: &Actor, text: &str, context: &str) {
    let text = text.trim();
    if text.is_empty() || text.len() > 8_192 || text.chars().any(char::is_control) {
        return;
    }
    let id = fingerprint(&format!("{context}\n{}\n{text}", actor.id));
    remember(snapshot, actor);
    snapshot.questions.push((
        id,
        QuestionDraft {
            from: actor.clone(),
            text: text.into(),
            options: Vec::new(),
            project_id: Some(BRIDGE_PROJECT_ID.into()),
        },
    ));
}

fn is_clock(value: &str) -> bool {
    chrono::NaiveTime::parse_from_str(value, "%H:%M").is_ok()
}

fn task_key(text: &str) -> Option<String> {
    let (number, suffix) = text
        .strip_prefix('T')?
        .split_at(text[1..].bytes().take_while(u8::is_ascii_digit).count());
    (!number.is_empty()
        && suffix.len() <= 1
        && suffix.bytes().all(|byte| byte.is_ascii_lowercase()))
    .then(|| text.to_owned())
}

fn actor(text: &str) -> Option<Actor> {
    let name = text.trim().trim_matches('`').trim_matches('*').trim();
    if !meaningful(name) || name.len() > 180 || name.chars().any(char::is_control) {
        return None;
    }
    let lower = name.to_lowercase();
    let kind =
        if lower.contains("orquestador") || lower.contains("orchestrator") || lower == "herdr" {
            ActorKind::Orchestrator
        } else {
            ActorKind::Agent
        };
    let simulated = lower.contains("(simulado)")
        || lower.contains("[simulado]")
        || lower.ends_with(" simulado");
    Some(Actor {
        id: format!("bridge:{lower}"),
        name: name.into(),
        kind,
        simulated,
    })
}

fn meaningful(value: &str) -> bool {
    !matches!(value, "" | "—" | "-" | "<…>") && !value.starts_with('<')
}

fn team_actor() -> Actor {
    Actor {
        id: "bridge:equipo".into(),
        name: "Equipo de agentes".into(),
        kind: ActorKind::Agent,
        simulated: false,
    }
}

fn remember(snapshot: &mut BridgeSnapshot, actor: &Actor) {
    snapshot.agents.insert(actor.id.clone(), actor.clone());
}

fn run_id(task: Option<&str>, actor: &Actor) -> String {
    format!(
        "run:bridge:{}",
        fingerprint(&format!("{}:{}", task.unwrap_or("-"), actor.id))
    )
}

pub(super) fn fingerprint(text: &str) -> String {
    Uuid::new_v5(&Uuid::NAMESPACE_OID, text.as_bytes()).to_string()
}

fn item_status(text: &str) -> Option<ItemStatus> {
    let text = text.trim().to_lowercase();
    let mapped = [
        ("⏳", ItemStatus::Backlog),
        ("🔄", ItemStatus::InProgress),
        ("🧪", ItemStatus::InProgress),
        ("🔀", ItemStatus::InProgress),
        ("✅", ItemStatus::Done),
        ("🕳", ItemStatus::Done),
        ("✂", ItemStatus::Cancelled),
        ("⛔", ItemStatus::Blocked),
    ];
    if let Some((_, status)) = mapped.iter().find(|(prefix, _)| text.starts_with(prefix)) {
        return Some(*status);
    }
    match text.as_str() {
        "backlog" | "pendiente" => Some(ItemStatus::Backlog),
        "todo" | "por hacer" => Some(ItemStatus::Todo),
        "in_progress" | "en curso" => Some(ItemStatus::InProgress),
        "done" | "hecho" | "aprobado" => Some(ItemStatus::Done),
        "blocked" | "bloqueado" => Some(ItemStatus::Blocked),
        "cancelled" | "cancelado" | "recortado" => Some(ItemStatus::Cancelled),
        _ => None,
    }
}

fn run_from_item(status: ItemStatus) -> RunStatus {
    match status {
        ItemStatus::Backlog | ItemStatus::Todo => RunStatus::Queued,
        ItemStatus::InProgress => RunStatus::Running,
        ItemStatus::Done => RunStatus::Done,
        ItemStatus::Blocked => RunStatus::Failed,
        ItemStatus::Cancelled => RunStatus::Cancelled,
    }
}

fn run_status(text: &str) -> Option<RunStatus> {
    let status = text.split(" (").next()?.trim().to_lowercase();
    match status.as_str() {
        "hecho" | "aprobado" | "done" => Some(RunStatus::Done),
        "rechazado" | "bloqueado" | "timebox" | "failed" => Some(RunStatus::Failed),
        "cancelado" | "cancelled" => Some(RunStatus::Cancelled),
        "parcial" | "en curso" | "en progreso" | "running" => Some(RunStatus::Running),
        "esperando respuesta" | "waiting_answer" => Some(RunStatus::WaitingAnswer),
        "esperando aprobación" | "waiting_approval" => Some(RunStatus::WaitingApproval),
        "pendiente" | "queued" => Some(RunStatus::Queued),
        _ => item_status(&status).map(run_from_item),
    }
}
