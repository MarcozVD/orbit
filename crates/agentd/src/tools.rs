//! Layer 3: the tools of the Planificador. The server **proposes**; it never touches the
//! person's data (D80). Each proposal is validated against the same schema the desktop app uses,
//! so the app only receives actions it can actually run.
//!
//! Registered tools: `compute_deadline`, `create_item`, `schedule_block`, `schedule_reminder`
//! (the names in `apps/desktop/src/assistant/tools.ts`; the brief's `plan_blocks` is
//! `schedule_block` today).

use chrono::{DateTime, NaiveDate};
use serde_json::{json, Map, Value};

use crate::guards::GuardError;

/// Tool names the Planificador may propose.
pub const NAMES: [&str; 4] = [
    "compute_deadline",
    "create_item",
    "schedule_block",
    "schedule_reminder",
];

/// OpenAI-style tool definitions for the `strong` level call.
pub fn defs() -> Value {
    json!([
        {
            "type": "function",
            "function": {
                "name": "compute_deadline",
                "description": "Calcula un vencimiento con las reglas verificadas del perfil. Devuelve fecha y explicación; la app lo confirma.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "start_date": { "type": "string", "description": "AAAA-MM-DD." },
                        "rule_id": { "type": "string", "description": "Id exacto de las reglas del perfil." },
                        "amount": { "type": "integer" },
                        "unit": { "type": "string", "enum": ["business_days", "calendar_days", "months"] }
                    },
                    "required": ["start_date"],
                    "additionalProperties": false
                }
            }
        },
        {
            "type": "function",
            "function": {
                "name": "create_item",
                "description": "Propone crear una actuación, entrega o tarea.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "title": { "type": "string" },
                        "space_id": { "type": "string" },
                        "kind": { "type": "string", "enum": ["task", "event", "deadline", "note", "milestone", "reminder", "time_block"] },
                        "project_id": { "type": ["string", "null"] },
                        "due_date": { "type": ["string", "null"], "description": "AAAA-MM-DD." }
                    },
                    "required": ["title", "space_id"],
                    "additionalProperties": false
                }
            }
        },
        {
            "type": "function",
            "function": {
                "name": "schedule_block",
                "description": "Propone reservar un bloque para trabajar antes de un vencimiento.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "starts_at": { "type": "string", "description": "ISO 8601 con zona." },
                        "ends_at": { "type": "string", "description": "ISO 8601 con zona." },
                        "title": { "type": "string" },
                        "space_id": { "type": "string" }
                    },
                    "required": ["starts_at", "ends_at", "title"],
                    "additionalProperties": false
                }
            }
        },
        {
            "type": "function",
            "function": {
                "name": "schedule_reminder",
                "description": "Propone programar un recordatorio.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "title": { "type": "string" },
                        "at": { "type": "string", "description": "ISO 8601 con zona." },
                        "in_minutes": { "type": "integer" }
                    },
                    "required": ["title"],
                    "additionalProperties": false
                }
            }
        }
    ])
}

/// Validates one proposed action: `{ "herramienta": ..., "argumentos": {...}, "titulo": ... }`.
pub fn validate(action: &Value) -> Result<(), GuardError> {
    let name = action
        .get("herramienta")
        .and_then(Value::as_str)
        .ok_or_else(|| GuardError::InvalidAction("sin herramienta".into()))?;
    if !NAMES.contains(&name) {
        return Err(GuardError::InvalidAction(format!(
            "herramienta desconocida: {name}"
        )));
    }
    let arguments = action
        .get("argumentos")
        .cloned()
        .unwrap_or_else(|| json!({}));
    let arguments = arguments
        .as_object()
        .ok_or_else(|| GuardError::InvalidAction("argumentos no es un objeto".into()))?;
    match name {
        "compute_deadline" => {
            only(arguments, &["start_date", "rule_id", "amount", "unit"])?;
            let start = required(arguments, "start_date")?;
            if !is_date(start) {
                return Err(GuardError::InvalidAction(
                    "start_date no es AAAA-MM-DD".into(),
                ));
            }
            if let Some(unit) = arguments.get("unit").and_then(Value::as_str) {
                if !matches!(unit, "business_days" | "calendar_days" | "months") {
                    return Err(GuardError::InvalidAction("unit no es válido".into()));
                }
            }
            if let Some(amount) = arguments.get("amount") {
                if !amount.is_i64() && !amount.is_u64() {
                    return Err(GuardError::InvalidAction("amount no es entero".into()));
                }
            }
        }
        "create_item" => {
            only(
                arguments,
                &["title", "space_id", "kind", "project_id", "due_date"],
            )?;
            non_empty(arguments, "title")?;
            non_empty(arguments, "space_id")?;
            if let Some(kind) = arguments.get("kind").and_then(Value::as_str) {
                let kinds = [
                    "task",
                    "event",
                    "deadline",
                    "note",
                    "milestone",
                    "reminder",
                    "time_block",
                ];
                if !kinds.contains(&kind) {
                    return Err(GuardError::InvalidAction("kind no es válido".into()));
                }
            }
            if let Some(due) = arguments.get("due_date") {
                if !due.is_null() && !due.as_str().is_some_and(is_date) {
                    return Err(GuardError::InvalidAction(
                        "due_date no es AAAA-MM-DD".into(),
                    ));
                }
            }
        }
        "schedule_block" => {
            only(arguments, &["starts_at", "ends_at", "title", "space_id"])?;
            non_empty(arguments, "title")?;
            if !is_iso(required(arguments, "starts_at")?)
                || !is_iso(required(arguments, "ends_at")?)
            {
                return Err(GuardError::InvalidAction(
                    "starts_at/ends_at no son ISO 8601".into(),
                ));
            }
        }
        "schedule_reminder" => {
            only(arguments, &["title", "at", "in_minutes"])?;
            non_empty(arguments, "title")?;
            if let Some(at) = arguments.get("at").and_then(Value::as_str) {
                if !is_iso(at) {
                    return Err(GuardError::InvalidAction("at no es ISO 8601".into()));
                }
            }
            if let Some(minutes) = arguments.get("in_minutes") {
                match minutes.as_u64() {
                    Some(value) if (1..=1_440).contains(&value) => {}
                    _ => {
                        return Err(GuardError::InvalidAction(
                            "in_minutes fuera de 1–1440".into(),
                        ))
                    }
                }
            }
        }
        _ => unreachable!("NAMES was checked above"),
    }
    Ok(())
}

fn only(arguments: &Map<String, Value>, allowed: &[&str]) -> Result<(), GuardError> {
    for key in arguments.keys() {
        if !allowed.contains(&key.as_str()) {
            return Err(GuardError::InvalidAction(format!(
                "argumento desconocido: {key}"
            )));
        }
    }
    Ok(())
}

fn required<'a>(arguments: &'a Map<String, Value>, key: &str) -> Result<&'a str, GuardError> {
    arguments
        .get(key)
        .and_then(Value::as_str)
        .ok_or_else(|| GuardError::InvalidAction(format!("falta {key}")))
}

fn non_empty(arguments: &Map<String, Value>, key: &str) -> Result<(), GuardError> {
    match required(arguments, key) {
        Ok(value) if !value.trim().is_empty() && value.chars().count() <= 300 => Ok(()),
        _ => Err(GuardError::InvalidAction(format!(
            "{key} vacío o demasiado largo"
        ))),
    }
}

fn is_date(value: &str) -> bool {
    NaiveDate::parse_from_str(value, "%Y-%m-%d").is_ok()
}

fn is_iso(value: &str) -> bool {
    DateTime::parse_from_rfc3339(value).is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn action(tool: &str, arguments: Value) -> Value {
        json!({ "herramienta": tool, "argumentos": arguments, "titulo": "Paso" })
    }

    #[test]
    fn the_four_tools_are_registered_with_schemas() {
        let defs = defs();
        let array = defs.as_array().expect("array");
        assert_eq!(array.len(), 4);
        for definition in array {
            let name = definition["function"]["name"].as_str().expect("name");
            assert!(NAMES.contains(&name), "{name}");
            assert!(definition["function"]["parameters"]["type"] == "object");
        }
    }

    #[test]
    fn a_valid_deadline_proposal_passes() {
        validate(&action(
            "compute_deadline",
            json!({ "start_date": "2026-12-11", "rule_id": "reposicion", "amount": 3, "unit": "business_days" }),
        ))
        .expect("valid");
    }

    #[test]
    fn an_unknown_tool_or_argument_is_refused() {
        assert!(validate(&action("borrar_todo", json!({}))).is_err());
        assert!(validate(&action(
            "create_item",
            json!({ "title": "x", "space_id": "s", "extra": 1 })
        ))
        .is_err());
    }

    #[test]
    fn dates_must_be_real_dates() {
        assert!(validate(&action(
            "compute_deadline",
            json!({ "start_date": "11/12/2026" })
        ))
        .is_err());
        assert!(validate(&action(
            "compute_deadline",
            json!({ "start_date": "2026-02-31" })
        ))
        .is_err());
        assert!(validate(&action(
            "compute_deadline",
            json!({ "start_date": "2026-12-11" })
        ))
        .is_ok());
    }

    #[test]
    fn an_item_without_due_date_is_fine_but_bad_dates_are_not() {
        validate(&action(
            "create_item",
            json!({ "title": "Entrega", "space_id": "s1", "due_date": null }),
        ))
        .expect("null due date");
        assert!(validate(&action(
            "create_item",
            json!({ "title": "Entrega", "space_id": "s1", "due_date": "mañana" })
        ))
        .is_err());
    }

    #[test]
    fn a_reminder_needs_a_real_instant() {
        validate(&action(
            "schedule_reminder",
            json!({ "title": "Revisar", "in_minutes": 30 }),
        ))
        .expect("minutes");
        assert!(validate(&action(
            "schedule_reminder",
            json!({ "title": "Revisar", "at": "el viernes" })
        ))
        .is_err());
        assert!(validate(&action(
            "schedule_reminder",
            json!({ "title": "Revisar", "in_minutes": 0 })
        ))
        .is_err());
    }
}
