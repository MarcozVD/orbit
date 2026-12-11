# T40 — builder-app — PARCIAL

**Rama:** `feat/t40-shadcn-motion` (desde `origin/main` a7c5a3a) · **Último commit:** ver `git log` de la rama (push hecho) · `scripts/check.sh` **verde** (EXIT=0, desktop 157/157).

## Hecho
- **shadcn con su CLI** (`pnpm dlx shadcn@latest add`, estilo `base-nova`, Base UI) en `packages/ui/src/ui/`; `components.json` en `packages/ui`. Alias `@/` en tsconfig y vite de desktop y deska.
- **Tokens en un solo sitio** (`packages/ui/src/styles.css`): nuestro azul pasa a `--brand` (en shadcn `accent` es la superficie de hover); variables shadcn mapeadas a Sky/Geist; sombras a `none`; esquinas 8/6 px. Test de diseño actualizado al renombre (misma cobertura).
- **Sustituidos** los componentes hechos a mano (`packages/ui/src/components/{button,input,select,card,badge,calendar,separator,avatar,tooltip,dialog,dropdown-menu,toast}.tsx` borrados).
- **Movimiento común** `apps/desktop/src/motion/` (gsap; duraciones/easings/helpers; reduced-motion): salida+entrada de vista (`ViewTransition`, 160+240 ms), aparición escalonada de `[data-reveal]` con IntersectionObserver, `arrive` (asistente resalta elemento), `fadeTheme` (claro/oscuro), popIn, sidebar. Popups shadcn con `tw-animate-css`.
- **Plano:** módulos de vista como secciones con línea fina; pestañas de subvista con shadcn Tabs; Settings/Sobre mí/Cuenta como secciones con línea; paleta con shadcn Command; estados vacío/error/carga con Empty/Skeleton; stat cards y paneles con Card.

## Componente → origen
| Componente | Origen |
|---|---|
| alert, avatar, badge, button, calendar, card, checkbox, command, context-menu, dialog, dropdown-menu, empty, field, input, input-group, item, kbd, label, native-select, popover, progress, scroll-area, select, separator, sheet, sidebar, skeleton, sonner, spinner, switch, table, tabs, textarea, toggle, toggle-group, tooltip | shadcn CLI |
| Thinking Orbs, Beam, Gooey, GetStartedButton, AnimatedAIChat | 21st.dev / ya existentes (se quedan) |
| AppShell, SidebarNav, DayPlan, DeadlineCard, ViewTransition | composición propia (no hay equivalente 1:1) |

Skills: impeccable (criterio plano/jerarquía), gsap + genjutsu (helpers y tiempos); sin comandos de CLI de las skills.

## Atajos tomados / NO hecho
- **HUECO: sin capturas de escritorio T40.** El puerto 1420/8765 lo tiene la versión combinada del integrador y no pude leer el token local para previsualizar con datos (acción denegada). No verifiqué visualmente las pantallas nuevas con datos reales: hacerlo en QA de escritorio.
- Menú contextual propio (`shell/Kiosk.tsx`), `SidebarNav` y popovers de avisos/toasts de notify **siguen propios**: shadcn ContextMenu/Sidebar no encajan con el clic derecho global ni con la barra actual sin rediseñarlos; entran en T42.
- Sin GIF. Cambio de tema usa transición de color (CSS) además de opacidad; plegado de barra anima ancho (única excepción a "solo transform/opacity").
- Muchas filas/tarjetas internas (Agentes, módulos de oficio, Kanban) conservan `rounded-card border` propios: pendientes del refactor T42.
- `T45` leído; se aplica en T42.
