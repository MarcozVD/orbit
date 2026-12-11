# T17 — Panel "Orbit Lite" para Deska (+10) → builder-nucleo (intento 1)

**Timebox:** 240 min
**Rama:** feat/t17-deska · **Worktree:** el tuyo, `C:/Users/mvale/Documents/orbit-wt/t2-core`: `git fetch && git switch -c feat/t17-deska origin/main`. Si QA pide cambios en T13 (#12), vuelves a `feat/t13-notices`.
**Antes (15 min, PR propio):** cuando #10 esté en main, rama `fix/t8-answers-local-time` desde `origin/main`: el puente escribe `respuestas.md` con hora UTC en nanosegundos y CONTRATOS §12 muestra hora local con offset; el código sigue al contrato (es el archivo que lee la persona). Con prueba.
**Objetivo:** Orbit vive dentro de Deska como community panel: un panel web estático "Orbit Lite" que calcula vencimientos y muestra Hoy, con acciones que otros agentes de Deska pueden usar.
**Paso de demo que habilita:** 6b (+10 de la rúbrica: 7 por el panel y 3 por acciones usables por otros agentes; debe verse en el video y el README dice cómo instalarlo)

## ENTRADAS
- D22, `.team/DEMO.md` paso 6b, docs de Deska: https://deska.dev/es/docs (panel.json, SDK `window.deska`, acciones de agente; límites: un panel con acciones no usa red, máximo 16 acciones, esquemas con `maxLength`/`maxItems`).
- `rules/` (JSON de festivos, vacancia y reglas) y `rules/tests` (casos); `crates/rules` es el motor de referencia; `packages/ui` y D35 para el estilo (sólido, radios 3/2 px).

## Hacer
1. Motor de vencimientos en TypeScript que lee los mismos JSON de `rules/` (copiados al build, no duplicados a mano) y pasa **todos** los casos de `rules/tests`, igual que el motor Rust.
2. Panel estático (Vite → carpeta) con `panel.json` según la documentación. Interfaz mínima: calculadora de términos, lista de hoy y agregar ítem, guardando con el almacenamiento que ofrezca el SDK (sin red).
3. Acciones de agente en `panel.json`: `compute_deadline` (read), `list_today` (read), `add_item` (write), con esquemas estrictos y validación en el handler.
4. Script que empaqueta la carpeta y sección "Orbit en Deska" en el README (cómo cargarla e instalarla).
5. Prueba en Deska real (instalada en esta máquina; si no la encuentras, `ESCALA`): cargar la carpeta, ver el panel, y que un agente de Deska llame `compute_deadline` por el MCP de Deska.

## NO hacer
- Red en el panel. Tocar `apps/desktop` o `crates/*` más allá de lo mínimo. **Enviar el panel a revisión de Deska** (lo decide la persona; avisa al líder cuando esté listo).

## Criterio de aceptación
- [ ] Casos de `rules/tests` verdes en TS.
- [ ] Panel cargado en Deska (captura `.team/capturas/T17-*.png`).
- [ ] Un agente de Deska llama `compute_deadline` y recibe el resultado correcto (captura o log).
- [ ] README con "Orbit en Deska"; `bash scripts/check.sh` verde.

## Entrega
PR contra main + `.team/handoffs/T17-builder-nucleo.md`.
