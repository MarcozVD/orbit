# T27 — Pase de diseño recomendado (D17, D37, D54) → builder-app (intento 1)

**Cuándo:** después de T26 (#27). **Timebox:** 180 min · **Rama:** feat/t27-design (desde origin/main) · **Worktree:** `orbit-wt/t4b-app`
**Objetivo:** cerrar las recomendaciones de frontend pendientes, sin cambiar la estructura (la persona definirá luego un refactor).

## Hacer
1. **Paleta Sky** como tokens: claro marco #F4F5F8, superficie #FFFFFF, acento #2A5CE6; oscuro #141416 / #1C1C1F, acento #5B83EB; derivados #8EAAF0. Un solo lugar (`index.css`), sin hex sueltos. Contraste AA medido en textos principales.
2. **Geist + Geist Mono** (paquete `geist`, OFL) como tipografía de la app.
3. **Efectos libraries.dev** (solo licencia permisiva, con créditos): Thinking Orbs para estados del asistente (pensando/escuchando/actuando), Beam (asistente escuchando con voz; vencimiento nuevo), Gooey en el selector de perfil/vista. Si una no tiene licencia clara, recrea el efecto con CSS propio.
4. **Degradado Sky** solo en onboarding y cabecera de Hoy.
5. `prefers-reduced-motion` respeta todo; sin caída de rendimiento (nada de animar layout).
6. Créditos en `apps/desktop/CREDITS.md`.

## Criterio de aceptación
- [ ] Capturas claro/oscuro de Hoy, Calendario, onboarding y chat en **ventana de escritorio**: `.team/capturas/T27-*.png`.
- [ ] Sin temblor (regla `.orbit-scroll` intacta). `bash scripts/check.sh` verde.

## Entrega
PR + `.team/handoffs/T27-builder-app.md`. QA por qa-demo en escritorio.
