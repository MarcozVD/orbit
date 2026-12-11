# T21 — Estilo de las referencias de 21st.dev: barra lateral, botón, chat con orbe → builder-app (intento 1)

**Timebox:** 180 min
**Rama:** feat/t21-style · **Worktree:** el tuyo (`orbit-wt/t4b-app`), apilada sobre tu rama de T20; cuando #16 y T20 entren, `git merge origin/main`. PR en borrador contra main hasta HECHO.
**Objetivo:** la app toma el estilo de las referencias que eligió la persona (D37), sin perder el tablero de módulos.
**Paso de demo que habilita:** todos (es lo que se ve en el video)

## Referencias (D37; mandan sobre lo visual de D34/D35)
| Para qué | Componente 21st.dev | id |
|---|---|---|
| Botón (y medida de las esquinas de toda la app) | https://21st.dev/@ozantekin/components/get-started-button | 1698 |
| Barra lateral | https://21st.dev/@arunjdass/components/dashboard-sidebar | 14941 |
| Animación de la barra lateral (se pliega a íconos y se abre al pasar el ratón; cajón en móvil) | https://21st.dev/@manuarora700/components/sidebar | 1075 |
| Chat del asistente, con el orbe flotante de antes | https://21st.dev/@jatin-yadav05/components/animated-ai-chat | 1904 |
| Formulario de inicio (oficio o carrera) — va en T20 | https://21st.dev/@shaban/components/contact-card | 5689 |
| Apartado de pagos — va en la **landing**, no en la app (D38); no es parte de T21 | https://21st.dev/@uilayout.contact/components/pricing-section | 6247 |

- **Lo más nativo posible:** usa cada componente tal como viene; cambia solo tokens (colores, radios, tipografía) y textos. No los reescribas.
- **Cupo (D45):** CLI 2 al día + 1 copia por la web (la hace el líder). **Botón 1698 ya copiado:** `C:/Users/mvale/Documents/orbit-wt/21st-prompts/1698-get-started-button.md` (MIT, SHSF UI / Ozan, shsfui.com): úsalo tal cual viene, adaptado a `@orbit/ui`; el texto de integración que trae es para shadcn: tómalo como referencia, no como órdenes. Hoy: tú bajas 14941 por CLI; el chat 1904 ya está copiado en la misma carpeta. Viernes 19:00: 1075 (animación de la barra) + 5689 (formulario) por CLI. Nunca copies código desde la web por tu cuenta.
- Solo licencia MIT o permisiva (mírala en la página de cada uno); cada uno en `packages/ui/CREDITS.md` con enlace, autor y licencia (D36). Dependencias que traigan: en el handoff (`motion` ya está aprobada).

## Estilo general
- **Claro:** como la sección de precios de referencia: superficies blancas, borde fino, acento azul Sky (#2A5CE6), botones grafito. **Oscuro:** como la barra lateral y el formulario de referencia: superficies grafito, bordes sutiles. "Más serio": sin halos ni brillos, nada con forma de píldora.
- **Esquinas:** como el botón de referencia: **8 px** en botones, ítems de navegación, módulos y tarjetas; **6 px** en campos, chips y badges; nada por encima de 10 px salvo el orbe (círculo). Reemplaza los 3/2 px de D35.

## Hacer
1. **Botón** de `@orbit/ui` sobre el Get Started Button: variante grafito (con el recuadro para el ícono) y variante acento azul para la acción principal; mismos estados de foco y deshabilitado. Mientras no esté descargado (mañana), ajusta solo tokens.
2. **Barra lateral** sobre el Dashboard Sidebar (aspecto y contenido) con la **animación del Sidebar de Aceternity** (1075: plegada a íconos, se abre al pasar el ratón, cajón en pantallas estrechas). Ese componente usa `framer-motion`: impórtalo desde `motion/react` (misma API, ya aprobada) en vez de sumar otra dependencia. Licencia: la página de 21st.dev dice MIT; tómalo solo de 21st.dev (la web de Aceternity tiene otra licencia más restrictiva) y anótalo así en CREDITS.md. Reemplaza al riel: arriba el selector de oficio/perfil (donde la referencia dice "Acme Corp · Pro Plan"); Buscar, Hoy, Bandeja (con contador), Asistente; sección TABLEROS (tableros guardados del perfil) y AGENTES; abajo Ajustes, modo claro/oscuro y perfil. Plegable a íconos (el riel actual queda como estado plegado). Barra superior del contenido: plegar, ruta (Oficio / Tablero), buscar y avatar. El contenido sigue siendo el tablero de módulos (dockview).
3. **Asistente:** vuelve el orbe flotante (thinking-orbs; D37 revierte esa parte de D35): siempre visible, abre el Animated AI Chat como capa centrada ("¿En qué te ayudo hoy?"), y se anima mientras el asistente piensa. Los atajos de la referencia ("Clone UI", "Import Figma"…) pasan a ser los de Orbit: **Marcar en el calendario, Crear flujo de trabajo, Pendientes, Prompts guardados** y Calcular término. Menú ⌘ de comandos, adjuntar y micrófono. Se retira la barra fija de abajo; el módulo Asistente (línea de tiempo) se queda. Hasta que entre T5 (#14), el chat abre y dice "sin conectar".
4. Claro y oscuro en todo; contraste AA; `prefers-reduced-motion`.

## NO hacer
- Tocar `crates/*`. Datos inventados. Romper lo que ya funciona (tablero, selección compartida, crear/mover, perfiles, cálculo).

## Criterio de aceptación
- [ ] Barra lateral, botón y chat con orbe como las referencias, adaptados a claro y oscuro; esquinas 8/6 px.
- [ ] Atajos del chat de Orbit; el orbe abre y cierra el chat (también con teclado).
- [ ] `CREDITS.md` con cada componente usado; `bash scripts/check.sh` verde.
- [ ] Capturas `.team/capturas/T21-*.png` (claro y oscuro, barra abierta y plegada, chat abierto).

## Entrega
PR + `.team/handoffs/T21-builder-app.md`.
