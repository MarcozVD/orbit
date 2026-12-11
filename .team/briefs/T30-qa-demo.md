# T30 — QA de PR #34 (mutates obligatorio) → qa-demo (subagente Claude Haiku) (intento 1)

**Commit:** `fix/t30-tool-mutates` @ `fe0a37b` · **Timebox:** 30 min · **Copia:** `git worktree add C:/Users/mvale/Documents/orbit-wt/qa-t30 fe0a37b` (bórrala al terminar: `git worktree remove --force` + `git worktree prune`, P4).
**Handoff:** `.team/handoffs/T30-builder-conexiones.md`.

## Verificar
1. `bash scripts/check.sh` exit 0 en la copia.
2. Todas las herramientas del asistente tienen `mutates`; las que crean, mueven, borran, programan o persisten están en `true`. Ninguna que escribe quedó en `false`.
3. Sin clic en "Ejecutar", un flujo con pasos que escriben no crea nada; con clic sí. El chat normal del asistente (sin flujo) sigue creando el ítem, el plazo, el bloque y el recordatorio como antes del cambio (pruebas o recorrido en navegador con la clave real de `.env`).
## Entrega
`.team/handoffs/T30-qa-demo.md` APROBADO / RECHAZADO y una línea en `.team/canal.md`.
