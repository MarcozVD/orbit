# T30 — builder-conexiones — HECHO

**Tiempo usado:** ~35 de 45 min · **Rama / commit:** `fix/t30-tool-mutates` @ `fe0a37b` (desde `origin/main` `8b926e7`; PR #34).

## Qué se hizo

- **`mutates: boolean` obligatorio** en `AssistantTool` (tipo, no opcional): si una herramienta nueva no lo declara, no compila.
- **Marcadas:** `true` en `create_item`, `compute_deadline` (la ruta `/api/items/:id/deadlines/calculate` persiste el `Calculation` y actualiza el ítem), `schedule_block`, `schedule_reminder`; `false` en `find_project`, `list_today`, `list_spaces` y `run_workflow` (solo propone, nunca ejecuta).
- **`executeWorkflow`** usa `tool.mutates` en vez de la lista fija `MUTATING`; la constante se eliminó. Cualquier herramienta que escriba queda cubierta por declararlo, sin tocar el ejecutor.
- **Prueba:** `write_magic`, herramienta de prueba con `mutates:true` que no está en ninguna lista, queda bloqueada sin `context.confirmed === true` y ejecuta con el clic. Las pruebas de #31 (confirmación real, `confirm:true` del modelo rechazado) siguen verdes.

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (Rust, clippy `-D warnings`, tipos, lint, build de la landing, **88/88 JS**).
- `workflows.test.mjs` verde, incluida la nueva prueba.

## Criterio de aceptación

- [x] `mutates` obligatorio en el tipo.
- [x] Todas las herramientas revisadas y marcadas; las de escritura incluidas.
- [x] `executeWorkflow` bloquea por `tool.mutates`; `MUTATING` fuera.
- [x] Prueba de herramienta nueva desconocida bloqueada sin clic y ejecutada con clic; las de #31 verdes.

## Atajos tomados

Ninguno.

## Preguntas abiertas

- `compute_deadline` se marca como escritura por su ruta por ítem (persiste el cálculo). Si se prefiere tratarla como lectura, basta poner `mutates: false` y mover la persistencia fuera del paso.

## Limpieza

- Worktree limpio, sin procesos ni temporales (logs de check borrados). Disco > 15 GB.
