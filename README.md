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

### Telegram through Hermes (optional)

Avisos y recordatorios salen por Telegram con el gateway de Hermes ya configurado; Orbit no hace
polling de su propio bot (D12). El canal se activa con `ORBIT_TELEGRAM=1` al arrancar la app.
Para recibir respuestas (`SÍ`/`NO`/`OTRA <bloque>`) hay que instalar el gancho en el perfil de
Hermes que atiende el chat:

```powershell
pwsh -File crates/notify/hermes-hook/install.ps1 -Chat <tu chat id> -Profile equipo
pwsh -File crates/notify/hermes-hook/uninstall.ps1 -Profile equipo
```

El token no se pasa por línea de comandos: `install.ps1` lo lee de `-TokenFile` (por defecto el
de la app Tauri) o de `ORBIT_API_TOKEN`, y el chat de `-Chat` o `ORBIT_TELEGRAM_CHATS`. El código
del gancho no contiene ningún dato real; la configuración queda en
`%LOCALAPPDATA%\orbit\hermes-hook.json` (permisos del usuario, fuera del repo). Detalles, pruebas
y rutas: [`crates/notify/hermes-hook/README.md`](crates/notify/hermes-hook/README.md).

## License

`<TBD>`
