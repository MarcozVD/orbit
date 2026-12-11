# T4a — Sistema de diseño + pantalla Hoy (abogado) → builder-app (intento 1)

**Timebox:** 150 min
**Rama:** feat/t4-ui · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t4-ui` (ya creado; trabaja SOLO ahí; `.team/` en el repo principal)
**Objetivo:** paquete `packages/ui` (tema claro/oscuro, componentes base, shell con sidebar) y la pantalla **Hoy del perfil abogado** con datos de ejemplo, visible en un playground de Vite, con capturas en modo claro y oscuro para que el usuario apruebe la dirección visual.
**Paso de demo que habilita:** 2–5 (todas las pantallas del video usan este sistema)

## Dirección visual (decidida por el usuario, D17 en `.team/DECISIONES.md`; no se cambia)
- **Base:** shadcn/ui (Radix + Tailwind), código copiado al paquete y reestilizado. Iconos `lucide-react`.
- **Paleta "Sky":** `#2A5CE6` (acento), `#5B83EB`, `#8EAAF0`, `#FFFFFF`, grafito `#1C1C1F`–`#2A2A2E`.
  - Claro: marco de app `#F4F5F8`, superficie blanca, acento `#2A5CE6`.
  - Oscuro: fondo `#141416`, superficie `#1C1C1F`, acento `#5B83EB`.
  - Tokens como variables CSS (estilo shadcn), cambio de modo con clase `dark`. El degradado Sky (azul → blanco) solo en puntos de marca: cabecera de Hoy, onboarding, landing.
- **Tipografía:** Geist (texto y títulos) + Geist Mono (etiquetas en MAYÚSCULAS con tracking, fechas, cifras del cálculo). Paquete `geist`.
- **Forma:** ventana/marco 20 px de radio, tarjetas 16 px, botones e inputs 12 px, chips redondos; base de espaciado 4 px y aire generoso; sombras casi nulas, separar por color de superficie.
- **Shell estilo Midjourney** (referencia: sidebar blanco redondeado dentro de un marco, grupos con título pequeño gris, abajo ayuda/novedades/modo/perfil): sidebar plegable a iconos con
  - arriba: Hoy, Bandeja, Asistente
  - grupo «TRABAJO»: vistas con el vocabulario del perfil (abogado: Procesos, Clientes, Audiencias; además Kanban, Lista, Calendario, Proyectos)
  - grupo «CONEXIONES»: Calendario Google, Telegram
  - grupo «AGENTES» (separado; nada técnico en la ruta principal, H10)
  - abajo: Notificaciones (contador), Modo claro/oscuro, perfil activo (avatar + oficio; clic = cambiar perfil)
- **Efectos (libraries.dev, MIT):** `thinking-orbs` para estados del asistente (listening / solving / composing); `border-beam` (`colorVariant` ocean o mono) en el cuadro del asistente cuando escucha y en la tarjeta de un vencimiento recién creado; `liquid-gooey` solo en el selector de vista/perfil. Nada de `metal-fx`.
- **Movimiento:** GSAP (`gsap`, `@gsap/react`, `useGSAP`) para coreografías (entrada de Hoy); transiciones CSS para hover/menús; respetar `prefers-reduced-motion`.
- **Skills a usar:** `impeccable` (diseño y auditoría final), `genjutsu` (identidad y movimiento), `gsap-react`, `design-taste-frontend`. Ancho de grabación 1920 y 1280 (L8.4), sin desbordes.

## Pantalla Hoy (perfil abogado) — contenido (docs/IDEA.md §8, L8.1, L8.2)
- Cabecera con degradado Sky: saludo, fecha, resumen ("2 vencimientos esta semana · 1 audiencia hoy").
- Columna "Plan del día": bloques sugeridos en huecos libres ("09:00–11:00 Preparar recurso · Proceso Pérez — vence jue") con aceptar / mover / descartar.
- "Vence pronto": tarjetas de vencimiento con norma y botón "Ver cálculo" que abre un panel con **norma, días contados, días excluidos y por qué** (L8.2) en Geist Mono.
- "Agenda": eventos del calendario (audiencia).
- Cuadro del asistente (texto + botón de micrófono) con el Orb en reposo.
- Estados vacío, carga y error (L8.1).
- Datos de ejemplo claramente ficticios (procesos "Pérez vs. Gómez", etc.) en un archivo de fixtures del playground, marcados como ejemplo; **sin llamadas a ningún backend** (llega con T2).

## ENTRADAS
- `agentes/builder-app.md` · `docs/IDEA.md` §8, §10 · `docs/PERFILES.md` §1.1 (módulos) · `LINEAMIENTOS.md` (L1–L3, L8, L9, H10) · `.team/DECISIONES.md` D17, D18
- En paralelo el integrador (T1, rama feat/t1-base) crea el monorepo: `pnpm-workspace.yaml`, `apps/desktop` (Tauri + React + Vite + Tailwind). **No toques nada fuera de `packages/ui/`.** Tu paquete debe funcionar solo: `packages/ui/package.json` (nombre `@orbit/ui`), su Tailwind, y un playground Vite en `packages/ui/playground` (`pnpm --dir packages/ui install --ignore-workspace` + `pnpm --dir packages/ui dev`). Tras el merge de T1, `apps/desktop` importará `@orbit/ui` (y la landing también: por eso es un paquete).

## Hacer
1. `packages/ui`: tokens/tema, componentes shadcn necesarios (button, input, card, badge, dialog/sheet, dropdown, tooltip, toast, separator, avatar, switch), `AppShell` + `Sidebar`, componentes de Hoy (`TodayHeader`, `DayPlan`, `DeadlineCard`, `DeadlineExplanation`, `AgendaList`, `AssistantBar`).
2. Tipos de props locales en `packages/ui/src/types.ts` marcados `// HUECO: replace with generated types from crates/core (T1)` (L2.3).
3. Playground con la pantalla Hoy y un interruptor claro/oscuro.
4. Capturas 1920×1080 de Hoy en claro y oscuro (Playwright o `playwright-cli`) guardadas en `C:/Users/mvale/Documents/orbit/.team/capturas/T4-hoy-claro.png` y `T4-hoy-oscuro.png`.
5. Licencias: fuentes e iconos con origen y licencia en `packages/ui/THIRD_PARTY.md` (L9.1).
6. Commits pequeños (inglés, Conventional Commits, `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`), `git push -u origin feat/t4-ui`, `gh pr create --base main` con enlace al handoff. **No hagas merge.**
7. Handoff `C:/Users/mvale/Documents/orbit/.team/handoffs/T4-builder-app.md`.

## NO hacer
- Nada fuera de `packages/ui/`. Ni Tauri, ni backend, ni otras vistas (Kanban, Lista, Calendario llegan después). Ninguna dependencia fuera de la lista preaprobada + D18.

## Criterio de aceptación
- [ ] `pnpm --dir packages/ui dev` muestra Hoy; claro/oscuro cambia sin recargar
- [ ] `tsc --noEmit` del paquete sin errores
- [ ] Capturas claro y oscuro en `.team/capturas/` a 1920×1080, sin desbordes; revisadas con la skill `impeccable`
- [ ] Panel de cálculo con norma, días contados y excluidos
- [ ] Estados vacío/carga/error presentes

## Atajos permitidos
- Datos de ejemplo en fixtures (etiquetados como ejemplo). Tipos locales con HUECO.
