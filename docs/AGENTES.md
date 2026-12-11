# Los agentes que construyeron Orbit

> Cifras al **11 dic 2026, ~11:30**, sobre `main` = `a7c5a3a`. Fuentes: `.team/log.md`, `.team/DECISIONES.md`, `.team/**/T*.md` y el listado de `.team/handoffs/`. Nada de memoria: cada número se puede volver a contar en esos archivos. Los PR **#42, #43 y #44 siguen abiertos**, así que no cuentan como cerrados.

## 1. El equipo

Siete agentes y un líder (D1, D11). Seis corren en terminales `hc` dentro de Herdr; el líder orquesta y decide (D11, D54).

| Agente | Rol | Modelo registrado | Handoffs escritos | Tareas (T) |
|---|---|---|---|---|
| **líder** | Orquesta, decide, fusiona lo que autoriza la persona, escribe briefs | Claude **Opus 5.5**, esfuerzo max (D1, D3) | — (65 decisiones en `DECISIONES.md`) | D1–D65 |
| **integrador** | Fusiona PRs, vigila `main` y `check.sh`, resuelve conflictos, limpia ramas y `target/` | DeepSeek (D1); relevo **Claude Haiku 5.5 max** (log 23:44); TokenRouter `-1017` (log 10:52) | 3 (`T1`, `T38`, `T39`) | T1, T38, T39 |
| **builder-app** | Interfaz: armazón, vistas, Inicio, agentes/flujos, shadcn, movimiento | Claude **Sonnet 5.5** (D1); **Opus 5.5** para el refactor T42 (D63) | 12 | T4, T4b, T18, T19, T20, T21, T23, T26, T27, T32, T33, T40 |
| **builder-nucleo** | Rust: núcleo, reglas, avisos, MCP, perfiles, motores de oficio | Codex **gpt-6.2-sol** (D1), esfuerzo medium (D3) | 9 | T2, T3, T8, T12, T13, T17, T26a, T35, T44 |
| **builder-conexiones** | Asistente LLM, puente de archivos, Deska, voz, presupuesto de tokens | DeepSeek (D1); TokenRouter `-1017` (log 10:52) | 12 | T5, T9, T24, T24b, T25, T28, T30, T31, T34, T36, T37, T41 |
| **qa-demo** | Ruta de demo en ventana Tauri, pruebas de regresión, veredictos por PR | DeepSeek (D2); relevos Antigravity y Codex, luego OpenCode Zen (D50); TokenRouter `:free` (log 10:52) | 27 | T0–T5, T8, T9pr, T13, T17–T23, T26–T31, T34, T36 (ver handoffs) |
| **revisor-seguridad** | Revisión L4 y de secretos; informes `T<n>-seguridad.md` | DeepSeek (D1) | 9 | T5, T9, T22, T24–T25, T28, T30, T31, T34, T36 |
| **huecos** | Registra atajos en `HUECOS.md`, escribe documentación de cierre | DeepSeek free (D4); Haiku (log 23:44); DeepSeek flash en TokenRouter (log 11:10) | 3 (+T46 en curso) | T0, rondas r1/r2, T46 |
| **investigador** | Solo `.team/investigacion/`: módulos por carrera y menús por perfil | OpenCode Zen (D51) | — | R1, R2 |

Un handoff no es una tarea: hay reintentos y tareas partidas (T24/T24b, T26/T26a). El directorio `.team/handoffs/` tiene **76 archivos `.md`** (75 con nombre de tarea o ronda, más `recorrido-video-qa.md`), sin contar `.gitkeep`.

## 2. Qué cerró cada uno (con evidencia)

| Entrega | Evidencia |
|---|---|
| **Esqueleto y contratos**: monorepo pnpm + Cargo, Tauri 2, tipos TS desde Rust, CI, MCP por stdio | T1 (integrador), `crates/core`, `crates/mcp/src/lib.rs` (`serve_stdio`) |
| **Núcleo de datos**: SQLite, ítems, espacios, proyectos, eventos, API axum | T2, T8; `crates/store`, `crates/api` |
| **Motor de vencimientos**: calendario judicial CO, festivos, vacancia, cálculo explicado | T3; `crates/rules`, `rules/co/**` |
| **Asistente real**: Groq `openai/gpt-oss-120b` con herramientas, Whisper `whisper-large-v3`, clave fuera de la webview | T5, T34, T37, T41; `crates/llm/src/provider.rs:24,28` |
| **Avisos**: motor de avisos, notificación nativa de Windows, tarjeta Sí/No/Otra hora, horas de silencio | T13, T22, T31; `crates/notify`, `apps/desktop/src/notify` |
| **Puente de archivos**: lee `.team/` y escribe respuestas | T8; `crates/bridge/src/lib.rs:179-217`, `respuestas.md` |
| **Vistas e Inicio**: onboarding por oficio, Inicio con asistente, vistas con tema, Agentes y Flujos, shadcn + GSAP | T20, T21, T32–T35, T40; `apps/desktop/src/views`, `packages/ui` |
| **Perfiles de oficio**: abogado, estudiante, contador, médica con módulos propios y datos | T26, T26a, T44; `crates/store/data/profiles.json`, `rules/co/**` |
| **Deska**: panel Orbit Lite, `compute_deadline`/`list_today`/`add_item`, ZIP de publicación | T17; `apps/deska/` |
| **Landing**: página con planes D49 y capturas | T28; `apps/landing/` (construida; sin publicar) |

## 3. Vueltas de corrección (no todas salieron bien a la primera)

- **#21** (T21) entró **RECHAZADO** por atajos sin marca y contraste; ronda 2 **APROBADA** (`677ee2e`) y se fusionó con `--squash` (`9c60e8e`, D47).
- **#22** (T22) necesitó **ronda 3** de QA para las horas de silencio; corregido en `867ed77` (H70) y fusionado en `0273d00`.
- **#24** (T23) **RECHAZADO** en QA: a 1280×800 el tablero salía apilado; no entró a `main`. El rediseño lo absorbió D56/T32–T33.
- **T29** (QA de la ruta completa) devolvió **rojo en los pasos 3, 4, 5 y 6** (handoff `T29-qa-demo.md`); de ahí nacen H96–H103.
- **#25** (Deska) se dio por bueno **sin prueba en Deska real** por decisión de la persona (D53); sigue H69.
- **#42/#43/#44** tienen `check.sh` verde y 164/167/183 pruebas, pero **no están fusionados ni QA-ados** al cerrar esta pasada.

## 4. Decisiones y recortes que explican el producto

Todas en `.team/DECISIONES.md`; las que más afectan a lo que se ve:

| Decisión | Recorte o cambio |
|---|---|
| **D43** | **Telegram no es canal de Orbit**; solo avisa al equipo. Avisos de la app: notificación nativa + respuesta en la app. Reemplaza D7/D12. |
| **D48** | **Google Calendar sale del video**; en la app queda «próximamente» sin fingir conexión. T7 pasa a después de la hackatón. |
| **D49** | Planes Gratis/Pro/Equipos y precios; «Cambiar plan» espera landing publicada. |
| **D56** | Rediseño: barra tipo Spotify, vistas con tema y huecos fijos (adiós arrastrar/redimensionar libre), Inicio con asistente. |
| **D62** | shadcn como única fuente de componentes, diseño plano, GSAP, Dictar/Hablar y cola cuando el proveedor limita. |
| **D63** | Refactor completo del frontend (T42) con Opus a partir de las 13:00; T40 queda absorbido. |
| **D64** | Oficios de verdad: módulos por perfil, menú por perfil (T45), LLM propio (T43) y avisos del equipo por Telegram (solo equipo). |
| **D65** | Cierre sábado 12 dic 13:00; congelamiento viernes 22:00; video de 2 min. |

Recortes de alcance: Code Mode, voz de salida y onboarding conversacional no se construyeron (H83); Google/ICS no se construyó (H80); la landing no se publicó (H60).

## 5. Huecos registrados

`huecos` mantiene `.team/HUECOS.md`: **69 abiertos** (7 alta, 25 media, 37 baja), **26 tapados** y **11 descartados** al 11 dic 11:30. Los atajos nacen de los handoffs, de las marcas `HUECO:`/`TODO`/`FIXME` del código y de los avisos del canal; se clasifican por severidad y se ordenan en «Prioridad post-hackatón». Los que afectan la grabación están arriba y escalados al líder (H96, H97, H100, H101, H103, H72, H99, H98).

## 6. Cómo el equipo aparece dentro de Orbit

Orbit no tiene datos de demostración sobre agentes: lee el equipo real.

1. `crates/bridge` vigila `.team/PLAN.md`, `log.md`, `canal.md`, `DECISIONES.md`, `HUECOS.md` y `handoffs/*.md` (`crates/bridge/src/lib.rs:179-217`).
2. `crates/bridge/src/parse.rs` extrae la tabla **Tareas**, las preguntas `→ @usuario` y los agentes.
3. La app los pinta en **Agentes** (feed, proyecto, agente) y **Flujos** (T35/D56).
4. Al responder, el puente escribe `.team/respuestas.md` en el formato de `CONTRATOS.md` §12.
5. Medido en la ruta de QA sobre `a7c5a3a`: **18 tareas abiertas, 17 preguntas, 9 agentes** (handoff T29, paso 6).

El mismo tablero se puede leer desde fuera con el **MCP** (`orbit mcp`): leer tablero, crear/mover ítems, Hoy, calcular vencimiento y preguntar. El README explica cómo conectarlo a Claude Code o Claude Desktop.

## 7. Cómo el producto usa IA

- **Asistente del producto**: LLM en la nube (Groq) con *tool calling* sobre acciones reales (`apps/desktop/src/assistant/tools.ts`: `find_project`, `compute_deadline`, `create_item`, `schedule_block`, `schedule_reminder`, `plan_blocks`, `run_workflow`, `navigate`, `list_spaces`, `list_today`). Voz de entrada con Whisper; la clave vive en el llavero y nunca en la webview (L4.12).
- **Reglas, no IA**: los plazos los calcula `crates/rules` con tablas de festivos y vacancia y una norma con fuente; el modelo solo elige la regla y los datos.
- **Apartado de agentes**: no es un chatbot; es un tablero que cualquier orquestador actualiza (puente de archivos o MCP).
- **Deska**: un agente externo llama `compute_deadline` como acción de panel.

## 8. Lo que este documento no afirma

- No hay cifras de "tokens" ni de "líneas escritas": no se midieron de forma reproducible.
- No se afirma que los PR abiertos estén listos: #42, #43 y #44 esperan QA/merge.
- No se presenta Deska como probado en Deska real: H69 sigue abierto.
- No se presenta Google Calendar, Code Mode ni voz de salida como construidos: H80 y H83.
