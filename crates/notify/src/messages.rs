use chrono::{DateTime, FixedOffset, NaiveDate};
use orbit_core::{Item, Notice, NoticeKind, ProposedBlock};
use serde_json::{json, Value};
use uuid::Uuid;

pub(super) fn deadline(
    item: &Item,
    due: NaiveDate,
    local: DateTime<FixedOffset>,
    block: Option<ProposedBlock>,
    project: Option<&str>,
) -> Notice {
    let when = if due == local.date_naive() {
        "Hoy vence"
    } else {
        "Mañana vence"
    };
    let what = project.map_or_else(
        || format!("«{}»", item.title),
        |project| format!("el término del proceso {project}"),
    );
    let mut message = format!("[Orbit] {when} {what} ({due}).");
    if let Some((block, start)) = block.as_ref().and_then(|block| {
        DateTime::parse_from_rfc3339(&block.start)
            .ok()
            .map(|start| (block, start))
    }) {
        let date = start.date_naive();
        let hour = start.format("%H:%M");
        let id = &block.id;
        message.push_str(&format!(
                "\n¿Te reservo una hora el {date} a las {hour}?\nResponde: SÍ {id}  ·  NO {id}  ·  OTRA {id}"
            ));
    }
    new_notice(
        NoticeKind::DeadlineSoon,
        local,
        message,
        [
            ("item_id", json!(item.id)),
            ("space_id", json!(item.space_id)),
            ("title", json!(item.title)),
            ("due_date", json!(due)),
            ("calculation_id", json!(item.calculation_id)),
        ],
        block,
    )
}

pub(super) fn digest(
    local: DateTime<FixedOffset>,
    events: &[&Item],
    due_soon: &[&Item],
    suggested_blocks: Vec<ProposedBlock>,
) -> Notice {
    let day = local.date_naive();
    new_notice(
        NoticeKind::DailyDigest,
        local,
        format!(
            "[Orbit] Resumen del {day}. Eventos: {}. Vencimientos próximos: {}.",
            events.len(),
            due_soon.len(),
        ),
        [
            ("date", json!(day)),
            ("events", json!(events)),
            ("due_soon", json!(due_soon)),
            ("suggested_blocks", json!(suggested_blocks)),
        ],
        None,
    )
}

pub(super) fn reminder(
    item: &Item,
    at: DateTime<FixedOffset>,
    local: DateTime<FixedOffset>,
) -> Notice {
    new_notice(
        NoticeKind::Reminder,
        local,
        format!("[Orbit] Recordatorio: {}", item.title),
        [
            ("item_id", json!(item.id)),
            ("title", json!(item.title)),
            ("at", json!(at.to_rfc3339())),
        ],
        None,
    )
}

fn new_notice<const N: usize>(
    kind: NoticeKind,
    local: DateTime<FixedOffset>,
    message: String,
    fields: [(&str, Value); N],
    proposed_block: Option<ProposedBlock>,
) -> Notice {
    Notice {
        id: Uuid::new_v4().to_string(),
        kind,
        sent_at: local.to_rfc3339(),
        message,
        payload: fields
            .into_iter()
            .map(|(key, value)| (key.into(), value))
            .collect(),
        proposed_block,
        answer: None,
    }
}
