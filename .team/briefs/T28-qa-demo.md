# T28 — QA de la landing (PR #33) → qa-demo (subagente Claude Haiku, D50/D54) (intento 1)

**Commit:** `feat/t28-landing` @ `191ad51` · **Timebox:** 45 min · **Copia:** `git worktree add C:/Users/mvale/Documents/orbit-wt/qa-t28 191ad51` (bórrala al terminar con `git worktree remove --force` + `git worktree prune`, P4).
**Handoff del builder:** `.team/handoffs/T28-builder-conexiones.md` · Planes: D49 en `.team/DECISIONES.md`.

## Verificar
1. `pnpm install` y build/serve de `apps/landing`; abrirla en el navegador (Playwright) a 375, 768 y 1440: sin desbordes, sin errores de consola, imágenes cargan.
2. Contenido fiel: planes D49 exactos (Gratis 0 USD; Pro 10 USD/mes; Equipos 7 USD por persona/mes, ej. 10 = 70); nada promete funciones que no existen (Google Calendar = "próximamente", D48); sin Telegram (D43).
3. Ningún CTA pide pago ni datos personales; los enlaces no van a 404.
4. Créditos y licencias de Geist (OFL) y cualquier componente de terceros presentes.
5. Contraste AA de textos y botones (medirlo).
6. `bash scripts/check.sh` exit 0 en la copia.

## Entrega
`.team/handoffs/T28-qa-demo.md` con APROBADO / RECHAZADO (BLOQUEANTE / MENOR / HUECO), capturas `.team/capturas/T28-qa-*.png`, y una línea en `.team/canal.md`.
