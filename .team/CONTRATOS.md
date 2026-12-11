# Contratos entre áreas

> Los escribe y mantiene el integrador. Nadie los cambia por su cuenta (H8).
> Fuente: `docs/IDEA.md` §6, §7.3, §13, §14, §21 y §22. Origen único de los tipos: `crates/core`
> → generados a `packages/shared/types` con `ts-rs`.

**Cómo se usa este archivo.** Un builder que necesita un tipo, un evento, un endpoint o una
herramienta nueva manda `CONTRATO` en `.team/canal.md`. El integrador lo escribe aquí, regenera
los tipos y avisa a las áreas que lo usen. Todo cambio queda en la sección **Historial**.

---

## 0. Convenciones del repo (leer antes de tocar Cargo o pnpm)

| Cosa | Regla |
|---|---|
| Raíz | `Cargo.toml` con `members = ["crates/*", "apps/desktop/src-tauri"]`. Un crate nuevo entra por existir, sin editar la raíz |
| Nombres de paquete | Igual que el directorio (`store`, `events`, `api`, `mcp`, `bridge`, `voice`, `sandbox`, `cli`, `rules`, `notify`) **salvo `crates/core`, cuyo paquete es `orbit-core`** |
| Por qué `orbit-core` | Un crate llamado `core` queda en el *extern prelude* y tapa el `core` de la stdlib dentro de las macros de Tauri (`error[E0433]: cannot find 'option' in 'core'`). No lo renombres de vuelta |
| Dependencias compartidas | Se declaran en `[workspace.dependencies]` de la raíz y se usan con `{ workspace = true }`. Versiones exactas, fijadas por `Cargo.lock` / `pnpm-lock.yaml` (L3.5) |
| `[lints] workspace = true` | Obligatorio en cada `Cargo.toml` de miembro; hereda `[workspace.lints]` |
| Tipos compartidos | Se escriben **solo** en `crates/core` y se generan con `cargo run -p cli -- gen-types` a `packages/shared/types`. Los archivos generados llevan cabecera "do not edit" y no se tocan a mano (L2.3, L3.7) |
| Interfaz | Textos en español vía i18n; identificadores en inglés (L3.1) |
| Fin de línea | LF en todo el repo (`.gitattributes`, L3.6) |
| Datos y reglas | Todo dato de oficio (festivos, vacancia, términos) vive en `rules/`, nunca como constante en el código (L2.4) |

---

## 1. Tipos del dominio

Origen: `crates/core` (paquete `orbit-core`, crate `orbit_core`). Generado a
`packages/shared/types/*.ts` y reexportado por `@orbit/shared`.

### Tipos base

| Tipo | Definición |
|---|---|
| `ItemId`, `ProjectId`, `SpaceId`, `ProfileId`, `CalculationId`, `AgentId`, `RunId`, `EventId`, `QuestionId`, `NoticeId` | Todos `string` opacos. El store genera UUID v4; el dominio no asume formato |
| Fechas en el modelo general | `string` RFC 3339 (`"2026-12-10T09:00:00-05:00"`) |
| Fechas de vencimiento | `string` `YYYY-MM-DD` (`due_date`) |
| En el motor de vencimientos | `chrono::NaiveDate` en Rust → `string` `YYYY-MM-DD` en TS (feature `chrono-impl`) |

### `Actor` — quién hizo el cambio (L2.2)

| Campo | Tipo | Notas |
|---|---|---|
| `kind` | `ActorKind` | ver abajo |
| `id` | `string` | estable entre vistas: `person:demo`, `assistant`, `agent:<id>`, `bridge:.team`, `rule:co-judicial` |
| `name` | `string` | etiqueta que ve la persona en el historial |
| `simulated` | `bool` | `true` = dato/actor simulado; la interfaz lo marca (H3) y no sale en el video (H4) |

`ActorKind` = `person` · `assistant` · `agent` · `orchestrator` · `workflow` · `integration` ·
`rule` · `bridge` · `system`.

### `Item` — la unidad básica

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `ItemId` | |
| `kind` | `ItemKind` | `task` · `event` · `deadline` · `note` · `milestone` · `reminder` · `time_block` |
| `title` | `string` | |
| `description` | `string \| null` | |
| `status` | `ItemStatus` | `backlog` · `todo` · `in_progress` · `blocked` · `done` · `cancelled` |
| `space_id` | `SpaceId` | obligatorio |
| `project_id` | `ProjectId \| null` | |
| `assignee` | `Actor \| null` | responsable, no creador |
| `starts_at` / `ends_at` | `string \| null` | RFC 3339 |
| `due_date` | `string \| null` | `YYYY-MM-DD`, lo que importa para vencimientos |
| `calculation_id` | `CalculationId \| null` | apunta al cálculo explicado (L8.2) |
| `estimated_minutes` | `number \| null` | |
| `priority` | `ItemPriority` | `low` · `medium` · `high` · `urgent` |
| `tags` | `string[]` | |
| `depends_on` | `ItemId[]` | |
| `recurrence` | `string \| null` | RRULE (RFC 5545) |
| `source` | `ItemSource` | `manual` · `assistant` · `rule` · `agent` · `connection` · `bridge` |
| `created_by` / `updated_by` | `Actor` | obligatorios |
| `created_at` / `updated_at` | `string` | RFC 3339 |

### `Space`, `BoardColumn`, `Profile`, `PreAction`

| Tipo | Campos |
|---|---|
| `BoardColumn` | `id: string`, `title: string`, `status: ItemStatus`, `order: number` |
| `Space` | `id`, `profile_id`, `name`, `order`, `columns: BoardColumn[]` |
| `ProfileVocabulary` | `project`, `item`, `event` (palabras del oficio: `proceso`, `actuación`, `audiencia`) |
| `PreAction` | `id`, `label`, `action`, `conversational: bool` |
| `Profile` | `id`, `kind: ProfileKind`, `name`, `space_ids`, `vocabulary`, `pre_actions`, `rule_ids`, `default_view`, `available` |

`ProfileKind` = `lawyer` · `student` · `accountant` · `developer` · `personal` · `custom`.
`available: false` = aparece en el onboarding como "próximamente" (H3).

### `Project`

| Campo | Tipo | Notas |
|---|---|---|
| `id`, `name` | | |
| `description` | `string \| null` | |
| `space_id` | `SpaceId` | |
| `status` | `ProjectStatus` | `active` · `paused` · `done` · `archived` |
| `progress` | `number` | 0-100, derivado de los ítems en columnas "hecho" |
| `next_due_date` | `string \| null` | `YYYY-MM-DD` |
| `created_by`, `updated_by`, `created_at`, `updated_at` | | |

### `Run`

| Campo | Tipo | Notas |
|---|---|---|
| `id`, `project_id`, `agent_id`, `agent_name` | | |
| `item_id` | `ItemId \| null` | la tarjeta en la que trabaja |
| `status` | `RunStatus` | `queued` · `running` · `waiting_approval` · `waiting_answer` · `done` · `failed` · `cancelled` |
| `progress` | `number` | 0-100 |
| `logs` | `string[]` | append-only |
| `started_at`, `finished_at` | `string`, `string \| null` | |

### `Calculation` (ver §7)

### `Notice` y `ProposedBlock` — avisos proactivos (ver §11)

| Tipo | Definición |
|---|---|
| `NoticeKind` | `daily_digest` · `deadline_soon` · `calendar_clash` · `block_lost` · `pending_question` · `pending_approval` · `reminder` |
| `NoticeAnswer` | `yes` · `no` · `other` (lo que responde la persona; `null` = sin responder) |
| `ProposedBlock` | `{ id: string, item_id: ItemId, start: string, end: string, reason: string }` — `start`/`end` en RFC 3339 |
| `Notice` | `{ id: NoticeId, kind: NoticeKind, sent_at: string, message: string, payload: object, proposed_block: ProposedBlock \| null, answer: NoticeAnswer \| null }` |
| `QuietHours` | `{ enabled: boolean, start_hour: number, end_hour: number }` — horas locales `0..=23`; el rango va de `start_hour` (incluido) a `end_hour` (excluido) y puede cruzar medianoche (`22 → 7`) o quedarse en el día (`13 → 15`). Por defecto `{ true, 22, 7 }`; el store rechaza horas iguales o fuera de `0..=23` |

`sent_at` va en RFC 3339. `payload` es un objeto cuya forma depende de `kind` (§11 fija la carga
mínima de cada uno). `proposed_block` solo viene cuando el aviso propone una hora concreta
(hoy: `deadline_soon` y `daily_digest`).

### `Event` (en el bus, ver §2)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `EventId` | |
| `name` | `string` | nombre del catálogo §2 |
| `actor` | `Actor` | obligatorio |
| `payload` | `object` | según el evento |
| `at` | `string` | RFC 3339 |

---

## 2. Catálogo de eventos

Todo cambio de estado pasa por aquí y lleva su actor (L2.2). Los nombres son la **clave de
contrato** y van **en inglés** (D25), igual que el resto de los identificadores del código (L3.1);
lo que ve la persona sigue en español por i18n. El `payload` siempre lleva `actor` además de lo que
dice la tabla.

**Cambio de D25 (2026-12-10 14:25).** El catálogo pasó de nombres en español a inglés. Solo había
que tocar este archivo: `crates/events` todavía es un stub de T2, así que ningún código emitía
estos nombres aún. Renombrarlos ahora cuesta cero; después del primer emisor, cada nombre cambiaría
sería un rompimiento.

| Evento | Carga | Quién lo emite | Quién lo escucha |
|---|---|---|---|
| `item.created` | `{ item: Item }` | store (tras cualquier alta) | UI, API/WS, bridge, avisos, MCP |
| `item.updated` | `{ item: Item, changed: string[] }` | store | UI, API/WS, MCP |
| `item.moved` | `{ item: Item, from: ItemStatus, to: ItemStatus }` | store | UI (kanban), API/WS, MCP |
| `item.deleted` | `{ item_id: ItemId }` | store | UI, API/WS |
| `project.created` | `{ project: Project }` | store | UI, workflows (§15 de IDEA) |
| `project.updated` | `{ project: Project, changed: string[] }` | store | UI |
| `profile.applied` | `{ profile_id: ProfileId, space_ids: SpaceId[] }` | onboarding / asistente | UI |
| `deadline.computed` | `{ calculation: Calculation }` | `rules` | UI (panel de cálculo), item |
| `deadline.failed` | `{ request: DeadlineRequest, reason: string }` | `rules` | UI (estado de error, L8.1), avisos |
| `agent.connected` | `{ agent: { id, name, kind, simulated: bool } }` | api / mcp / bridge | UI (apartado de agentes) |
| `agent.disconnected` | `{ agent_id: AgentId }` | api / mcp / bridge | UI |
| `run.started` | `{ run: Run }` | api / mcp / bridge | UI |
| `run.progress` | `{ run_id: RunId, progress: number, log: string \| null }` | api / mcp / bridge | UI |
| `run.approval_requested` | `{ approval: Approval }` (`Approval`: §9) | run | UI, `notify`, MCP |
| `run.approval_resolved` | `{ approval_id: string, decision: "approved" \| "rejected", by: Actor }` | api / notify | run, UI |
| `run.finished` | `{ run_id: RunId, status: RunStatus }` | run | UI |
| `question.received` | `{ question: Question }` (§12) | bridge / api / mcp | UI (bandeja Preguntas), notify |
| `question.answered` | `{ question_id: string, answer: string, by: Actor }` | api / notify | bridge (archivo de respuestas), MCP |
| `question.expired` | `{ question_id: string }` | notify | UI |
| `connection.synced` | `{ connection_id: string, direction: "in" \| "out", count: number }` | api (calendario) | UI |
| `notice.sent` | `{ notice: Notice }` (§11) | notify | UI, historial |
| `block.scheduled` | `{ item: Item, source_item_id: ItemId \| null }` | store / asistente | UI, calendario, ICS |

El catálogo está **tipado**, no solo escrito: `orbit_core::EventName` (`crates/core/src/event.rs`)
tiene una variante por evento y `packages/shared/types/EventName.ts` es la unión de literales que ve
la interfaz. El bus de `crates/events` (T2) serializa ese enum; nadie inventa un nombre en su propio
crate, y `EventName::as_str()` da el nombre con puntos sin pasar por serde. Renombrar una variante
es un cambio de contrato, no un refactor: va al Historial.

Reglas: append-only; un evento nunca se edita ni se borra. El historial que ve la persona se
deriva de aquí.

---

## 3. API local

Base: `http://127.0.0.1:<puerto>` (puerto por defecto **8765**, configurable). Todo lo que
corre en la máquina de la persona.

**Seguridad (L4.4), en todas las rutas salvo `GET /api/health`:**

| Requisito | Detalle |
|---|---|
| Bind | solo `127.0.0.1` / `::1`. Nunca `0.0.0.0` |
| Token | `X-Orbit-Token: <token>`. El token vive en el llavero/archivo local con permisos de usuario (nunca en la base de datos ni en `.team/`, L4.12) |
| `Host` | solo `127.0.0.1:<puerto>`, `localhost:<puerto>` o `tauri://localhost`. Otro `Host` → `403` |
| `Origin` | si viene, solo desde `tauri://localhost` (macOS/Linux), `http://tauri.localhost` (Tauri 2 empaquetado en **Windows**) o `http://localhost:<puertoUI>` (dev, `1420`). Otro `Origin` → `403` |
| Cuerpo | validado con los tipos de §1; entrada externa nunca se ejecuta (L4.2, L4.5) |
| SQL | parametrizado siempre (L4.3) |

| Método | Ruta | Entrada | Salida | Errores |
|---|---|---|---|---|
| `GET` | `/api/health` | — | `{ status: "ok", version: string, db: "ok" \| "error" }` | `500` |
| `GET` | `/api/items` | query `space_id?`, `project_id?`, `status?`, `kind?`, `due_before?` | `{ items: Item[] }` | `400` |
| `POST` | `/api/items` | `CreateItem` (tipo compartido en `orbit-core`; mismos campos de `Item` sin los del servidor: `id`, `created_*`, `updated_*`) | `{ item: Item }` | `400`, `422` |
| `GET` | `/api/items/:id` | — | `{ item: Item, calculation: Calculation \| null }` | `404` |
| `PATCH` | `/api/items/:id` | `UpdateItem` (tipo compartido en `orbit-core`; todos los campos opcionales) | `{ item: Item }` | `400`, `404` |
| `POST` | `/api/items/:id/move` | `{ status: ItemStatus, order?: number }` | `{ item: Item }` | `400`, `404` |
| `DELETE` | `/api/items/:id` | — | `204` | `404` |
| `GET` | `/api/spaces` | query `profile_id?` | `{ spaces: Space[] }` | — |
| `GET` | `/api/profiles` | — | `{ profiles: Profile[] }` | — |
| `POST` | `/api/profiles/:id/apply` | — | `{ profile: Profile, spaces: Space[] }` | `404` |
| `GET` | `/api/projects` | query `space_id?`, `status?` | `{ projects: Project[] }` | — |
| `POST` | `/api/projects` | `CreateProject` | `{ project: Project }` | `400` |
| `POST` | `/api/deadlines/calculate` | `DeadlineRequest` (§7) | `{ result: DeadlineResult }` | `400`, `422` |
| `POST` | `/api/items/:id/deadlines/calculate` | `DeadlineRequest` (§7) | `{ result: DeadlineResult, calculation: Calculation }` | `400`, `404`, `422` |
| `GET` | `/api/calculations/:id` | — | `{ calculation: Calculation }` | `404` |
| `GET` | `/api/runs` | query `project_id?`, `status?` | `{ runs: Run[] }` | — |
| `GET` | `/api/calendar/feed.ics` | query `token` (el token local, para que el calendario del sistema pueda suscribirse) | `text/calendar` | `403` |
| `POST` | `/api/agent-events` | webhook genérico (§5) | `{ accepted: number, rejected: { index: number, reason: string }[] }` | `400`, `422` |
| `POST` | `/api/questions` | `{ from: Actor, text: string, options?: string[], project_id?: string \| null }` (§12) | `{ question: Question }` | `400` |
| `GET` | `/api/questions` | query `state?` | `{ questions: Question[] }` | — |
| `POST` | `/api/questions/:id/answer` | `{ answer: string, actor?: Actor }` | `{ question: Question }` | `404`, `409` (ya respondida/caducada) |
| `GET` | `/api/day-plan` | query `date?` (`YYYY-MM-DD`; sin fecha, hoy en Bogotá) | `{ date: string, suggested_blocks: ProposedBlock[] }` | `400` |
| `GET` | `/api/notices` | query `kind?`, `answered?` | `{ notices: Notice[] }` | `400` |
| `POST` | `/api/notices/:id/respond` | `{ answer: NoticeAnswer, block_id?: string }` (§11) | `{ notice: Notice, item?: Item, suggested_blocks?: ProposedBlock[] }` | `400`, `404`, `409` (ya respondida) |
| `POST` | `/api/notices/tick` | `{ now: string }` (RFC 3339; solo demo/QA) | `{ notices: Notice[] }` | `400` |
| `GET` | `/api/settings/quiet-hours` | — | `{ quiet_hours: QuietHours }` | — |
| `PUT` | `/api/settings/quiet-hours` | `QuietHours` (§1; el servidor lo valida) | `{ quiet_hours: QuietHours }` | `400`, `422` (horas iguales o fuera de `0..=23`) |
| `POST` | `/api/approvals/:token` | `{ decision: "approved" \| "rejected" }` | `{ approval: Approval }` | `401` (token inválido), `410` (caducado o usado) |
| `GET` | `/api/events` | query `since?` | `{ events: Event[] }` | — |

Tiempo real: **WebSocket `/ws`** (mismo token en el handshake) para clientes externos — agentes,
scripts, un futuro móvil — y **eventos de Tauri** para la interfaz, que vive en el mismo proceso
que el núcleo. Un evento del catálogo §2 se emite por los dos canales con la misma carga.

---

## 4. Herramientas MCP

Servidor MCP en `crates/mcp` (rmcp). Mismas reglas de seguridad que §3 (L4.4). Pocas
herramientas directas para lo común; lo complejo va por Code Mode (§14).

| Herramienta | Parámetros | Respuesta |
|---|---|---|
| `leer_tablero` | `{ space_id?: string, project_id?: string }` | `{ columns: BoardColumn[], items: Item[] }` |
| `crear_item` | `CreateItem` + `{ space_id: string }` | `{ item: Item }` |
| `mover_item` | `{ item_id: string, status: ItemStatus }` | `{ item: Item }` |
| `reportar_progreso` | `{ run_id: string, progress?: number, log?: string, item_id?: string }` | `{ run: Run }` |
| `pedir_aprobacion` | `{ run_id: string, summary: string, detail?: string, expires_in_minutes?: number }` | `{ approval: Approval }` (§9) |
| `preguntar_usuario` | `{ question: string, options?: string[], urgency?: "low" \| "normal" \| "high", wait?: boolean }` | `{ question: Question }` (§12); con `wait: true` espera la respuesta y devuelve `{ answer }` o `{ state: "pending" }` |
| `calcular_vencimiento` | `DeadlineRequest` (§7) | `{ result: DeadlineResult }` (§7) |
| `listar_hoy` | `{}` (sin parámetros) | `{ date: "YYYY-MM-DD", items: Item[], suggested_blocks: ProposedBlock[] }` |
| `buscar_api` | `{ tema: string }` | `{ tipos: string }` (fragmento del `.d.ts` de `orbit`) |
| `ejecutar` | `{ codigo: string, modo: "ensayo" \| "aplicar" }` | `{ cambios: ChangeSet, resultado: unknown, aplicado: bool }` (§14) |

`ejecutar` en modo `aplicar` desde un agente exige lo que dice §14: por encima del umbral, se
convierte en una aprobación.

**Estado de implementación (T12, 2026-12-11).** El servidor MCP (stdio) expone `leer_tablero`,
`crear_item`, `mover_item`, `preguntar_usuario`, `calcular_vencimiento` y `listar_hoy`.
`reportar_progreso` y `pedir_aprobacion` **no se exponen todavía**: les falta una ruta de escritura
terminada (§9). `buscar_api` y `ejecutar` son de **Code Mode** (§14) y tampoco se exponen. `listar_hoy`
usa la fecha de hoy en Bogotá: devuelve los ítems activos vencidos, que vencen hoy o programados para
hoy, y las propuestas de bloque salen de `GET /api/day-plan` (§3). `preguntar_usuario` hace
`POST /api/questions` con actor fijo `agent:mcp`; esa ruta sigue sellando `source: "api"` (§12), así
que `source: "mcp"` queda reservado para cuando exista una ruta propia.

---

## 5. Webhook genérico de agentes

`POST /api/agent-events` — la vía para cualquier herramienta que no hable MCP (herdrapp, un
script propio, un bot).

```jsonc
{
  "agent": { "id": "herdrapp", "name": "herdrapp", "kind": "orchestrator", "simulated": false },
  "events": [
    {
      "type": "item.created",          // ver catálogo de abajo
      "at": "2026-12-10T19:20:00-05:00",
      "project_id": "project:perez",
      "item": { "title": "Preparar recurso", "kind": "task", "status": "todo" },
      "run_id": "run:42",
      "log": "abriendo el expediente"
    }
  ]
}
```

Tipos aceptados y a qué se traducen (D25 alineó los dos vocabularios: salvo `question.asked`, el
`type` del webhook es el nombre mismo del evento interno):

| `type` del webhook | Evento interno (§2) |
|---|---|
| `item.created` | `item.created` |
| `item.moved` | `item.moved` |
| `item.updated` | `item.updated` |
| `run.started` | `run.started` |
| `run.progress` | `run.progress` |
| `run.approval_requested` | `run.approval_requested` |
| `run.finished` | `run.finished` |
| `question.asked` | `question.received` |

Validación (L4.2): el cuerpo se deserializa a tipos estrictos; un evento inválido **no** tumba la
petición, se devuelve en `rejected` con su índice y su razón. Un webhook **nunca** ejecuta
comandos ni escribe fuera de la base de datos y del archivo de respuestas (§12). Autenticación:
token local (§3). Si el agente no manda `at`, se sella con la hora del servidor. El `actor` es
siempre el agente declarado; el cliente no puede hacerse pasar por `person`.

---

## 6. Puente de archivos

`crates/bridge`. Deja que un equipo de agentes aparezca en Orbit **sin cambiar cómo trabaja**
(`docs/IDEA.md` §13.2). Para la demo, vigila la `.team/` del propio repo.

| Cosa | Regla |
|---|---|
| Carpeta vigilada | Una sola, configurada por la persona. Por defecto la `.team/` del kit de agentes. Se valida la ruta: sin `..`, sin enlaces que salgan de la carpeta (L4.8) |
| Archivos leídos | `PLAN.md` (tabla de tareas), `log.md` (bitácora), `canal.md` (mensajes), `handoffs/*.md`, `DECISIONES.md`, `HUECOS.md` |
| `PLAN.md` → ítems | Cada fila de la tabla **Tareas** es un ítem: `ID` → título, `Estado` → columna, `Agente` → actor, `Rama` y `Paso de demo` → etiquetas. Los emojis de estado se mapean: ⏳ `backlog` · 🔄 `in_progress` · 🧪 `in_progress` · 🔀 `in_progress` · ✅ `done` · 🕳️ `done` · ✂️ `cancelled` · ⛔ `blocked` |
| `log.md` → eventos | Cada línea `HH:MM \| agente \| T<n> \| estado \| frase` genera eventos de **run** (`run.started` / `run.progress` / `run.finished`) con ese agente como actor y la frase como `log`. El **estado del ítem** lo fija `PLAN.md`, no el log (`crates/store/src/runs.rs`) |
| `handoffs/*.md` → runs | El encabezado `# T<n> — <agente> — <estado>` abre o cierra un `Run` del agente |
| Agentes → actores | `kind: agent` u `orchestrator`, `id: bridge:<nombre>`, `name: <nombre>`. Nunca `person` |
| Archivo de respuestas | **El único** archivo en el que el puente escribe: `.team/respuestas.md`, en modo agregar (§12, L4.9) |
| Simulado | Un agente cuya etiqueta lo diga se marca `simulated: true` (H3) |

El puente es **idempotente**: releer la misma `.team/` no duplica ítems (se identifica por el
`ID` de la tarea y el hash del contenido).

---

## 7. Motor de vencimientos

Contrato fijo (T3 lo implementa en `crates/rules`, que **depende de `orbit-core` y no redefine
estos tipos**). Base: `docs/IDEA.md` §7.3. Determinista y con pruebas (L5.1).

### Entrada

```rust
pub struct DeadlineRequest {
    pub start_date: NaiveDate,      // día desde el que corre el término
    pub amount: u32,                // cuántas unidades
    pub unit: DeadlineUnit,         // BusinessDays | CalendarDays | Months
    pub calendar: String,           // "co-judicial"
    pub rule_id: Option<String>,    // None = conteo crudo con el calendario
}
```

### Salida

```rust
pub struct DeadlineResult {
    pub due_date: NaiveDate,                  // "YYYY-MM-DD"
    pub rule: RuleRef,                        // { id, name, norm }
    pub counted_days: Vec<NaiveDate>,         // días contados, en orden
    pub excluded_days: Vec<ExcludedDay>,      // { date, reason, label }
    pub explanation_es: String,               // lista para pantalla (L8.2)
}
```

`ExclusionReason` = `Weekend` | `Holiday` | `JudicialRecess`.
`RuleRef` = `{ id, name, norm }` — la norma siempre visible, p. ej. `art. 318 CGP` (L9.2).
`Calculation` = `{ id, item_id, request, result, computed_at }` — se persiste y `Item.calculation_id`
apunta a él, para que cualquier ítem pueda mostrar cómo se calculó.

Formato de `explanation_es` (una o dos frases, español, sin jerga):

> `3 días hábiles desde el 2026-12-07 (art. 318 CGP). Vence el 2026-12-10. Se excluyen: 2026-12-08 (Día de la Inmaculada Concepción); 2026-12-09 (vacancia judicial).`

### Datos (son datos, no código — L2.4)

Todos los ficheros de `rules/` comparten el mismo sobre: `{ "source": ["<url>", …], "data": … }`, la
fuente citada arriba y los datos debajo. **`rule_id` de `DeadlineRequest` es el `id` de una entrada de
`terms[]`**; con `rule_id: null` el motor cuenta crudo y toma la norma del `defaults` que toque según
la `unit`. Forma **real** (alineada con lo que consume T3, 2026-12-10):

| Ruta | Contenido |
|---|---|
| `rules/co/holidays/<año>.json` | `{ "source": […], "data": { "year": 2026, "holidays": { "2026-01-01": "Año Nuevo", … } } }` — mapa `fecha → etiqueta` |
| `rules/co/judicial-recess.json` | `{ "source": […], "data": { "2026": [ { "start": "2026-01-01", "end": "2026-01-10", "label": "Vacancia judicial de fin de año" }, … ], "2027": […] } }` — por año, rangos inclusivos |
| `rules/co/lawyer/terms.json` | `{ "source": […], "data": { "defaults": [ { "id": "cgp-118-business-days", "name": "Cómputo de días hábiles", "norm": "CGP, art. 118", "unit": "business_days" }, … ], "terms": [ { "id": "reposicion", "name": "Recurso de reposición", "norm": "CGP, art. 318", "unit": "business_days", "amount": 3 }, … ] } }` |
| `rules/tests/*.json` | `{ "source": […], "cases": [ { "name", "validated_by", "input": { "start_date", "amount", "unit", "calendar", "rule_id" }, "expected": { "due_date", "norm", "excluded_days": [ { "date", "reason", "label" } ] } } ] }` |

Notas de forma:

- `defaults` **no lleva `amount`**: es el conteo crudo por unidad cuando no hay `rule_id`.
- `terms` **no repite el calendario**: viaja en la petición (`DeadlineRequest.calendar`), no en la regla.
- `reason` de `excluded_days` usa el `snake_case` de `ExclusionReason` (`weekend` · `holiday` ·
  `judicial_recess`), el mismo que sale por la API.
- `validated_by` de los casos hoy es `"pending-lawyer"`: la fuente legal está citada, pero **la
  validación por un abogado real está pendiente** (L9.2). Un cambio de regla sin caso de prueba sigue
  siendo `BLOQUEANTE` (L5.1).

---

## 8. Perfiles

Un perfil es un paquete de datos, no código: **combinación de módulos compartidos** + reglas +
vocabulario + vistas + prioridades del día (`docs/IDEA.md` §7.2).

```jsonc
{
  "id": "profile:lawyer",
  "kind": "lawyer",
  "name": "Abogado",
  "space_ids": ["space:procesos", "space:clientes", "space:audiencias"],
  "vocabulary": { "project": "proceso", "item": "actuación", "event": "audiencia" },
  "pre_actions": [
    { "id": "pre:auto", "label": "Registrar auto", "action": "create_deadline", "conversational": true }
  ],
  "rule_ids": ["co.cgp.318.reposicion"],
  "default_view": "today",
  "available": true
}
```

| Parte del paquete | Dónde vive |
|---|---|
| Espacios y columnas | `Space` / `BoardColumn` (§1), en el store |
| Vocabulario | `ProfileVocabulary`, en el store; la interfaz **nunca** escribe "proyecto" fijo |
| Pre-acciones | `PreAction[]`; la interfaz las pinta como botones |
| Reglas | ids que apuntan a `rules/co/lawyer/terms.json` |
| Vista inicial | `default_view` ∈ `today` · `kanban` · `list` · `calendar` · `table` |
| Prioridades de Hoy | orden de los espacios y de las columnas |
| Próximamente | `available: false` — se ofrece pero no se construye (H3) |

Perfiles construidos en la hackatón: **abogado** y **estudiante** (D6). El resto, listados como
"próximamente".

---

## 9. Aprobaciones remotas

> **D43 — Telegram NO es un canal de Orbit.** Telegram es solo el canal del **equipo** hacia la
> persona; la app no lo usa. Todo lo que en esta sección hable de entregar/recibir por Telegram vía
> Hermes queda **fuera de alcance**; la aprobación se sirve por el **API local de la app** (la
> persona aprueba desde la UI/el webhook). No hay polling de ningún bot.

Canal: **API local de la app** (D43). Orbit no hace polling de ningún bot externo ni envía a
Telegram. La respuesta de la persona llega a `POST /api/approvals/<token>` (desde la UI o el webhook).


### Token (L4.6)

| Propiedad | Regla |
|---|---|
| Firma | HMAC-SHA256 sobre el cuerpo canónico, con el secreto local de la máquina |
| Contenido | `{ approval_id, run_id, action, exp, nonce }` |
| Un solo uso | al resolverse se marca `consumed_at`; un segundo intento → `410` |
| Caducidad | por defecto **15 min** (`expires_in_minutes` la puede bajar, nunca subir de 60) |
| Secreto | en el llavero del sistema (servicio `orbit`), nunca en la base de datos, logs, handoffs ni `.team/` (L4.12) |
| Comparación | en tiempo constante |

### Flujo

1. Un agente llama `pedir_aprobacion` (§4) o `POST /api/runs/:id/approval`.
2. Se crea `Approval { id, run_id, summary, detail, token, expires_at, decision: null }` y se
   emite `run.approval_requested`.
3. `notify` presenta la aprobación en la app con este texto (formato original de Hermes, hoy solo
   referencia; D43 no lo envía a Telegram):

   ```
   [Orbit] Aprobación pendiente
   <summary>
   <detail>
   Responde: APROBAR <approval_id>  ·  RECHAZAR <approval_id>
   Caduca: 19:35
   ```

4. La persona responde desde la UI (o el webhook) → `POST /api/approvals/<token>` con
   `{ decision }` (D43: sin Telegram).
5. `run.approval_resolved` con `by: { kind: "person", id: "person", name: "<alias del chat>" }`.
6. El agente que esperaba la recibe por MCP o por el webhook.

Sin token válido **nadie** aprueba. La aprobación no ejecuta nada por sí misma: solo cambia el
estado del run.

---

## 10. Calendario

Base: `docs/IDEA.md` §14. Dos caminos en la hackatón: Google Calendar en dos vías y un feed ICS.

### Mapeo ítem ↔ evento

| Orbit | Google Calendar |
|---|---|
| `title` | `summary` |
| `description` | `description` |
| `starts_at` / `ends_at` | `start` / `end` (con zona de la conexión) |
| `id` | `extendedProperties.private.orbit_item_id` |
| ítems `kind` `event` y `time_block` | se sincronizan; el resto no |

### Sentido de la sincronización

| Dirección | Qué pasa |
|---|---|
| **Google → Orbit** | Se leen los eventos del calendario conectado y se guardan como ítems `kind: event` con `source: connection`. Hoy los usa para saber cuándo estás libre |
| **Orbit → Google** | Un ítem `event` o `time_block` creado en Orbit se escribe en el calendario conectado. Un bloque nacido de un aviso (§11) es el caso de la demo |
| **Choques** | Si el evento cambió en los dos lados, gana el de `updated_at` más reciente y el conflicto se registra en el historial con su actor |
| **Borrado** | Se propaga como borrado, nunca como dos eventos |

### Feed ICS

`GET /api/calendar/feed.ics?token=<token local>` — de **solo lectura**. Publica vencimientos y
bloques para que se puedan agregar en Google, Apple u Outlook sin OAuth. Es el respaldo del paso
4 de la demo (`DEMO.md` → Respaldo por paso).

### Credenciales

OAuth de Google: el cliente y el secreto **no** están en el repo; van al llavero. En pruebas se
usa un calendario de prueba, nunca el real de la persona (Recursos protegidos).

---

## 11. Avisos proactivos

`crates/notify`. Avisos de Orbit hacia la persona, por iniciativa propia (`docs/IDEA.md` §11.1b).

| Tipo | Cuándo | Mínimo de carga |
|---|---|---|
| `daily_digest` | a la hora elegida | `{ date, events: Item[], due_soon: Item[], suggested_blocks: ProposedBlock[] }` |
| `deadline_soon` | N días antes de un vencimiento (por defecto 1 y 0) | `{ item_id, title, due_date, calculation_id }` |
| `calendar_clash` | dos ítems se solapan | `{ item_ids: ItemId[] }` |
| `block_lost` | un bloque sugerido no se usó | `{ item_id }` |
| `pending_question` | una pregunta lleva más de N minutos sin responder | `{ question_id }` |
| `pending_approval` | un run espera aprobación (§9) | `{ approval_id }` |
| `reminder` | llega la hora de un `Item { kind: reminder }` (una sola vez) | `{ item_id, title, at }` (`at` RFC 3339) |

El `reminder` **no tiene ruta propia**: el asistente crea un `Item { kind: reminder, starts_at: <at> }` con el `POST /api/items` que ya existe, y el motor de `crates/notify` lo detecta en el tick (clave idempotente `reminder:<item_id>`, respeta las horas de silencio). Mensaje: `[Orbit] Recordatorio: <title>`. **(D43: se entrega en la app; el envío por Telegram queda fuera de alcance. `reminder` y la herramienta `schedule_reminder` se rescatan en T22.)**

Los tipos viven en `orbit-core` (D33; los publica builder-nucleo en `feat/t13-notices`):
`Notice`, `NoticeKind`, `NoticeAnswer` y `ProposedBlock` (§1), generados a
`packages/shared/types` y reexportados por `@orbit/shared`. `Notice.payload` es un objeto con la
carga mínima de la fila correspondiente de la tabla de arriba.

La persona responde con `POST /api/notices/:id/respond`; la ruta traduce la respuesta a `answer`:

| Respuesta | `answer` | Efecto |
|---|---|---|
| `SÍ <bloque_id>` | `yes` (con `block_id`) | crea el `Item { kind: time_block, source: assistant }`, emite `block.scheduled` y, si hay conexión, lo escribe en el calendario |
| `NO <bloque_id>` | `no` | el aviso queda atendido, sin más |
| `OTRA <bloque_id>` | `other` | la respuesta trae `suggested_blocks` con hasta tres franjas libres |

`answer: null` = pendiente. Responder dos veces el mismo aviso → `409`. El plan del día se pide con
`GET /api/day-plan?date=YYYY-MM-DD` (§3); sin fecha usa hoy en Bogotá.

| Regla | Valor por defecto |
|---|---|
| Canal | **App de escritorio** (D43): notificación nativa del escritorio y voz si la app está abierta. **Telegram queda fuera de alcance** |
| Horas de silencio | `22:00`–`07:00` locales; dentro de la ventana solo pasa `daily_digest` a la hora elegida |
| Máximo por día | 6 avisos proactivos; los que sobren se agrupan en el resumen |
| Datos sensibles | la voz nunca lee nombres de clientes ni pacientes salvo que la persona lo active (L4.10) |
| Registro | cada envío emite `notice.sent` |

**Formato de la respuesta que crea un bloque.** El aviso de vencimiento pregunta:

```
[Orbit] Mañana vence el término del proceso Pérez Demo (2026-12-11).
¿Te reservo una hora el 2026-12-10 a las 09:00?
Responde: SÍ <bloque_id>  ·  NO <bloque_id>  ·  OTRA <bloque_id>
```

`SÍ` crea un `Item { kind: time_block, source: assistant }`, emite `block.scheduled` y, si hay
conexión, lo escribe también en el calendario (§10). `OTRA` responde con tres franjas libres.
`NO` solo marca el aviso como atendido. Es exactamente el paso 4 de la demo.

---

## 12. Preguntas de agentes (dos vías)

Un agente necesita una decisión y la pregunta **llega a la persona**, no se queda en la terminal
(`docs/IDEA.md` §13.3).

### Cómo se detecta una pregunta en el puente

En la carpeta vigilada (§6), son preguntas:

| Patrón | Ejemplo |
|---|---|
| `PREGUNTA … → @usuario` | `PREGUNTA ¿Uso el tono formal? → @usuario` |
| `ESCALA` en `.team/canal.md` | `### 14:40 · T1 · líder → integrador · CONTRATO` … con `ESCALA` en la línea de tipo |

Cada pregunta detectada emite `question.received` con
`Question { id, from: Actor, text, options: string[], project_id: string | null, state, asked_at, source: "bridge" | "api" | "mcp" }`.
Los tipos viven en `orbit-core` (`crates/core/src/question.rs`): `Question`, `QuestionState`
(`pending` · `answered` · `expired`) y `QuestionSource` (`bridge` · `api` · `mcp`), con los nombres
en inglés por serde (D25), y se generan a `packages/shared/types`.

### Creación (quién puede preguntar)

`POST /api/questions` recibe **solo lo que decide quien pregunta**:

| Campo | Regla |
|---|---|
| `from` | obligatorio. `kind` ∈ `agent` · `orchestrator` · `workflow` — los actores del lado del agente. `person` (la persona responde, no pregunta), `system`, `rule`, `integration` y `bridge` → `400` |
| `text` | obligatorio y no vacío (una línea) |
| `options` | opcional; por defecto `[]` (respuesta libre) |
| `project_id` | opcional; `null` si la pregunta no pertenece a un proyecto |

El servidor asigna `id`, `state: "pending"`, `asked_at` (ahora) y `source` (`"api"` por esta ruta;
`"bridge"` y `"mcp"` por las otras dos). El cliente **nunca** los manda. Un cuerpo inválido → `400`.

### Archivo de respuestas

**El puente escribe solo aquí** (L4.9), en modo agregar, y **nunca** ejecuta lo que dice una
pregunta. Formato de `.team/respuestas.md`:

```markdown
### 2026-12-10T19:41:00-05:00 · <question_id>
- **Pregunta:** <texto original, una línea>
- **De:** <actor>
- **Respuesta:** <texto de la persona>
- **Actor:** person
```

### Las tres entradas

| Vía | Cómo |
|---|---|
| Puente de archivos | el patrón de arriba + el archivo de respuestas |
| API / CLI | `POST /api/questions` y `POST /api/questions/:id/answer`; CLI `orbit responder <id> "texto"` |
| MCP | `preguntar_usuario` (§4). Con `wait: true` el agente espera; sin él recibe `{ state: "pending" }` y sigue con otra cosa |

### Dónde la responde la persona

| Lugar | Detalle |
|---|---|
| En la app | bandeja **Preguntas**: qué, quién, desde cuándo, en qué proyecto, y widget de pendientes |
| En el celular | **Fuera de alcance (D43)**: Telegram no es un canal de Orbit; solo la app de escritorio |

### Estados

`pending` → `answered` | `expired`. Una pregunta caduca a los **60 min** por defecto y emite
`question.expired`. Toda respuesta queda en el historial con su actor. Responder una pregunta
ya respondida → `409`.

---

## 13. Voz de salida

`crates/voice` (`docs/IDEA.md` §11.1a). Síntesis del sistema operativo; sin costo y sin red.

| Cosa | Regla |
|---|---|
| Qué se lee | solo lo que la persona pidió o encendió: respuesta a una consulta, resumen del día si está activado, avisos de la ventana permitida |
| Interruptor "solo con audífonos" | si está activo y no hay audífonos, la voz no suena (queda el texto) |
| Interruptor "no leer nombres" | activo por defecto: los nombres propios de clientes o pacientes se sustituyen por genéricos ("un cliente") antes de sintetizar (L4.10) |
| Motor | `tts` del sistema (Windows SAPI, macOS `say`, Linux `speech-dispatcher`), detrás de una interfaz propia |
| Nunca | lee el contenido de una nota marcada privada, ni credenciales, ni el token local |

---

## 13b. Proveedores de modelo (trae tu propio modelo)

Base: `docs/IDEA.md` §11.2.

| Cosa | Regla |
|---|---|
| Proveedores | cualquier API compatible con OpenAI/Anthropic (Groq para la demo, D10), OpenRouter, o un modelo local por Ollama / LM Studio |
| Clave | **solo** en el llavero del sistema (servicio `orbit`), nunca en la base de datos, logs, handoffs ni `.team/` (L4.12). Se envía únicamente al proveedor elegido |
| Probar conexión | un botón hace una llamada mínima y muestra el resultado; si falla, dice por qué en español, sin jerga |
| Sin modelo conectado | funcionan: onboarding eligiendo perfil de una lista, vistas, Hoy, motor de vencimientos, pre-acciones con formulario, calendario, avisos y apartado de agentes. Se apagan: cuadro de texto libre, voz de entrada con interpretación, onboarding conversacional, plan del día redactado y Code Mode. La app **no** se rompe |
| Code Mode vs. herramientas directas | si el modelo conectado escribe TypeScript, el asistente puede usar Code Mode (§14); si es pequeño o local y no escribe bien TS, usa herramientas directas |
| Aviso de privacidad | cuando el asistente manda datos al LLM de la nube, la app lo dice (L4.7) y ofrece modelo local |
| Indicador | la barra muestra "modelo conectado: <nombre>" o "sin modelo" — nada de estados ambiguos |

---

## 14. Code Mode

Base: `docs/IDEA.md` §13.5, `crates/sandbox` (QuickJS vía `rquickjs`).

| Cosa | Regla |
|---|---|
| API `orbit` | se publica como `.d.ts` generado de los tipos de §1 (mismos que `@orbit/shared`). El modelo lee esa descripción, no la implementación |
| Herramientas | `buscar_api(tema)` devuelve solo los tipos que hacen falta; `ejecutar(codigo, modo)` corre el script |
| Sandbox | sin red, sin disco, sin procesos. Solo el objeto `orbit`, con los permisos del actor que ejecuta (persona, asistente o un agente concreto) (L4.11) |
| Límites | tiempo 2 s, memoria 32 MB, y un tope de operaciones por script; al pasarse, el script se corta con un error legible |
| Modo ensayo | por defecto. El script corre dentro de una transacción que **no** se guarda y se muestra la vista previa: `{ create: Item[], update: { id, changed }[], move: { id, to }[], delete: ItemId[], notices: string[] }` |
| Confirmación | la persona ve la vista previa y confirma. Recién entonces se aplica de verdad |
| Umbral de aprobación | un script de un **agente** que toque más de **10 ítems** o haga algo destructivo (borrar, o cambiar más de 25 campos) se convierte en aprobación remota (§9) |
| Historial | cada script queda entero en el historial con su actor, su resultado y los cambios que hizo |
| Errores | se devuelven en texto plano con línea y motivo (`{"error": "TypeError: orbit.items es un arreglo", "line": 3}`) para que el modelo pueda reintentar |

Si el sandbox no está, las herramientas directas (§4) siguen funcionando igual: Code Mode es
adicional, nunca requisito.

---

## 15. Datos simulados

Marcas obligatorias (H3). Nada simulado sale en el video (H4).

| Dónde | Cómo se marca |
|---|---|
| Datos | `Actor.simulated: true`; en el JSON del seed, `__sample_data__: true` |
| Interfaz | una etiqueta visible junto al elemento: "Simulado — solo para desarrollo" |
| Agentes | el nombre lleva "(simulado)" y su `Actor.kind` sigue siendo `agent` para no mentir sobre el tipo |
| Avisos y aprobaciones | los mensajes de un agente simulado llevan el prefijo `[simulado]` |
| Código | el archivo que crea datos simulados dice `HUECO:` y por qué |
| Video | **ningún** paso de `DEMO.md` se marca 🟢 con algo simulado. Los datos del seed sí valen: son entradas, no resultados (H4) |

Ejemplo en `crates/cli/src/seed.rs`: el agente `Agente simulado (desarrollo)` existe solo para
poder construir el apartado de agentes antes de que un orquestador real esté conectado.

---

## Historial

| Fecha y hora | Cambio | Pedido por | Afecta a |
|---|---|---|---|
| 2026-12-10 19:15 | v1: contratos completos (§0–§15) a partir de `docs/IDEA.md` §6, §7.3, §13, §14 y del brief T1. Tipos escritos en `crates/core` y generados a `packages/shared/types` | brief T1 | todos |
| 2026-12-10 19:15 | `crates/core` se llama `orbit-core` como paquete: un crate `core` tapa el `core` de la stdlib dentro de las macros de Tauri (`E0433`). El directorio sigue siendo `crates/core` | integrador (hallazgo de compilación) | builder-nucleo, builder-app, builder-conexiones |
| 2026-12-10 19:15 | §7 queda con la forma exacta de `DeadlineRequest` / `DeadlineResult`; los tipos viven en `orbit-core` y `crates/rules` (T3) los consume, no los reescribe | brief T1 | builder-nucleo |
| 2026-12-10 19:15 | §9 y §12: canal Telegram vía Hermes (D12). Orbit envía con `hermes send --to telegram` y no hace polling del bot | D12 | builder-conexiones, builder-nucleo |
| 2026-12-10 19:15 | Nombres de eventos de §2: se conservan tal cual los fijó la plantilla del proyecto (en español), aunque L3.1 pida identificadores en inglés, por ser claves de contrato ya declaradas. Decisión anotada para el líder | integrador | todos |
| 2026-12-10 19:15 | Cada `Cargo.toml` de miembro requiere `[lints] workspace = true` (heredado de `[workspace.lints]`). Un crate nuevo sin esa línea compila, pero avisa | integrador (config de Cargo) | builder-nucleo |
| 2026-12-10 14:25 | **v2 (§2, §5, §6, §9, §11, §12): catálogo de eventos renombrado a inglés** por D25 (`item.created`, `item.updated`, `item.moved`, `item.deleted`, `project.created`, `project.updated`, `profile.applied`, `deadline.computed`, `deadline.failed`, `agent.connected`, `agent.disconnected`, `run.started`, `run.progress`, `run.approval_requested`, `run.approval_resolved`, `run.finished`, `question.received`, `question.answered`, `question.expired`, `connection.synced`, `notice.sent`, `block.scheduled`). Los `type` del webhook (§5) pasan a ser los mismos nombres, salvo `question.asked` → `question.received`. Queda pendiente alinear el ejemplo de workflow de `docs/IDEA.md`:394, que aún dice `proyecto.creado`. **Sin coste en código**: `crates/events` todavía es un stub de T2 y ningún emisor usaba los nombres viejos | líder (D25) | todos |
| 2026-12-10 14:25 | D26: el líder aprueba las dependencias nuevas declaradas en el handoff de T1 (`ts-rs`, `@tauri-apps/*`, `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `@types/*`) y además ESLint + `typescript-eslint` + `eslint-plugin-react-hooks`. **El cambio de `pnpm lint` a ESLint no se hace ahora**: `scripts/lint.mjs` sigue en pie hasta que se decida el momento | líder (D26) | integrador |
| 2026-12-10 14:40 | `EventName` **tipado** en `orbit-core` (`crates/core/src/event.rs`): 22 variantes, nombre con puntos por serde y `as_str()`, más `ALL` y pruebas de unicidad. Genera `packages/shared/types/EventName.ts`. Es un **agregado que no rompe a nadie**: el bus de T2 (`crates/events`) todavía no existe, así que nadie tenía nombres propios que migrar | integrador (consecuencia de D25) | builder-nucleo (T2), builder-app, builder-conexiones |
| 2026-12-10 14:52 | §3 (seguridad): la fila `Origin` acepta además `http://tauri.localhost`, el origen que usa la UI **empaquetada** de Tauri 2 en Windows (en macOS/Linux sigue siendo `tauri://localhost`). Sin él, el binario Windows no podría llamar a la API local con token. **Agregado que no rompe a nadie**: `crates/api` aún no existe; el dev (`http://localhost:1420`) ya estaba cubierto | líder (aprobó el CONTRATO de T2 del canal 14:49) | builder-nucleo (T2) |
| 2026-12-10 15:05 | §7 (Datos): la tabla describía arrays planos que no existen. **Alineada con la forma real** de los ficheros de `rules/` que consume T3: sobre `{ source, data }`, `holidays` como mapa `fecha → etiqueta`, `judicial-recess` por año con `start`/`end`, `terms` con `defaults`+`terms` (sin `calendar` ni `validated_*`), y `tests/*.json` con `cases[].input`/`.expected`. **Solo documentación**: los tipos de §7 (`DeadlineRequest`/`Result`) no cambian y T3 ya funcionaba contra esta forma (hallazgo no bloqueante de qa-demo) | integrador (alineación §7 ↔ `rules/`) | builder-nucleo (T3) |
| 2026-12-10 15:20 | §12 + §3: **tipos de pregunta añadidos al origen compartido**. `Question`, `QuestionState` (`pending`/`answered`/`expired`) y `QuestionSource` (`bridge`/`api`/`mcp`) viven ahora en `orbit-core` (`crates/core/src/question.rs`) y se generan a `packages/shared/types`; añadidos al barril de `@orbit/shared`. Además, §3 fija el cuerpo de `POST /api/questions` (`{ from, text, options?, project_id? }`) y §12 dice quién puede preguntar (`agent`/`orchestrator`/`workflow`; `person`/`system`/`rule`/`integration`/`bridge` → `400`) y que `id`, `state`, `asked_at` y `source` los pone el servidor. **Agregado que no rompe a nadie**: nadie había declarado estos tipos aún (pedido de builder-nucleo para T8, `canal.md` 15:21) | integrador (pedido de T8) | builder-nucleo (T2/T8) |
| 2026-12-10 15:50 | §3: **`CreateItem` y `UpdateItem` suben al origen compartido**. Vivían como `struct` privada dentro de `crates/api/src/routes/items.rs` (T2, ya mergeado); ahora son tipos de `orbit-core` (`crates/core/src/item.rs`) generados a `packages/shared/types` y re-exportados en `@orbit/shared`, con `#[serde(deny_unknown_fields)]` en `CreateItem` (el servidor pone `id`, `created_*`, `updated_*`). `crates/api` puede importarlos de `orbit_core` en vez de repetir la forma. **Agregado que no rompe a nadie**: la forma es idéntica a la que T2 ya aceptaba; solo cambia de sitio (pedido de builder-conexiones, `canal.md`) | integrador (pedido de builder-conexiones) | builder-nucleo (T2/T8), builder-conexiones |
| 2026-12-10 16:45 | §1 + §3 + §11: **contrato de avisos proactivos (T13/T18)**. §1 añade `NoticeId` a los ids y los tipos `Notice`, `NoticeKind` (`daily_digest`/`deadline_soon`/`calendar_clash`/`block_lost`/`pending_question`/`pending_approval`), `NoticeAnswer` (`yes`/`no`/`other`) y `ProposedBlock` (`id`, `item_id`, `start`/`end` RFC 3339, `reason`); §3 añade las rutas `GET /api/day-plan`, `GET /api/notices`, `POST /api/notices/:id/respond` y `POST /api/notices/tick`; §11 fija `Notice.payload` por tipo y el mapeo `SÍ`/`NO`/`OTRA` → `answer`. Los tipos los escribe **builder-nucleo** en `feat/t13-notices` (autorizado por D33), solo aditivo; el integrador revisa la parte de `orbit-core` en ese PR. **Agregado que no rompe a nadie** (rutas y tipos nuevos) | líder (D33) + CONTRATO de builder-nucleo (`canal.md` 16:36) | builder-nucleo (T13), builder-app (T18) |
| 2026-12-10 17:05 | §6: **`log.md` → eventos**. Alineado con la implementación de T8 (`crates/store/src/runs.rs`): las líneas de `log.md` emiten eventos de **run** (`run.started`/`run.progress`/`run.finished`), **no** `item.moved`; el estado del ítem lo fija `PLAN.md`. **Corrección de redacción**, sin cambio de comportamiento (sugerencia no bloqueante de QA, `T8-qa-demo.md`) | integrador (sugerencia de QA) | builder-nucleo (T8) |
| 2026-12-10 18:40 | §1 + §11: **`NoticeKind` suma `reminder`** (CONTRATO de builder-conexiones, `canal.md` 17:32). §1 añade la variante; §11 añade su fila (`{ item_id, title, at }`, mensaje `[Orbit] Recordatorio: <title>`) y aclara que **no lleva ruta nueva**: el asistente crea un `Item { kind: reminder }` con `POST /api/items` y `crates/notify` lo detecta en el tick (clave `reminder:<item_id>`, respeta el silencio). **Agregado que no rompe a nadie**: verificado que nadie hace `match` exhaustivo sobre `NoticeKind` (solo comparaciones `==`), así que la variante no rompe compilación. La añade **T9** en `feat/t9-telegram` (stacked sobre t13); **builder-nucleo no la toca en #12** (confirmado por el líder) | integrador (CONTRATO de builder-conexiones) | builder-conexiones (T9), builder-nucleo (T13), builder-app (T18) |
| 2026-12-11 00:45 | §4: **dos herramientas MCP añadidas** (`calcular_vencimiento`, `listar_hoy`) y nota de estado de implementación (qué expone el servidor de T12 y qué queda sin exponer). **Agregado que no rompe a nadie**: son filas nuevas; los tipos que usan (`DeadlineRequest`/`DeadlineResult`, `Item`, `ProposedBlock`) ya existen en `orbit-core` y `GET /api/day-plan` ya está en §3. Pedido de builder-nucleo (`canal.md` 00:44) | integrador (CONTRATO de T12) | builder-nucleo (T12/T22), builder-conexiones (asistente), documentación |
| 2026-12-10 00:30 | **D43: Telegram deja de ser un canal de la app.** §9 (aprobaciones remotas) pasa a canal **API local / UI**; §11 (canal de avisos) → **app de escritorio**; §12 (celular) → **fuera de alcance**; §2 (`run.approval_requested`) pierde la anotación `(Telegram)`. Telegram queda como canal **del equipo** hacia la persona, no de Orbit. `NoticeKind::reminder` y la herramienta `schedule_reminder` se rescatan en **T22**. PR **#18 (T9) se cierra sin mergear** | líder (D43) | builder-conexiones, builder-nucleo, builder-app |
| 2026-12-11 10:40 | §1 + §3: **horas de silencio configurables (T31)**. §1 añade `QuietHours` (`enabled`, `start_hour`, `end_hour`; locales `0..=23`, rango inicio incluido / fin excluido, cruza medianoche; por defecto 22–7 activado; horas iguales rechazadas) y §3 las rutas `GET`/`PUT /api/settings/quiet-hours`. El motor de `crates/notify` y el aviso de escritorio de la UI leen el ajuste persistido en `settings` (migración `0014`); nada queda fijo. **Agregado que no rompe a nadie**: rutas y tipo nuevos. Lo implementa builder-conexiones en `feat/t31-quiet-hours`; el integrador revisa la parte de `orbit-core` | integrador (CONTRATO de builder-conexiones) | builder-app (T27), builder-nucleo (notify), documentación |

