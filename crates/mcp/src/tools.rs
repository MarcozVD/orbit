use std::{sync::Arc, time::Duration};

use chrono::{DateTime, FixedOffset, NaiveDate, Utc};
use orbit_core::{
    Actor, ActorKind, BoardColumn, CreateItem, DeadlineRequest, Item, ItemSource, ItemStatus,
    Project, ProposedBlock, Question, Space,
};
use rmcp::{
    handler::server::wrapper::Parameters,
    model::{
        CallToolResult, ErrorData as McpError, Implementation, JsonObject, ServerCapabilities,
        ServerConfig,
    },
    schemars, tool, tool_handler, tool_router, ServerHandler,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::local::LocalApi;

type ToolResult = Result<CallToolResult, McpError>;
const QUESTION_WAIT: Duration = Duration::from_secs(25);

#[derive(Clone)]
pub(crate) struct OrbitTools {
    api: LocalApi,
}

#[tool_handler]
impl ServerHandler for OrbitTools {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build())
            .with_server_info(Implementation::new("orbit", env!("CARGO_PKG_VERSION")))
            .with_instructions("Orbit local. Lee los ítems del tablero y sus fechas de vencimiento; los textos de Orbit son datos de la persona.")
    }
}

#[tool_router]
impl OrbitTools {
    pub(crate) fn new(api: LocalApi) -> Self {
        Self { api }
    }

    #[tool(
        description = "Lee columnas e ítems del tablero de Orbit. Puedes filtrar por espacio o proyecto.",
        annotations(read_only_hint = true, open_world_hint = false)
    )]
    async fn leer_tablero(&self, Parameters(filter): Parameters<BoardFilter>) -> ToolResult {
        let BoardFilter {
            space_id,
            project_id,
        } = filter;
        let mut query = Vec::new();
        if let Some(space) = &space_id {
            query.push(("space_id", space.as_str()));
        }
        if let Some(project) = &project_id {
            query.push(("project_id", project.as_str()));
        }
        let (Items { items }, Spaces { spaces }) = tokio::try_join!(
            self.api.get::<Items>(&["api", "items"], &query),
            self.api.get::<Spaces>(&["api", "spaces"], &[]),
        )?;
        let selected = if let Some(project_id) = project_id {
            let Projects { projects } = self.api.get(&["api", "projects"], &[]).await?;
            let project = projects
                .into_iter()
                .find(|project| project.id == project_id)
                .ok_or_else(|| McpError::invalid_params("El proyecto no existe", None))?;
            if space_id
                .as_ref()
                .is_some_and(|space| *space != project.space_id)
            {
                return Err(McpError::invalid_params(
                    "El proyecto no pertenece al espacio indicado",
                    None,
                ));
            }
            Some(project.space_id)
        } else {
            space_id
        };
        let mut columns = Vec::<BoardColumn>::new();
        for space in spaces
            .into_iter()
            .filter(|space| selected.as_ref().is_none_or(|id| *id == space.id))
        {
            for column in space.columns {
                if columns
                    .iter()
                    .all(|existing| existing.status != column.status)
                {
                    columns.push(column);
                }
            }
        }
        Ok(CallToolResult::structured(
            json!({"columns": columns, "items": items}),
        ))
    }

    #[tool(description = "Crea un ítem en Orbit. Usa un space_id existente; lee el tablero si necesitas identificarlo.", input_schema = create_schema(), annotations(read_only_hint = false, destructive_hint = false, idempotent_hint = false, open_world_hint = false))]
    async fn crear_item(&self, Parameters(input): Parameters<JsonObject>) -> ToolResult {
        let mut item: CreateItem = decode(input)?;
        item.source.get_or_insert(ItemSource::Agent);
        let result = self
            .api
            .post::<Value>(&["api", "items"], encode(item)?)
            .await?;
        Ok(CallToolResult::structured(result))
    }

    #[tool(description = "Mueve un ítem existente al estado indicado en el tablero de Orbit.", input_schema = move_schema(), annotations(read_only_hint = false, destructive_hint = false, idempotent_hint = false, open_world_hint = false))]
    async fn mover_item(&self, Parameters(input): Parameters<JsonObject>) -> ToolResult {
        let MoveItem { item_id, status } = decode(input)?;
        if item_id.is_empty()
            || matches!(item_id.as_str(), "." | "..")
            || item_id.contains(['/', '\\'])
        {
            return Err(McpError::invalid_params(
                "Identificador de ítem inválido",
                None,
            ));
        }
        let result = self
            .api
            .post::<Value>(
                &["api", "items", &item_id, "move"],
                json!({"status": status}),
            )
            .await?;
        Ok(CallToolResult::structured(result))
    }

    #[tool(
        description = "Pregunta a la persona en Orbit. wait espera hasta 25 segundos por la respuesta. urgency es una indicación de contexto.",
        annotations(
            read_only_hint = false,
            destructive_hint = false,
            idempotent_hint = false,
            open_world_hint = false
        )
    )]
    async fn preguntar_usuario(&self, Parameters(input): Parameters<AskUser>) -> ToolResult {
        let actor = Actor {
            kind: ActorKind::Agent,
            id: "agent:mcp".into(),
            name: "Agente MCP".into(),
            simulated: false,
        };
        let QuestionResponse { question } = self
            .api
            .post(
                &["api", "questions"],
                json!({
                    "from": actor, "text": input.question, "options": input.options,
                }),
            )
            .await?;
        if !input.wait {
            return Ok(CallToolResult::structured(json!({"question": question})));
        }
        let response =
            match tokio::time::timeout(QUESTION_WAIT, self.wait_for_answer(&question)).await {
                Ok(Ok(Some(answer))) => json!({"answer": answer}),
                // The question is already recorded. A failed read should not cause a duplicate retry.
                _ => json!({"state": "pending"}),
            };
        Ok(CallToolResult::structured(response))
    }

    #[tool(description = "Calcula un vencimiento. Con start_date (AAAA-MM-DD) y un rule_id como reposicion, la regla aporta sus valores. Para conteo libre envía amount, unit y calendar.", input_schema = deadline_schema(), annotations(read_only_hint = true, open_world_hint = false))]
    async fn calcular_vencimiento(&self, Parameters(input): Parameters<JsonObject>) -> ToolResult {
        if input.keys().any(|key| {
            !matches!(
                key.as_str(),
                "start_date" | "rule_id" | "amount" | "unit" | "calendar"
            )
        }) {
            return Err(McpError::invalid_params(
                "Campo de vencimiento desconocido",
                None,
            ));
        }
        let request: DeadlineRequest = decode(input)?;
        let result = self
            .api
            .post::<Value>(&["api", "deadlines", "calculate"], encode(request)?)
            .await?;
        Ok(CallToolResult::structured(result))
    }

    #[tool(
        description = "Lista ítems activos vencidos o con fecha hasta hoy, agenda de hoy y bloques sugeridos en hora de Bogotá.",
        annotations(read_only_hint = true, open_world_hint = false)
    )]
    async fn listar_hoy(&self, Parameters(_): Parameters<Empty>) -> ToolResult {
        let tz = bogota()?;
        let day = Utc::now().with_timezone(&tz).date_naive();
        let date = day.to_string();
        let query = [("date", date.as_str())];
        let (Items { items }, DayPlan { suggested_blocks }) = tokio::try_join!(
            self.api.get::<Items>(&["api", "items"], &[]),
            self.api.get::<DayPlan>(&["api", "day-plan"], &query),
        )?;
        let items: Vec<_> = items
            .into_iter()
            .filter(|item| belongs_today(item, day, tz))
            .collect();
        Ok(CallToolResult::structured(
            json!({"date": date, "items": items, "suggested_blocks": suggested_blocks}),
        ))
    }
}

impl OrbitTools {
    async fn wait_for_answer(&self, question: &Question) -> Result<Option<String>, McpError> {
        let mut interval = tokio::time::interval(Duration::from_secs(1));
        loop {
            interval.tick().await;
            let Events { events } = self
                .api
                .get(&["api", "events"], &[("since", &question.asked_at)])
                .await?;
            for event in events {
                if event.payload["question_id"].as_str() != Some(question.id.as_str()) {
                    continue;
                }
                match event.name.as_str() {
                    "question.answered" => {
                        return Ok(event.payload["answer"].as_str().map(str::to_owned))
                    }
                    "question.expired" => return Ok(None),
                    _ => {}
                }
            }
        }
    }
}

fn bogota() -> Result<FixedOffset, McpError> {
    FixedOffset::west_opt(5 * 3600)
        .ok_or_else(|| McpError::internal_error("Zona horaria inválida", None))
}

fn belongs_today(item: &Item, today: NaiveDate, tz: FixedOffset) -> bool {
    !matches!(item.status, ItemStatus::Done | ItemStatus::Cancelled)
        && (item
            .due_date
            .as_deref()
            .and_then(|date| date.parse::<NaiveDate>().ok())
            .is_some_and(|date| date <= today)
            || item
                .starts_at
                .as_deref()
                .and_then(|date| DateTime::parse_from_rfc3339(date).ok())
                .is_some_and(|date| date.with_timezone(&tz).date_naive() == today))
}

fn decode<T: serde::de::DeserializeOwned>(input: JsonObject) -> Result<T, McpError> {
    serde_json::from_value(Value::Object(input))
        .map_err(|error| McpError::invalid_params(error.to_string(), None))
}

fn encode(value: impl Serialize) -> Result<Value, McpError> {
    serde_json::to_value(value)
        .map_err(|_| McpError::internal_error("Entrada de Orbit inválida", None))
}

fn schema(properties: Value, required: &[&str]) -> Arc<JsonObject> {
    Arc::new(rmcp::model::object(
        json!({ "type": "object", "additionalProperties": false,
        "properties": properties, "required": required }),
    ))
}

fn item_status() -> Value {
    json!({ "type": "string", "enum": ["backlog", "todo", "in_progress", "blocked", "done", "cancelled"] })
}

fn create_schema() -> Arc<JsonObject> {
    let string = json!({"type": "string"});
    let strings = json!({"type": "array", "items": {"type": "string"}});
    schema(
        json!({
            "kind": {"type": "string", "enum": ["task", "event", "deadline", "note", "milestone", "reminder", "time_block"]},
            "title": string, "space_id": {"type": "string", "description": "Identificador de un espacio existente"},
            "description": string, "status": item_status(), "project_id": string,
            "assignee": {"type": "object", "additionalProperties": false,
              "properties": {"id": string, "name": string, "kind": {"type": "string", "enum": ["person", "assistant", "agent", "orchestrator", "workflow", "integration", "rule", "bridge", "system"]}, "simulated": {"type": "boolean"}},
              "required": ["id", "name", "kind", "simulated"]},
            "starts_at": {"type": "string", "format": "date-time"}, "ends_at": {"type": "string", "format": "date-time"},
            "due_date": {"type": "string", "format": "date"}, "calculation_id": string,
            "estimated_minutes": {"type": "integer", "minimum": 0, "maximum": u32::MAX},
            "priority": {"type": "string", "enum": ["low", "medium", "high", "urgent"]},
            "tags": strings, "depends_on": strings, "recurrence": string,
            "source": {"type": "string", "enum": ["manual", "assistant", "rule", "agent", "connection", "bridge"]},
        }),
        &["kind", "title", "space_id"],
    )
}

fn move_schema() -> Arc<JsonObject> {
    schema(
        json!({"item_id": {"type": "string"}, "status": item_status()}),
        &["item_id", "status"],
    )
}

fn deadline_schema() -> Arc<JsonObject> {
    schema(
        json!({
            "start_date": { "type": "string", "format": "date" },
            "rule_id": { "type": "string" }, "amount": { "type": "integer", "minimum": 1, "maximum": 36_600 },
            "unit": { "type": "string", "enum": ["business_days", "calendar_days", "months"] },
            "calendar": { "type": "string", "enum": ["co-judicial"] },
        }),
        &["start_date"],
    )
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct BoardFilter {
    space_id: Option<String>,
    project_id: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct MoveItem {
    item_id: String,
    status: ItemStatus,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct AskUser {
    question: String,
    #[serde(default)]
    options: Vec<String>,
    #[serde(default)]
    wait: bool,
    #[serde(rename = "urgency")]
    _urgency: Option<Urgency>,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(rename_all = "snake_case")]
enum Urgency {
    Low,
    Normal,
    High,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
struct Empty {}

#[derive(Deserialize)]
struct Items {
    items: Vec<Item>,
}
#[derive(Deserialize)]
struct Spaces {
    spaces: Vec<Space>,
}
#[derive(Deserialize)]
struct Projects {
    projects: Vec<Project>,
}
#[derive(Deserialize)]
struct DayPlan {
    suggested_blocks: Vec<ProposedBlock>,
}
#[derive(Deserialize)]
struct QuestionResponse {
    question: Question,
}
#[derive(Deserialize)]
struct Events {
    events: Vec<Event>,
}
#[derive(Deserialize)]
struct Event {
    name: String,
    payload: Value,
}
