# QA de T3 (PR #1) y T4a (PR #2) → qa-demo (intento 1)

**Timebox:** 45 min
**Objetivo:** veredicto `APROBADO` / `RECHAZADO` de cada PR con evidencia, para que el integrador haga merge.

## ENTRADAS
- PR #1 `feat/t3-rules` (motor de vencimientos) · brief `.team/briefs/T3-builder-nucleo.md` · handoff `.team/handoffs/T3-builder-nucleo.md`
- PR #2 `feat/t4-ui` (`packages/ui` + Hoy) · brief `.team/briefs/T4-builder-app.md` · handoff `.team/handoffs/T4-builder-app.md` · capturas `.team/capturas/T4-*.png`
- `LINEAMIENTOS.md` (L2.4, L3.4, L4, L5, L8, L9, H3) · `.team/DEMO.md` (nuevo guion, paso 3)
- CI de GitHub todavía no existe (llega con T1): verificación local.

## Hacer
1. Para cada PR, copia limpia: `git fetch origin && git worktree add --detach C:/Users/mvale/Documents/orbit-wt/qa-<pr> origin/<rama>` (bórrala al terminar con `git worktree remove`).
2. **PR #1:** `cargo test` y `cargo clippy -- -D warnings` del crate; revisa que festivos/vacancia/términos sean datos con `source` (L2.4, L9.2); sin `unwrap()` fuera de tests (L3.4); prueba bordes: fecha en sábado, cantidad 0, año sin tabla (2028) → error claro, no pánico; confirma a mano 2 casos contra el calendario 2026 (8 dic festivo; vacancia 20 dic–10 ene).
3. **PR #2:** `pnpm --dir packages/ui install --ignore-workspace`, `npx tsc --noEmit`, arranca el playground en un puerto propio y comprueba claro/oscuro, estados vacío/carga/error, panel "Ver cálculo" (L8.2), teclado y foco visibles (L8.3), sin desbordes a 1280 y 1920 (L8.4); datos de ejemplo etiquetados (H3); licencias en `THIRD_PARTY.md` (L9.1); que no toque nada fuera de `packages/ui/` (salvo lo justificado).
4. Escribe tu veredicto como comentario en cada PR (`gh pr comment <n> --body-file …`) y en `.team/handoffs/T3-qa-demo.md` y `.team/handoffs/T4a-qa-demo.md` (PROTOCOLO §6, severidades §2).
5. `FALLO` concretos al builder en `.team/canal.md` (1 vuelta).

## NO hacer
- No commits, ni merges, ni editar código de los builders.

## Criterio de aceptación
- [ ] Veredicto por PR con comandos y salidas
- [ ] Hallazgos con severidad y regla citada
