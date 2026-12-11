# T31 — QA de PR #35 (horas de silencio configurables) → qa-demo (subagente Claude Haiku) (intento 1)

**Commit:** `feat/t31-quiet-hours` @ `668887d` · **Timebox:** 45 min · **Copia:** `git worktree add C:/Users/mvale/Documents/orbit-wt/qa-t31 668887d`; al terminar `git worktree remove --force` + `git worktree prune` y borra su carpeta (P4).
**Handoff:** `.team/handoffs/T31-builder-conexiones.md` · Contrato: `.team/CONTRATOS.md` (ruta `/api/settings/quiet-hours`).

## Verificar
1. `bash scripts/check.sh` exit 0 en la copia (usa `CARGO_TARGET_DIR` propio dentro de la copia).
2. Migración 0014: arranca sobre una base existente sin perder datos; valor por defecto 22:00–07:00 activado.
3. API: GET/PUT válidos e inválidos (horas fuera de rango, inicio = fin) → errores claros, sin guardar basura.
4. Motor Rust y `quiet.ts`: rango cruzado (22–07), mismo día (13–15) y desactivado; ya no queda ninguna hora fija en el código (`grep` de 22, 7, `(7..22)`).
5. UI: Configuración > Avisos guarda y persiste tras recargar (navegador con la API real, puerto propio, no 1420/8765). Claro y oscuro.
## Entrega
`.team/handoffs/T31-qa-demo.md` APROBADO / RECHAZADO, capturas `.team/capturas/T31-qa-*.png`, una línea en `.team/canal.md`.
