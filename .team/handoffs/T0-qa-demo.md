# T0 — qa-demo — APROBADO

**Tiempo usado:** ~5 de 40 min · **Rama / commit:** `docs/t0-readme` @ `763c79c` (PR #3) · copia limpia `orbit-wt/qa-t0` (detached).
**Entorno:** Windows · revisión de documento (no requiere build).

## Qué se hizo
`git diff origin/main...HEAD` sobre la rama, lectura íntegra del `README.md` y contraste de cada afirmación con el estado real del repo.

## Evidencia
- `git diff --stat origin/main...HEAD` → **`README.md | 61 +`, 1 archivo**. `git status --short` vacío. No toca nada más.
- El README no promete nada como hecho: estado = «**Under construction**», «none of them is shipped or stable yet», «Demo data will be clearly fictional and labeled», y `Getting started` = `<coming soon>` con «a single command will start the app with sample data» en futuro. El layout va bajo «Planned layout (being scaffolded during the hackathon)». Licencia `<TBD>`.
- Coherente con `DEMO.md`/`IDEA.md`: mismo producto y misma promesa de un comando único con datos de ejemplo (que T1 ya provee con `pnpm demo`).
- `docs/AGENTES.md` se anuncia como «coming soon», no como entregado — no infla.

## Criterio de aceptación (del brief)
- [x] Solo `README.md`.
- [x] Nada prometido como hecho.

## Hallazgos
Ninguno.

## Ruta de demo
- No habilita ningún paso; es material de apoyo (paso 7: repo). `DEMO.md` sin cambios.

## Para huecos (no bloqueante)
- H · CI: `gh pr checks 3` → «no checks reported», esperado: el workflow `ci.yml` llega con T1 (aún sin mergear en `main`), así que un PR solo-docs no dispara job. No es un fallo del PR #3.
- H · Cuando T6 escriba `docs/AGENTES.md`, verificar que coincide con `.team/log.md` y los handoffs (nada inflado) — la frase del README sobre el equipo se apoyará en ese doc.

## Limpieza
- Worktree `qa-t0` se elimina al cerrar. Sin cambios en el repo principal.

## Conteo
0 pruebas automatizadas (es documentación); verificación por lectura y diff. **0 hallazgos bloqueantes.**
