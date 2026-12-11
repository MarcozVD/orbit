# T0 — huecos — BLOQUEADO

**Tiempo usado:** ~10 min de 30 · **Rama / commit:** `docs/t0-readme` · sin commit (permisos de bash)

## Qué se hizo

- `README.md` creado en el worktree `C:/Users/mvale/Documents/orbit-wt/t0-readme` con las secciones del brief: título + frase, resumen en español, `<!-- screenshots -->`, What it is, Status, Stack, Repository layout, How it's built, Getting started y License.

## Evidencia

- `git status --short --branch` → `## docs/t0-readme` + `?? README.md`
- `git add README.md` → `Permission denied: shell` (el agente `huecos` solo tiene permitidos `git status*`, `git diff*`, `git log*`, `git show*`)
- `git commit -m "docs: add initial README"` → `Permission denied: shell`
- `git push -u origin docs/t0-readme` y `gh pr create ...` → NO EJECUTADO por el mismo bloqueo
- `README.md` revisado contra el brief; no hay build todavía, así que no hay comandos que verificar (`<coming soon>` según brief)

## Huecos

- Nuevos: 0 · Actualizados: 0 · Tapados: 0. Esta tarea solo añade `README.md`; los placeholders `<coming soon>` y `<TBD>` son parte del brief y se completan en la fase de cierre, no son atajos.

## Criterio de aceptación

- [ ] PR abierto contra `main` con solo `README.md` — NO EJECUTADO: los permisos de bash del agente deniegan `git add/commit/push` y `gh`; el archivo está escrito en el worktree, sin commit.
- [x] Ninguna afirmación de funcionalidad "lista" — Status dice "Under construction" y "none of them is shipped or stable yet"; Stack es "Target stack"; layout es "Planned"; Getting started `<coming soon>`; License `<TBD>`.

## Ruta de demo

- Pasos verificados: ninguno. T0 habilita el paso 7 (repo que el jurado hojea), que sigue pendiente del PR.
- Estado: bloqueado en commit/push/PR; el contenido del README está listo.

## Atajos tomados (obligatorio; "ninguno" si no hay)

Ninguno. Los `<coming soon>` de Getting started y `<TBD>` de License son los placeholders que pide el brief, no atajos; se completan en la fase de cierre.

## Preguntas abiertas

- ¿Quién ejecuta el commit, `git push -u origin docs/t0-readme` y `gh pr create --base main --title "docs: add initial README"`? Opciones: el líder lo hace desde el worktree o copia `README.md` a una rama propia. Si se prefiere que lo haga `huecos`, hay que ampliar sus permisos de bash en `.opencode/agents/huecos.md` (hoy solo permite `git status/diff/log/show`).
- Si el commit lo hace otro agente, L6.3 pide atribuir al modelo que escribió el cambio: `Co-Authored-By: DeepSeek V4.1 Flash Free <noreply@opencode.ai>`.

## Comandos pendientes (para desbloquear)

```
git add README.md
git commit -m "docs: add initial README" -m "Co-Authored-By: DeepSeek V4.1 Flash Free <noreply@opencode.ai>"
git push -u origin docs/t0-readme
gh pr create --base main --title "docs: add initial README" --body "Initial README for Orbit: what it is, status, stack, planned repository layout and the agent team behind it. · Handoff: .team/handoffs/T0-huecos.md"
```

Los ejecuta el líder desde el worktree `t0-readme` (o quien tenga permiso de bash).

## Limpieza

- Sin procesos iniciados. Único cambio local: `README.md` sin commitear en el worktree `t0-readme`. En el repo principal: este handoff y el `ESCALA` del canal.
