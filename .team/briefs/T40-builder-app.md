# T40 — shadcn real, diseño plano y transiciones fluidas en toda la app → builder-app (intento 1)

**Rama:** `feat/t40-shadcn-motion` desde `origin/main` cuando #36–#38 estén dentro (el integrador los fusiona ahora, D61; mientras tanto avanza sobre `feat/t33-views`) · **Worktree:** `orbit-wt/t4b-app` · **Timebox:** 240 min · **Decisión:** D62
**Skills:** `impeccable` principal; `gsap` y `genjutsu` para todo el movimiento (D58). Referencia visual: `.team/referencias/R-app-objetivo.png`.

## 1. Componentes de shadcn, no hechos a mano
- Instala shadcn con su guía (https://ui.shadcn.com/docs/installation) y usa **su catálogo completo** (https://ui.shadcn.com/docs/components, variante Base UI) con la CLI (`pnpm dlx shadcn@latest add <componente>`). **No crees componentes propios** donde shadcn ya tenga uno: cajas/cards, botones, inputs, tabs, tablas, diálogos, menús, tooltips, badges, scroll area, sidebar, calendar, command, sheet, popover, select, switch, etc.
- Los componentes que ya funcionan (Thinking Orbs, Beam, Gooey, los de 21st.dev que ya entraron) **se quedan**; combínalos con los de shadcn. Lo que sea una caja, tarjeta, lista, formulario o panel: sale de shadcn.
- Tokens: mapea los tokens Sky/Geist al tema de shadcn (variables CSS) en un solo sitio. Esquinas pequeñas (8/6 px).
- Créditos y versiones en `apps/desktop/CREDITS.md`.

## 2. Plano, no fichas
Hoy los módulos parecen fichas/notas sueltas. Quiero superficies **planas**: sin sombras, sin tarjetas flotantes con borde marcado en cada cosa; secciones separadas por líneas finas y espacio, listas en filas, un solo plano por vista (R-app-objetivo). Revisa Inicio, Hoy/Tu día, módulos de oficio, Agentes, Flujos y Configuración con `impeccable` (crítica + pulido).

## 3. Todo con transiciones, nada a cortes
Con `gsap` y `genjutsu` (respeta `prefers-reduced-motion`; solo transform/opacity, sin animar layout):
- **Cambio de vista:** salida/entrada con fundido + desplazamiento corto, 200–320 ms; la barra y el armazón no parpadean.
- **Scroll:** desplazamiento suave y aparición escalonada de listas/tarjetas al entrar en pantalla (sin romper `.orbit-scroll`).
- Paneles, menús, diálogos, pestañas, plegado de la barra lateral, aparición de bloques nuevos, cambio de tema claro/oscuro, estados de carga (esqueletos): todos con transición.
- Cuando el asistente cambia de vista por voz o texto ("enséñame mi calendario"), la transición es continua: la vista saliente se desvanece, la nueva entra y el elemento pedido se resalta; **sin saltos**.
- Un archivo de movimiento común (duraciones, easings, helpers) para toda la app.

## Criterio de aceptación
- Video o secuencia de capturas en **ventana de escritorio** de los cambios de vista, scroll y asistente (`.team/capturas/T40-*.png`, y un GIF si puedes).
- Cero componente nuevo hecho a mano cuando exista en shadcn (lista en el handoff: componente → origen).
- `bash scripts/check.sh` verde; sin temblor; sin caída de FPS.
## Entrega
PR + `.team/handoffs/T40-builder-app.md`.
