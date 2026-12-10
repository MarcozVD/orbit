use chrono::{DateTime, FixedOffset, NaiveDate};
use orbit_core::{Item, Notice, NoticeKind, ProposedBlock};
use serde_json::{json, Value};
use uuid::Uuid;

pub(super) fn client_names_from_env() -> bool {
    matches!(
        std::env::var("ORBIT_NOTICE_NAMES").as_deref(),
        Ok("1") | Ok("true") | Ok("on") | Ok("yes")
    )
}

pub(super) fn deadline_with_names(
    item: &Item,
    due: NaiveDate,
    local: DateTime<FixedOffset>,
    block: Option<ProposedBlock>,
    project: Option<&str>,
    client_names: bool,
) -> Notice {
    let when = if due == local.date_naive() {
        "Hoy vence"
    } else {
        "Mañana vence"
    };
    let what = match project {
        Some(project) if client_names => format!("el término del proceso {project}"),
        // L4.10: with names off, not even the item title goes out when it belongs to a client.
        Some(_) => "uno de tus vencimientos".to_string(),
        None => format!("«{}»", item.title),
    };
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
            ("title", json!(item.title)),
            ("due_date", json!(due)),
            ("calculation_id", json!(item.calculation_id)),
        ],
        block,
    )
}

/// HUECO: §11 todavía no tiene `NoticeKind::reminder`; el CONTRATO está pedido (canal 17:32).
/// Mientras tanto el recordatorio viaja con el kind `deadline_soon` y el mensaje empieza por
/// «[Orbit] Recordatorio:». Al aprobarse el tipo, esta constante y la carga mínima cambian,
/// sin tocar el motor ni la interfaz.
const REMINDER_KIND: NoticeKind = NoticeKind::DeadlineSoon;

pub(super) fn reminder(
    item: &Item,
    at: DateTime<FixedOffset>,
    local: DateTime<FixedOffset>,
) -> Notice {
    new_notice(
        REMINDER_KIND,
        local,
        format!("[Orbit] Recordatorio: {}", item.title),
        [
            ("item_id", json!(item.id)),
            ("title", json!(item.title)),
            ("at", json!(at.to_rfc3339())),
            ("due_date", json!(item.due_date)),
            ("calculation_id", json!(item.calculation_id)),
        ],
        None,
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

#[cfg(test)]
mod tests {
    use chrono::TimeZone;
    use orbit_core::{Actor, ActorKind, ItemKind, ItemPriority, ItemSource, ItemStatus};

    use super::*;

    fn item(title: &str) -> Item {
        let now = "2026-09-10T07:30:00-05:00".to_string();
        let actor = Actor {
            kind: ActorKind::System,
            id: "system:test".into(),
            name: "Orbit".into(),
            simulated: false,
        };
        Item {
            id: "item:1".into(),
            title: title.into(),
            kind: ItemKind::Deadline,
            source: ItemSource::Manual,
            description: None,
            status: ItemStatus::Todo,
            space_id: "space:procesos".into(),
            project_id: Some("project:perez".into()),
            assignee: None,
            starts_at: None,
            ends_at: None,
            due_date: Some("2026-09-11".into()),
            calculation_id: None,
            estimated_minutes: None,
            priority: ItemPriority::Medium,
            tags: vec![],
            depends_on: vec![],
            recurrence: None,
            created_by: actor.clone(),
            updated_by: actor,
            created_at: now.clone(),
            updated_at: now,
        }
    }

    fn midday() -> DateTime<FixedOffset> {
        FixedOffset::west_opt(5 * 3_600)
            .unwrap()
            .with_ymd_and_hms(2026, 9, 10, 7, 30, 0)
            .unwrap()
    }

    #[test]
    fn keeps_client_names_out_of_the_message_by_default() {
        let notice = deadline_with_names(
            &item("Recurso de reposición"),
            "2026-09-11".parse().unwrap(),
            midday(),
            None,
            Some("Pérez Demo"),
            false,
        );
        assert!(notice.message.contains("uno de tus vencimientos"));
        assert!(!notice.message.contains("Pérez"));
        assert!(!notice.message.contains("Gómez"));
    }

    #[test]
    fn includes_the_project_name_only_when_the_person_turns_it_on() {
        let notice = deadline_with_names(
            &item("Recurso de reposición"),
            "2026-09-11".parse().unwrap(),
            midday(),
            None,
            Some("Pérez Demo"),
            true,
        );
        assert!(notice
            .message
            .contains("el término del proceso Pérez Demo"));
    }
}
