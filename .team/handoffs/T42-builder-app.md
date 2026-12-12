# T42 — builder-app (refactor completo de la app) — HECHO

**Tiempo usado:** ~1 jornada, dentro del límite acordado (hoy 23:59, Q14) · **Rama / commit:** `feat/t42-refactor-app` @ `3fa543d` (PR #49) (desde main `0ff5dec`) · Worktree `C:/Users/mvale/Documents/orbit-wt/t4b-app`

Plan acordado con la persona (grilling, 19 decisiones): `.team/briefs/T42-plan-acordado.md`.

## Qué se hizo

Tres bloques, como en Q14: sistema, luego shell, luego vistas.

**Sistema (Q1, Q2, Q15)**
- Paleta Mono (#F2F2F2 · #8A8A8A · #262626 · #060606) en `packages/ui/src/styles.css`. El color solo marca significado (vencido, pronto, hecho) y los puntos de espacio tienen tonos apagados en cada tema. Relieve neumórfico sutil con `relief`, `relief-hover`, `relief-inset`, `relief-pressed` y `panel`. Fondo plano que se funde con los componentes. Oscuro por defecto.
- Card, Button, Input, Textarea y Skeleton (brillo `orbit-shimmer`) pasan al relieve. Toasts sobre la superficie Mono: antes Sonner leía `--popover`, que no existe, y salían transparentes.
- Se añade shadcn Chart con `recharts` 3.8.0, aprobado por la persona. `PRODUCT.md` y `DESIGN.md` de impeccable quedan en `apps/desktop/`.

**Shell (Q3–Q7, Q16–Q18)**
- La barra superior vieja ya no existe: no hay buscador, atrás/adelante, inicio ni Ctrl K. La franja única tiene el trigger del sidebar, el nombre de la vista, el botón Asistente, la campana y los controles de ventana. El hueco vacío sirve para arrastrar en Tauri.
- Sidebar shadcn `collapsible="icon"` que se pliega a iconos y no se oculta. Lleva:
  - selector de perfil y «Buscar»;
  - las vistas del menú y «Añadir vista», que permite quitar y ordenar;
  - Espacios con cuadros de color y sus proyectos desplegables;
  - la tarjeta «Próximo vencimiento»;
  - abajo Configuración, Sobre mí, Cuenta y el tema.
- El asistente vive en un panel acoplado a la derecha de 380 px, cerrado al inicio (Ctrl+J). Lleva el orbe gris pequeño, el historial, sugerencias, Dictar y Hablar. Se quitaron el orbe flotante y la caja fea de la esquina.
- La campana abre un desplegable con el mismo estilo: aprobaciones (respuestas a avisos y ofertas de flujo), filas compactas con «Planificar» y «Ver todo en la bandeja».

**Vistas**
- Inicio (Q11): 4 KPI clicables y una gráfica «Hechos y vencimientos» semanal. Debajo, Recientes y las tarjetas de proyecto con su progreso. Con el panel del asistente abierto, los KPI pasan a 2×2 según el ancho del contenedor.
- Hoy: las tarjetas y los «Vence pronto» llevan relieve. Nuevo bloque **«Sin fecha»** con «Ponerle fecha: Hoy / Mañana / Lunes» (Q8). Hoy ya no trae el módulo Chat: un tablero viejo que lo tenga muestra un aviso que abre el panel.
- Kanban: carriles hundidos y puntos de estado. Antes eran barras de color, prohibidas por el craft floor. Más aire arriba en pestañas y páginas.
- Agentes (Q12): columnas de igual altura que no se estiran. Cada una muestra 5 elementos con «Ver todas (n)» y scroll interno. Preguntas y ejecuciones van en rejilla.
- Flujos (Q9): «Describe tu flujo» manda el texto al asistente para que proponga un borrador. Hay 3 ejemplos con sus pasos y un editor paso a paso («Cuando…» → «Entonces»).
- Cuenta → Planes (Q10): Pricing Section de 21st.dev (6247) con Gratis / Pro / Equipos de D49; Equipos tiene un contador de 2 a 100 personas. Sobre mí (Q13): Contact Card de 21st.dev (5689).
- **El asistente trabaja a la vista (Q8/Q19):**
  - `shell/useStage.tsx` escucha `item.created` y `block.scheduled` de lo que hizo el asistente (actor o `source: assistant`).
  - Cada cosa se muestra en su vista: cambia de vista, baja hasta el elemento y lo marca. La primera va completa y el resto en cascada rápida.
  - Lo que no tiene fecha se queda en Hoy, en «Sin fecha», en vez de saltar al calendario.
  - Mientras se reproduce, una línea al pie de la vista dice qué pasa y tiene «Saltar».
  - La lógica pura está en `lib/stage.ts`, con pruebas.
- El saludo de Inicio era agramatical con el vocabulario del oficio («Hay un actuación vencido»). Ahora es neutro: «Quedó vencido «…»» o «Hay N cosas vencidas».

## Añadido 2 (D70, persona «ok a todo» a Q20 y Q21)

- **Q21 Inicio alrededor de la caja del asistente.** La caja grande va arriba con el saludo y el contexto. Debajo están las plantillas del oficio (`views/templates.ts`: abogado, estudiante, contador, médica y comunes), que llenan la caja sin enviar. Las respuestas y los pasos salen debajo de la caja. Indicadores, gráfica, Recientes y proyectos siguen abajo.
- **Q20 Chat de Hoy en línea.** El bloque Chat de Hoy vuelve a los módulos por defecto y ahora es el asistente ahí mismo, con caja, Dictar, Hablar y plantillas. No abre el panel.
- **Una sola conversación** (`shell/conversation.ts`), compartida por el panel, Inicio y Hoy. La transcripción de voz va a la superficie que empezó la grabación; si esa superficie ya no está, va al panel. Mientras Inicio u Hoy están en pantalla, el panel no se abre solo.
- **Calendario.** Agenda y Mes comparten marco (`views/CalendarFrame.tsx`): panel, cabecera con mes, «Hoy» y flechas, y el mismo día elegido. Agenda pone el mes centrado a la izquierda y el día a la derecha. Mes (`views/CalendarMonth.tsx`) es una rejilla del mismo estilo con puntos por tipo; clic en un día lo abre en Agenda y clic en una entrada abre su ficha. El módulo «Calendario» de los tableros sigue en FullCalendar.
- **Sobre mí** sin las cruces de las esquinas.
- **Configuración** en dos columnas: a la izquierda Tema, Avisos, Integraciones y Tableros; a la derecha Asistente. Todo en paneles y cabe en la primera pantalla a 1440×900.
- Pruebas nuevas: `views/templates.test.mjs` y `shell/conversation.test.mjs`. `apps/desktop` da **224 pass / 0 fail**, `check.sh` en verde y lint limpio.
- Capturas nuevas o actualizadas: `T42-inicio-claro/oscuro`, `T42-hoy-claro`, `T42-calendario-claro`, `T42-calendario-mes-claro/oscuro`, `T42-configuracion-claro` y `T42-sobre-mi-claro`.
- Lo funcional (voz que no responde, guardar…) es de Codex en T49. Aquí no se tocó lógica de `crates/` ni de `lib/`.
- Las pruebas `board.test.mjs` y `trade.test.mjs` vuelven a esperar `chat` en Hoy. `trade.test.mjs` queda idéntico a main.

## Evidencia
- `pnpm typecheck` → limpio (desktop, ui, shared).
- `pnpm lint` → limpio.
- `apps/desktop: pnpm test` → **221 pass / 0 fail**. Pruebas nuevas: `lib/menu.test.mjs`, `views/dashboard.test.mjs`, `assistant/workflows/examples.test.mjs` y `lib/stage.test.mjs`.
- `bash scripts/check.sh` → **✓ check passed**.
- Detector de impeccable (`detect.mjs --json apps/desktop/src packages/ui/src`) → 2 avisos, los dos «overused-font» por Geist. Geist ya venía de main (T27) y no se cambia aquí.
- **Ventana Tauri real**: `target/debug/orbit-desktop.exe` con `ORBIT_DB_PATH` apuntando a una copia de la base ficticia del worktree en scratchpad y `ORBIT_API_PORT=8766`. No se tocó la base de datos real. Captura `T42-escritorio-inicio-oscuro.png`: franja con los controles de ventana, sidebar, KPI y gráfica.
- **Reproducción del asistente** (navegador, API real del worktree):
  - Se crearon 2 ítems con `source: assistant`, uno sin fecha y otro con fecha.
  - Desde Calendario, la vista cambió sola a Hoy y bajó hasta los ítems. El aviso del pie decía «Quedó sin fecha: …» y el ítem salió en «Sin fecha» con Hoy/Mañana/Lunes.
  - Después se borraron los 6 ítems de prueba (DELETE 204).
- Capturas en `.team/capturas/T42-*.png` (13). En claro: inicio, hoy, calendario, flujos, sobre mí y panel del asistente. En oscuro: inicio, kanban, agentes, cuenta/planes, avisos, barra plegada y la ventana Tauri.

## Criterio de aceptación (plan acordado)
- [x] Q1/Q2/Q15 paleta Mono, relieve sutil, oscuro por defecto: capturas claro y oscuro, `design.test.mjs` con anclas Mono y contraste AA en verde.
- [x] Q3/Q4/Q5 franja única + sidebar plegable a iconos con Buscar, vistas, «Añadir vista», Espacios y pie: `T42-barra-plegada-oscuro.png`.
- [x] Q6/Q16/Q17 panel del asistente con orbe gris, botón Asistente y voz dentro: `T42-asistente-panel-claro.png`.
- [x] Q7 campana con el mismo estilo, filas compactas y «Ver todo»: `T42-avisos-oscuro.png`.
- [x] Q8/Q19 acciones del asistente visibles, «sin fecha» en Hoy, saltar, cascada: recorrido descrito arriba y `lib/stage.test.mjs`.
- [x] Q9 flujos con 3 ejemplos + descripción + editor por pasos: `T42-flujos-claro.png`.
- [x] Q10 Planes con Pricing Section; Q13 Sobre mí con Contact Card: capturas.
- [x] Q11 Inicio con KPI, gráfica, Recientes y proyectos: `T42-inicio-*.png` y la ventana Tauri.
- [x] Q12 Agentes con columnas parejas y «Ver todas»: `T42-agentes-oscuro.png`.
- [x] Q18 tarjeta «Próximo vencimiento» en el pie del sidebar.
- [ ] Reproducción del asistente con un **modelo real** (frase del paso 3): NO EJECUTADO. El worktree no tiene clave de proveedor y la clave la pone el usuario. Se verificó con ítems creados por API con `source: assistant`, que es lo mismo que escriben las herramientas del asistente.

## Ruta de demo
- **Paso 2** (onboarding → tablero del abogado): verificado en el navegador. Clic «Abogado» arma Procesos/Poderdantes/Audiencias + Inicio. 🟢
- **Paso 3**: con el modelo real queda NO EJECUTADO (sin clave). La parte visual de la cadena (lo que crea el asistente aparece en su vista) está verificada con la API.
- **Paso 4**: `POST /api/notices/tick` solo devolvió `daily_digest`, porque el `deadline_soon` del seed ya se había emitido en esta base. Las tarjetas Sí/No/Otra hora (`AnswerCards`) mantienen la misma lógica y ahora se ven en la campana y en la Bandeja. De punta a punta: NO EJECUTADO.
- **Paso 5** (cambio a Estudiante + oscuro): verificado en la ventana Tauri (Estudiante, oscuro, Materias/Entregas/Personal). El plan por el asistente necesita el modelo real y queda NO EJECUTADO.
- **Paso 6** (Agentes): la vista carga con columnas y preguntas (captura). Responder no cambió.
- La grabación va en claro (D20). El claro tiene sus propias capturas.

## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/lib/menu.ts` (`HUECO:`) | El menú por oficio por defecto está en el frontend | `profiles.json` aún no trae menú (T44) | Mover `DEFAULT_MENU` al paquete de perfil |
| `apps/desktop/src/views/PageViews.tsx` (`HUECO:`) | El plan actual siempre es «Gratis» | La API no tiene facturación | Endpoint de plan/cuenta |
| `PricingSection` | Sin interruptor mensual/anual | D49 no define precios anuales | Añadirlo cuando haya precios anuales |
| `packages/ui/CREDITS.md` (`HUECO: confirm`) | La licencia de Contact Card (5689) y de Pricing Section (6247) no figura en lo descargado; tampoco el autor de 6247 | La descarga de 21st.dev no lo trae | Confirmar en la página de 21st.dev |
| `apps/desktop/test/design.test.mjs` | Las anclas pasan de Sky a Mono y el chequeo de hex sueltos ignora los selectores de atributo `[stroke='#ccc']` de shadcn Chart | Cambio de paleta acordado (Q1). Los hex están dentro de selectores de recharts, no son colores de Orbit | — (las pruebas AA no cambiaron) |
| `test/board.test.mjs`, `test/trade.test.mjs`, `test/scroll.test.mjs`, `test/home.test.mjs` | Las expectativas cambian a «Hoy sin módulo chat», `pt-5` y el saludo neutro | Decisiones Q6 y Q8 y la corrección del texto. No se bajó ningún listón | — |
| `ChatModule` | Un tablero guardado con «chat» muestra un aviso que abre el panel | El asistente ahora vive en el panel (Q6) | — |

## Preguntas abiertas
- Fuente: impeccable marca Geist como «overused». ¿Se mantiene (D de T27) o se cambia en la landing?
- La landing queda para después, como pidió la persona.

## Limpieza
- Servidores detenidos: `orbit demo --ui` del worktree y la ventana Tauri de prueba.
- Temporales en scratchpad: la base copiada y los scripts. `packages/ui/shot.mjs` está excluido con `.git/info/exclude` y no se commitea.
- Los ítems de prueba se borraron de la base del worktree.
- `git status` limpio.
