# T8 — Puente de archivos `.team/` + preguntas de agentes (núcleo) → builder-nucleo (intento 1)

**Timebox:** 150 min
**Rama:** feat/t8-bridge · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t8-bridge` (desde `origin/feat/t2-core`; cuando PR #5 entre a main, `git merge origin/main`)
**Objetivo:** `crates/bridge` lee la `.team/` real del repo y la convierte en un proyecto de Orbit (tareas → ítems, agentes → actores, handoffs → runs, bitácora → eventos), detecta preguntas de agentes y escribe respuestas solo en `.team/respuestas.md`. Expuesto por la API.
**Paso de demo que habilita:** 6 ("así construimos Orbit": el tablero del equipo que lo construyó, y un agente que pregunta)

## ENTRADAS
- `.team/CONTRATOS.md` §1 (Actor, Run), §2 (eventos `agent.*`, `run.*`, `question.*`), §3 (`/api/questions*`), §6 (puente, reglas de mapeo), §12 (preguntas), §15 · `LINEAMIENTOS.md` L4.2, L4.8, L4.9, L2.2
- La `.team/` real: `C:/Users/mvale/Documents/orbit/.team/` (PLAN.md con su tabla Tareas, log.md, canal.md, handoffs/). Úsala en lectura para probar; **en tests usa una copia en un directorio temporal**. El formato real puede diferir de §6 (p. ej. log.md tiene líneas `- fecha · agente · frase`): el parser debe tolerar ambos y no fallar con líneas que no entiende.

## Hacer
1. `crates/bridge`: parsers de `PLAN.md` (tabla Tareas; mapeo de emojis de §6), `log.md`, `canal.md`, `handoffs/*.md`. Idempotente (ID de tarea + hash).
2. Vigilancia con el crate `notify` (preaprobado) sobre **una** carpeta configurada (`ORBIT_BRIDGE_DIR`, por defecto la `.team/` del repo en modo demo). Validación de rutas L4.8 (sin `..`, sin symlinks fuera).
3. Al detectar cambios: crea/actualiza un `Project` "Orbit (equipo de agentes)" con sus ítems, actores `kind: agent` (`bridge:<nombre>`), runs por handoff, y emite los eventos de §2 por el bus de T2.
4. Preguntas §12: patrones `PREGUNTA … → @usuario` y `ESCALA` en canal → `question.received`. `POST /api/questions/:id/answer` escribe en `.team/respuestas.md` en modo agregar con el formato de §12 (L4.9) y emite `question.answered`. Nunca ejecuta texto de una pregunta (L4.5). `GET /api/questions`, `POST /api/questions` (§3).
5. Monta el puente al arrancar la API (CLI demo y Tauri).
6. Pruebas sobre una copia temporal de `.team/`: idempotencia, mapeo de estados, detección de preguntas, escritura solo-agregar en respuestas, rechazo de rutas fuera de la carpeta.
7. Commits (inglés, `Co-Authored-By` de tu modelo), `git push -u origin feat/t8-bridge`, `gh pr create --base main`. Handoff `.team/handoffs/T8-builder-nucleo.md`.

## NO hacer
- Interfaz (el apartado de agentes lo pinta builder-app). Telegram (T9). MCP (T12). Escribir en `.team/` fuera de `respuestas.md`.

## Criterio de aceptación
- [ ] Con `cargo run -p cli -- demo --ui`, `GET /api/items?project_id=<orbit-team>` devuelve las tareas reales de `.team/PLAN.md` con su estado y agente
- [ ] Editar `.team/PLAN.md` (en la copia de test) actualiza el ítem en < 2 s y emite `item.updated`/`item.moved`
- [ ] Una línea `PREGUNTA ¿…? → @usuario` crea una pregunta; responderla por la API agrega al archivo de respuestas
- [ ] `bash scripts/check.sh` verde
