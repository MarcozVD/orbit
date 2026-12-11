# Handoff T4a — builder-app: design system + Hoy (abogado)

**Rama:** feat/t4-ui · **Último commit:** a95beb7 · **PR:** ver abajo (base main, sin merge)

## Hecho
- `packages/ui` (`@orbit/ui`): tokens Sky claro/oscuro (clase `dark`), Geist + Geist Mono, componentes shadcn (button, input, card, badge, dialog/sheet, dropdown-menu, tooltip, toast, separator, avatar, switch), `AppShell` + `Sidebar` plegable (Hoy/Bandeja/Asistente, TRABAJO, CONEXIONES, AGENTES, notificaciones, modo, perfil).
- Hoy abogado: `TodayHeader` (degradado Sky), `DayPlan` (aceptar/mover/descartar), `DeadlineCard` + `DeadlineExplanation` (norma, días contados, días excluidos con razón, fecha de vencimiento; L8.2), `AgendaList`, `AssistantBar` (ThinkingOrb + border-beam al escuchar), estados vacío/carga/error, entrada con GSAP (respeta reduced-motion).
- Playground: `pnpm --dir packages/ui install --ignore-workspace && pnpm --dir packages/ui dev` → http://127.0.0.1:5183 (query: `?theme=dark&state=loading|empty|error&collapsed=1`).

## Evidencia
- `npx tsc --noEmit` en packages/ui: OK (0 errores).
- Capturas (1920×1080 sin desborde, scrollWidth == clientWidth; 1280 también): `.team/capturas/T4-hoy-claro.png`, `T4-hoy-oscuro.png`, `T4-hoy-calculo.png`, `T4-hoy-claro-1280.png`, `T4-hoy-carga.png`, `T4-hoy-error.png`, `T4-hoy-vacio.png` (las tres últimas se generaron antes de los últimos retoques de layout; claro/oscuro/cálculo/1280 son las finales).
- Sin errores de consola en el playground.

## Atajos tomados
- Datos de ejemplo en `playground/fixtures.ts`, etiquetados "ejemplo" en la UI (H3). Los cálculos (CGP 318 y 90, festivo 8 dic) son ilustrativos; **no** validados por el motor ni por un abogado.
- Tipos locales en `src/types.ts` con `HUECO: replace with generated types from crates/core (T1)`.
- `liquid-gooey`: instalado (D18) pero **no usado**: envolver el botón de perfil desbordaba el sidebar; se dejó para el selector de vista (T posterior). Sin HUECO en código porque no hay código.
- "Mover" del plan solo lo deja como sugerido (sin selector de hora). Micrófono solo alterna el estado visual; sin Whisper (llega con conexiones).
- Skills `impeccable`/`genjutsu`/`design-taste-frontend`: NO EJECUTADAS formalmente; revisión visual manual de las capturas.
- `scripts/check.sh` NO EJECUTADO: no existe aún en esta rama (llega con T1).

## Notas
- GSAP usa su licencia "Standard No Charge" (no MIT): anotado en `THIRD_PARTY.md`.
- El `.gitignore` raíz no ignora `node_modules`; añadí `packages/ui/.gitignore` (no toqué el raíz). Integrador: ignorar en raíz al montar el monorepo.
- Playwright añadido como devDependency del paquete solo para capturas.

## Actualización (cambio pedido por el usuario)
- Contenido principal dentro de tarjeta grande (radio 20 px, superficie blanca / #1C1C1F) sobre el marco, mismo margen que el sidebar. Barra del playground fuera de la tarjeta (prop `topBar` de `AppShell`). Dentro de la tarjeta las tarjetas internas usan `surface-2`.
- Capturas claro/oscuro 1920×1080 regeneradas (también T4-hoy-calculo y T4-hoy-claro-1280). Carga/error/vacío siguen siendo del diseño anterior.
- `tsc --noEmit` OK. Último commit: d98fcdd.
