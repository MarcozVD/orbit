# T30 — QA de PR #34 — qa-demo — APROBADO

**Rama / commit probados:** `fix/t30-tool-mutates` @ `fe0a37b` (desde `main` `8b926e7`). Copia temporal `orbit-wt/qa-t30` (detached, fuera del repo), borrada al cierre.
**Entorno:** Windows 11, Git Bash para `check.sh` (C6), Node con `--test`, sin navegador ni clave real.

## Conteo

- `scripts/check.sh` hasta lint: build, `cargo test`, clippy `-D warnings`, gen-types sin deriva, typecheck OK. Lint fallo en mi archivo temporal de QA (`no-console`), no en código del builder; lo borré y repetí.
- `pnpm lint` exit 0 y `pnpm test` exit 0 sobre el commit del builder: **101 pruebas, 101 pasan, 0 fallan** (desktop 88, deska 10, shared 3).
- Pruebas QA temporales (no commiteadas): **5, 5 pasan, 0 fallan**.

## Criterio de aceptación (brief T30)

1. `check.sh` exit 0 en la copia: **cubierto en lo ejecutado** (ver nota de lint arriba; pasos posteriores verdes al repetirlos).
2. Herramientas con `mutates`: **OK**. `true`: `create_item`, `compute_deadline`, `schedule_block`, `schedule_reminder`. `false`: `find_project`, `list_spaces`, `run_workflow`, `list_today`. Ninguna que escriba quedó en `false`. Comprobado con prueba que espera el valor de cada herramienta.
3. Flujo sin clic: **OK**. Para cada paso de escritura (`create_item`, `compute_deadline`, `schedule_block`, `schedule_reminder`) el flujo se bloquea con error `Ejecutar` y no llama a la API. Con clic (`confirmed: true`) `create_item` crea el ítem. Un flujo de solo lectura (`list_today`) corre sin clic.
4. Chat normal sin flujo: **OK**. `runAssistant` con modelo falso crea el ítem sin clic (prueba QA). Cubre el bucle; **no** se probó con la clave real de `.env` ni en navegador (NO EJECUTADO, ver abajo).

## Ruta de demo

Sin cambios en la ruta de demo; el chat no pasa por `executeWorkflow`, así que no se ve afectado. Sin `unwrap()` ni errores tragados nuevos en el diff (3 archivos, +51/-5).

## Hallazgos

- **IMPORTANTE (no bloquea):** la comprobación es `if (tool.mutates && context.confirmed !== true)`. Si una herramienta llega sin `mutates` (bypass de TypeScript en JS, o una herramienta cargada en runtime), `undefined` es falsy y se ejecuta sin clic. Reproducido por POR PRUEBA: herramienta `sneaky` sin campo `mutates` corre sin clic. Sugerencia: invertir a fail-closed, `if (tool.mutates !== false && context.confirmed !== true)`. Hoy no hay herramientas así en `ASSISTANT_TOOLS`, por eso no es BLOQUEANTE.
- **SUGERENCIA:** `tools.ts` deja dos líneas en blanco al final del archivo (cosmético).
- **Nota sobre `compute_deadline`:** queda como escritura, como indica el handoff del builder. Una `compute_deadline` suelta en un flujo ahora pide clic. Es coherente con la decisión abierta del builder; no es fallo.

## Pendiente / NO EJECUTADO

- Recorrido en navegador con la clave real de `.env` (paso 3 del brief): no ejecutado. Motivo: requiere la app levantada con clave real y gasta llamadas reales; el equivalente se cubrió con modelo y API falsos.

## Para huecos

- Hallazgo IMPORTANTE de fail-closed (arriba).
- Recorrido real con clave en navegador pendiente si el líder lo quiere antes de la demo.
