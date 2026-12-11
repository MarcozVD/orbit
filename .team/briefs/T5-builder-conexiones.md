# T5 — Asistente que hace el trabajo (Groq: LLM con herramientas + Whisper) → builder-conexiones (intento 1)

**Timebox:** 180 min
**Rama:** feat/t5-assistant · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t5-assistant` (ya creado desde `origin/feat/t1-base`)
**Objetivo:** el asistente recibe un pedido en lenguaje natural (texto o voz), **decide y encadena herramientas** contra la API local de Orbit y devuelve el resultado terminado, con una línea de tiempo de lo que hizo. Es el corazón del video (paso 3: 30 + 25 puntos de la rúbrica).
**Paso de demo que habilita:** 2, 3, 5

## Contexto de producto (`.team/DEMO.md` paso 3)
La abogada dice: "me notificaron por estado un auto en el proceso Pérez". El asistente: (1) encuentra el proceso Pérez, (2) crea el ítem, (3) calcula el vencimiento con la regla (reposición, CGP art. 318), (4) propone y crea un bloque de trabajo **antes** del vencimiento en Hoy, (5) deja programado el aviso (T9 lo implementa; aquí la herramienta puede devolver "no disponible aún" con HUECO). Pide confirmación antes de escribir si la acción es ambigua. El estudiante: "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes" → ítems + bloques de estudio sin choques.

## ENTRADAS
- `.team/CONTRATOS.md` §1, §3 (API), §13b (proveedores), §15 · `docs/IDEA.md` §11, §11.2 · `LINEAMIENTOS.md` L4.2, L4.5, L4.7, L4.12 · `.team/DECISIONES.md` D10, D13
- Proveedor: **Groq** (D10). La clave está en `C:/Users/mvale/Documents/orbit/.env` como `GROQ_API_KEY` (respaldo de desarrollo, D13). **Nunca la imprimas, ni la copies a otro archivo, log, handoff o `.team/`** (L4.1, L4.12). Consulta en la documentación oficial de Groq qué modelos actuales soportan tool calling y cuál es el modelo de transcripción vigente; elige y justifica en el handoff.
- builder-nucleo (T2, en paralelo) implementa la API de §3 en `crates/api`. Programa contra el contrato; para probar antes de que exista, usa un servidor falso **solo en tests** (etiquetado, H3).

## Hacer
1. `crates/llm` (nuevo, tuyo; L1.1: se justifica porque la clave no debe salir del núcleo): lee la clave del llavero del sistema (crate `keyring`, servicio `orbit`, cuenta `groq_api_key`) con respaldo `GROQ_API_KEY` desde `.env` (crate `dotenvy`); expone `llm::router(state) -> axum::Router` con `POST /api/assistant/chat` (reenvía mensajes + definiciones de herramientas a Groq y devuelve la respuesta tal cual) y `POST /api/assistant/transcribe` (audio → texto con Whisper de Groq), `GET /api/assistant/status` (`{ connected, model }`) y `POST /api/assistant/test` (probar conexión). Mismas reglas L4.4 que la API. Pruebas sin red (cliente HTTP inyectable).
2. `apps/desktop/src/assistant` (TS): bucle agente: manda el pedido + herramientas, ejecuta cada llamada a herramienta contra la API local (`/api/items`, `/api/deadlines/calculate`, `/api/projects`…), devuelve el resultado al modelo, repite hasta terminar (máx. 8 pasos). **Valida con `zod` cada argumento que proponga el modelo antes de ejecutarlo (L4.2)**; nada ejecuta comandos de sistema (L4.5). Herramientas: `find_project`, `create_item`, `compute_deadline`, `schedule_block`, `schedule_reminder` (HUECO hasta T9), `list_today`.
3. Línea de tiempo: el bucle emite pasos `{ tool, input_resumido, resultado_resumido, estado }` que la interfaz mostrará (builder-app la pinta con `@orbit/ui`; tú exporta el hook/estado `useAssistantRun`).
4. Voz: grabación con `MediaRecorder` en la webview → `/api/assistant/transcribe` → texto en el cuadro → mismo bucle.
5. Sin modelo conectado: la app no se rompe (§13b): estado "sin modelo", mensaje claro en español.
6. Aviso de privacidad cuando se envía algo a la nube (L4.7): texto corto en la barra.
7. Pruebas: validación zod rechaza argumentos inválidos; bucle con modelo falso (solo test) ejecuta la cadena del paso 3 en orden; `crates/llm` sin red.
8. Dependencias aprobadas para esta tarea: Rust `keyring`, `dotenvy`, `reqwest` (multipart); TS `zod`. Cualquier otra: `ESCALA`.
9. Commits (inglés, Conventional Commits, `Co-Authored-By` de tu modelo), `git push -u origin feat/t5-assistant`, `gh pr create --base main`. **No hagas merge.**
10. Handoff `C:/Users/mvale/Documents/orbit/.team/handoffs/T5-builder-conexiones.md`. Pasa además revisión de seguridad (P2).

## NO hacer
- Interfaz visual (más allá del hook y tipos), Telegram, calendario de Google. Tocar `crates/api` (solo exporta tu router; builder-nucleo lo monta). Escribir la clave en cualquier sitio.

## Criterio de aceptación
- [ ] Con la clave real: `POST /api/assistant/test` → conectado (sin mostrar la clave)
- [ ] Prueba de punta a punta contra la API de T2 (cuando exista) o, si aún no, contra el falso de test: el pedido del paso 3 produce ítem + cálculo + bloque en ese orden, con la línea de tiempo
- [ ] Un audio de prueba en español se transcribe
- [ ] Argumento inválido del modelo → rechazado, no ejecutado
- [ ] `bash scripts/check.sh` verde

## Atajos permitidos
- `schedule_reminder` devuelve "no disponible aún" (HUECO) hasta T9.
