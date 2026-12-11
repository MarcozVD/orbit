# T8 — QA de PR #10 (`feat/t8-bridge`, puente `.team/` + preguntas) → qa-demo

**Timebox:** 40 min · **Brief del builder:** `.team/briefs/T8-builder-nucleo.md` · **Handoff:** `.team/handoffs/T8-builder-nucleo.md`
**Copia:** tu worktree único de QA, `C:/Users/mvale/Documents/orbit-wt/qa` (créalo una vez con `git worktree add --detach ../orbit-wt/qa origin/main` si no existe). Por PR: `git checkout --detach <sha> && git clean -fdx -e target -e node_modules`, luego `pnpm install --frozen-lockfile`. No crees una copia por PR (D30) y no compartas `CARGO_TARGET_DIR` (C10).

## Verificar
1. `bash scripts/check.sh` verde.
2. `cargo run -p cli -- demo --ui` con `ORBIT_BRIDGE_DIR` apuntando a **una copia temporal** de `.team/` (nunca escribir en la `.team/` real): el proyecto `project:orbit-team` muestra las tareas de PLAN.md con estado y agente.
3. Editar el estado de una tarea en la copia → el ítem cambia en < 2 s y llega `item.moved` por WS.
4. Una línea `PREGUNTA` en la copia → aparece en `GET /api/questions`; `POST /api/questions/:id/answer` añade la respuesta solo a la copia.
5. Seguridad L4.8: rutas con `..`, enlaces y archivos fuera de la carpeta → rechazados. L4.4: rutas nuevas con token.
6. Sin datos falsos en la app (H3/H4).

## Entrega
`.team/handoffs/T8-qa-demo.md` con veredicto `APROBADO` / `RECHAZADO` y evidencia.
