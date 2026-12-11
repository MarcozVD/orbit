# Arquitectura de Orbit

> Lo que **está construido** en `main` = `a7c5a3a` (11 dic 2026). Lo que no existe está en «Roadmap» y en `.team/HUECOS.md`; el producto completo, en [`IDEA.md`](IDEA.md). Sin cifras de memoria: las rutas y los nombres se verificaron en el árbol.

## 1. Vista de un vistazo

```
┌──────────────────────────── apps/desktop (Tauri 2) ─────────────────────────────┐
│  React + TypeScript + Tailwind + shadcn                                          │
│  Inicio · Vistas (Hoy, Calendario, Kanban, Materias…) · Agentes · Flujos        │
│  Asistente (chat/orbe, voz de entrada) · Avisos (tarjeta + toast nativo)        │
│         │ fetch con X-Orbit-Token                │ invoke api_config            │
│         ▼                                        ▼                              │
│  http://127.0.0.1:8765  ◄── token efímero ──  Rust (Tauri)                      │
└─────────────────────────────────────────────────────────────────────────────────┘
          │                                        │
          ▼                                        ▼
┌───────────────────── crates/api (axum) ─────────────────────┐
│ /api/items  /api/spaces  /api/projects  /api/day-plan  /api/events    │
│ /api/notices  /api/questions  /api/settings/quiet-hours  /ws           │
│ /api/deadlines/calculate  /api/items/:id/deadlines/calculate          │
│ /api/assistant/*                                                        │
└───────┬───────────────┬───────────────┬───────────────┬─────┘
        ▼               ▼               ▼               ▼
   crates/store    crates/rules    crates/notify   crates/llm
   SQLite/sqlx     vencimientos    avisos+plan     Groq proxy
        │               │               │               │
        └───────────────┴──── crates/events (bus + eventos) ──────┐
                                                                  ▼
   crates/bridge (.team/ ⇄ respuestas.md)      crates/mcp (stdio, rmcp)
   crates/cli (seed · demo · gen-types · mcp)  crates/voice (placeholder)
```

Diagrama de bloques, no de despliegue: todo corre en la máquina de la persona; la única salida a red es la API del proveedor de LLM.

## 2. Aplicaciones

| App | Qué es | Estado |
|---|---|---|
| `apps/desktop` | App de escritorio Tauri 2 + React. Onboarding por oficio, Inicio con el asistente, vistas con tema y módulos, Agentes, Flujos, Configuración/Sobre mí/Cuenta, avisos. | Construida; `check.sh` verde con 157 pruebas de escritorio |
| `apps/deska` | Orbit Lite: panel estático (Vite + `@orbit/ui`) con `compute_deadline`, `list_today`, `add_item`, `panel.json` y ZIP de publicación. | Construida y empaquetada; **no probada en Deska real** (H69) |
| `apps/landing` | Página pública con propuesta, oficios, cómo funciona, planes D49 y capturas. | Construida (`dist/`); **sin publicar** (H60) |

## 3. Crates (Rust)

| Crate | Responsabilidad | Notas |
|---|---|---|
| `core` | Tipos del dominio y origen de los tipos TypeScript (`ts-rs`). | `UpdateItem` aún omite dos campos (H8) |
| `store` | Persistencia SQLite con `sqlx`; ítems, espacios, proyectos, eventos, cálculos, avisos, preguntas, perfiles. | Semilla ficticia relativa a hoy, salvo el cálculo del recurso Pérez (H100) |
| `events` | Bus en proceso de eventos confirmados; alimenta `/api/events` y `/api/ws`. | |
| `rules` | Motor de vencimientos: días hábiles, festivos, vacancia, unidades, reglas con norma y fuente. | Tablas 2026–2027 sin validación jurídica (H4) |
| `api` | Servidor axum en `127.0.0.1` con token; rutas de §3 y `/api/ws`. | `tick` de avisos solo en demo/debug (H72); sin paginar (H21) |
| `notify` | Motor de avisos: vencimientos, silencio, propuesta de bloques. | `NoticeKind` parcial (H53) |
| `llm` | Puente al proveedor: chat con herramientas y transcripción; la clave no sale del núcleo. | Groq `openai/gpt-oss-120b` + `whisper-large-v3` (`provider.rs:24,28`); `#[ignore]` en pruebas en vivo (H74) |
| `bridge` | Lee `.team/` (plan, log, canal, decisiones, huecos, handoffs) y escribe `respuestas.md`. | Es lo que hace real el apartado Agentes |
| `mcp` | Servidor MCP por stdio con `rmcp`: leer tablero, crear/mover ítems, Hoy, calcular vencimiento, preguntar. | En `main` desde #26 (T12) |
| `voice` | Respuesta hablada con interruptores de privacidad. | **Placeholder** (`lib.rs:1-5`); no construido (H83) |
| `sandbox` | Code Mode (QuickJS). | **Placeholder** (`lib.rs:7`); no construido (H83) |
| `cli` | `orbit seed`, `orbit demo [--ui]`, `orbit gen-types`, `orbit mcp`. | `demo` siembra, arranca API y abre la app |

Paquetes: `packages/shared` (tipos generados, cliente, i18n, paquetes de perfil) y `packages/ui` (componentes compartidos, asistente, shell; créditos en `CREDITS.md`). Datos: `rules/` (festivos, vacancia, términos, pruebas) y `crates/store/data/profiles.json` (perfiles y módulos de oficio).

## 4. Flujo del asistente

1. La persona escribe o dicta en **Inicio**. El audio va a `POST /api/assistant/transcribe` (Whisper) y el texto a `POST /api/assistant/chat`.
2. `crates/llm` llama a Groq con el catálogo de herramientas. La clave se lee del llavero (o `.env` de desarrollo) y **nunca llega a la webview** (L4.12).
3. El bucle del cliente (`apps/desktop/src/assistant/loop.ts`) ejecuta cada *tool call* contra la API local: `find_project`, `compute_deadline`, `create_item`, `schedule_block`, `schedule_reminder`, `plan_blocks`, `run_workflow`, `navigate`, `list_spaces`, `list_today`.
4. El cálculo de plazos es determinista (`crates/rules`) con regla, norma y días excluidos; el modelo no hace la aritmética.
5. Las escrituras pasan por la API con el actor `agent`/`person`; los eventos confirmados se publican en el bus y la UI se actualiza. `navigate` mueve la vista y el orbe conserva la línea de tiempo.
6. Los avisos se crean en `crates/notify` (o se disparan con `POST /api/notices/tick` en demo); la tarjeta Sí/No/Otra hora responde por `/api/notices/:id/respond` y crea el bloque.

**Lo que falla hoy en esa cadena** (ver `HUECOS.md`): la frase del guion no dispara la cadena completa (H96), hay fechas erróneas y duplicados (H97), el 429 corta la cuarta llamada (H103, PRs #43/#44), la línea de tiempo se acumula (H98) y el aviso enseña el protocolo crudo (H99).

## 5. Seguridad (L4) y límites

- **API solo local**: escucha en `127.0.0.1:8765` y exige `X-Orbit-Token`; dentro de Tauri el token lo entrega el comando `api_config` (`apps/desktop/src/api/config.ts:3-27`). En navegador, token efímero por `.env.local` (H38).
- **Clave del modelo**: llavero del sistema (servicio `orbit`), no en la webview; el crate `llm` existe justamente para eso (`crates/llm/src/lib.rs:1-10`).
- **Contenido del modelo**: se pinta como texto; no hay `innerHTML` ni `dangerouslySetInnerHTML` en `apps/` ni `packages/` (grep). Falta la prueba con HTML (H55).
- **Escrituras**: el asistente pide confirmación antes de escribir y las respuestas de agentes pasan por el puente; no hay shell, fs ni http nuevos en permisos de Tauri (H77 revisa los de notificación).
- **Deuda**: CSP del shell en `null` (`tauri.conf.json:29`, H9), sin límite de frecuencia en `/api/assistant/*` (H12) y el toast de pregunta muestra el texto completo (H75).
- **Privacidad de datos ficticios**: el seed está rotulado como ficticio y usa iniciales en salud; el video no muestra datos reales.

## 6. Pruebas y verificación

- `bash scripts/check.sh`: Rust (incluye `cargo clippy` y pruebas), shared, deska y desktop; EXIT 0 en `main` `a7c5a3a` (157/157 escritorio).
- Pruebas en vivo del LLM están `#[ignore]` (H74); no corren en `check.sh`.
- La ruta de demo se prueba en la ventana Tauri real; el veredicto vigente está en `.team/handoffs/T29-qa-demo.md` (rojo en 3, 4, 5 y 6).

## 7. Roadmap

Lo planeado y no construido (Google Calendar/ICS, Code Mode, voz de salida, onboarding conversacional, perfiles completos, sync, móvil) está en [`IDEA.md`](IDEA.md) §24 y §26, y su deuda concreta en `.team/HUECOS.md`. No se presenta aquí como existente.
