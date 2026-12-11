# Orbit

**Your work, organized the way your profession organizes it.**

> **En español:** Orbit es un organizador de escritorio que se arma según tu profesión: calendario, tareas y proyectos en un solo lugar, con las reglas de tu oficio (por ejemplo, términos judiciales para un abogado) y un asistente de voz y texto. En construcción durante la hackatón del 10 al 12 de diciembre de 2026.

<!-- screenshots -->

## What it is

Orbit is designed as:

- **A single place for your day** — calendar, tasks, projects and deadlines, synced with the calendar you already use.
- **Profiles that carry the rules of your trade** — not templates: lawyer deadlines with holidays and court recess, student courses, assignments and exams.
- **An assistant that sets up and runs your space** — describe your work by voice or text; the assistant arranges your views and vocabulary, then helps you capture and organize items.
- **Local-first** — your data lives on your machine; the cloud is optional.
- **Agents are optional** — if you work with AI agents, any orchestrator can report progress into Orbit; if you don't, the agent section stays out of your way.

## Status

**Under construction.** Orbit is being built during the hackathon of December 10–12, 2026. The features described above are the intended product; none of them is shipped or stable yet. Demo data will be clearly fictional and labeled. Simulated pieces are used only for development and testing, are labeled as such, and never appear in the demo video.

## Stack

Target stack for the hackathon build:

| Layer | Technology |
|---|---|
| Desktop | Tauri 2 |
| Core | Rust: tokio, axum, sqlx + SQLite, `rmcp`, `notify` |
| Interface | React + TypeScript + Tailwind |
| Assistant | Groq (LLM with tools and Whisper), with a bring-your-own-model option |
| Connections | Google Calendar / ICS; Telegram through the Hermes gateway |
| Monorepo | pnpm workspaces + Cargo workspace |

## Repository layout

Planned layout (being scaffolded during the hackathon):

```
/apps/desktop          → Tauri + React
/apps/deska            → panel estático Orbit Lite para Deska
/crates
  /core                → domain types (source of the generated TS types)
  /store /events /rules /api /mcp /bridge /notify /voice /sandbox /cli
/packages/shared       → generated types, client, i18n, profile packages
/rules                 → holiday and court-recess tables, per-profile rules (data)
/docs                  → product and architecture docs
/.team                 → the agent team's plan, decisions, handoffs and log
```

## How it's built

Orbit is built by a team of AI agents — a leader, an integrator, builders, QA, a security reviewer and a gap tracker — working across three harnesses (Claude Code, Codex CLI and OpenCode). The team coordinates through the files in [`.team/`](.team/): plan, decisions, briefs, handoffs, QA reports and the gap log. Those files are kept in the repository as evidence of how the product was built. A summary of the team, the models and the results is coming to [`docs/AGENTES.md`](docs/AGENTES.md) (coming soon).

## Getting started

`<coming soon>` — a single command will start the app with sample data.

## Usar Orbit desde tu agente

Abre la app de Orbit y compila la CLI con `cargo build -p cli`. Usa la ruta absoluta de `target/debug/orbit.exe` en Windows o `target/debug/orbit` en macOS y Linux.

En **Claude Code**, registra el servidor local por stdio:

```sh
claude mcp add --transport stdio orbit -- C:/ruta/a/orbit/target/debug/orbit.exe mcp
claude mcp list
```

En **Claude Desktop**, usa **Settings → Developer → Edit Config**, agrega esta entrada a `mcpServers` y reinicia Claude Desktop:

```json
{
  "mcpServers": {
    "orbit": {
      "command": "C:/ruta/a/orbit/target/debug/orbit.exe",
      "args": ["mcp"]
    }
  }
}
```

La CLI lee el archivo privado `api.token` de la instalación de escritorio. Si Orbit usa una base personalizada, configura `ORBIT_DB_PATH` con la misma ruta absoluta en el cliente MCP. Para `orbit demo --ui` con la base por defecto, usa la ruta absoluta de `data/orbit.sqlite` del repo. Si cambiaste el puerto de Orbit, pasa el mismo `ORBIT_API_PORT` a la configuración del cliente. En Claude Code estas variables se pueden fijar con `--env NOMBRE=valor` antes de `--`; en Claude Desktop van en `env` dentro de la entrada `orbit`.

Prueba «¿Qué vence esta semana?». El agente puede leer el tablero, crear y mover ítems, consultar Hoy, calcular un término desde `start_date` y `rule_id`, y enviar preguntas a la bandeja Agentes. `preguntar_usuario` con `wait: true` espera hasta 25 segundos. [Claude Code por stdio](https://code.claude.com/docs/en/mcp#option-3-add-a-local-stdio-server) · [Configuración de Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers).

## Orbit en Deska

Orbit Lite calcula vencimientos del calendario judicial colombiano y guarda pendientes para Hoy (hora de Bogotá). Funciona sin un servidor Orbit y conserva los pendientes en el almacenamiento local del panel de Deska.

1. Instala la aplicación de escritorio de Deska. Usa una versión que admita paneles de la comunidad (1.26 o posterior) y MCP de paneles (SDK 4).
2. Desde la raíz de Orbit, ejecuta `pnpm install --frozen-lockfile` y `pnpm --filter orbit-deska build`. La carpeta lista para cargar es `apps/deska/dist/`.
3. En Deska abre **Marketplace → Tuyos → Mis paneles → Crear un panel → Cargar una carpeta**. Selecciona `apps/deska/dist/`, donde está `panel.json`, y abre Orbit Lite en el lienzo. En versiones con el flujo anterior, busca **Crear un panel** en la biblioteca de paneles.
4. Para probar el MCP, abre una tarea supervisada local y permite las acciones del panel. Pídele al agente que calcule cuándo vence una reposición iniciada el 7 de diciembre de 2026. En una carpeta cargada, el agente puede descubrir el panel con `panels_connected` y llamar `panel_action` con `action: "compute_deadline"` e `input: { "start_date": "2026-12-07", "rule_id": "reposicion" }`. Resultado esperado: `2026-12-11`.

`compute_deadline` y `list_today` leen datos. `add_item` guarda un pendiente de hoy y recibe `{ "title": "Revisar el expediente" }`. Si tu versión de Deska conecta paneles por tarea, primero usa **Conectar a una tarea**. [Guía de Deska para cargar un panel](https://www.deska.dev/docs/panel-debugging) · [MCP para paneles](https://deska.dev/es/docs/panel-mcp).

Para archivar o compartir el paquete, ejecuta `pnpm --filter orbit-deska run package`. Compila el panel y deja `apps/deska/orbit-lite.zip` con `panel.json` en la raíz. Usa el `tar.exe` integrado en Windows o el comando `zip` en macOS y Linux. Para cargarlo en Deska, selecciona `apps/deska/dist/` o la carpeta donde extraigas el ZIP. [Formato del paquete Deska](https://www.deska.dev/docs/panel-manifest).

## License

`<TBD>`
