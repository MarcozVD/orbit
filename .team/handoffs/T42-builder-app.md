# T42 — builder-app (refactor completo de la app) — HECHO (+ T50 visual, pendiente del visto bueno de la persona)

**Tiempo usado:** ~1 jornada, dentro del límite acordado (hoy 23:59, Q14) · **Rama / commit:** `feat/t42-refactor-app` @ `b879c3d` (PR #49; T42 hasta `3fa543d`, T50 después) (desde main `0ff5dec`) · Worktree `C:/Users/mvale/Documents/orbit-wt/t4b-app`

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

## Añadido 3 · T50 (D72/D73, Q22–Q31 acordadas; Q23 elegida por la persona: panel lateral)

Rama `feat/t42-refactor-app`. Fusioné `feat/t49-funcional` (PR #50, Codex) para cablear su lógica; el merge no tuvo conflictos. Sigue en PR #49.

- **Conversación (T49 cableado).** `AssistantHost` usa `useAssistantConversation` una sola vez. Cada perfil conserva su historial al cambiar de perfil (Q22), y el panel tiene «Borrar historial de este perfil» con confirmación. Si falla guardar el historial, se avisa.
- **Modo Hablar sin caja (Q25).** En el panel, la caja de texto se oculta. Queda el orbe grande, que muestra si escucha, piensa o habla, con los subtítulos y los botones Detener y Escribir. La voz local del sistema responde. Hablar vive siempre en el panel; el botón Hablar de Inicio abre el panel.
- **Bloqueos entre escribir, dictar y hablar.** Antes, una sesión de Hablar abierta rechazaba sin aviso lo que se escribía, y los botones quedaban muertos mientras el asistente trabajaba o hablaba. Ahora:
  - el texto escrito espera, se cierra el micrófono y después se envía;
  - se dice por qué no se puede, por ejemplo «Espera a que el asistente termine o pulsa Detener»;
  - Enviar pasa a ser Detener mientras el asistente trabaja;
  - lo dictado se suma a lo ya escrito;
  - Enter usa `isComposerSubmit` de T49 (respeta el IME y Shift+Enter).
- **Inicio (Q23/Q24).**
  - La caja y las cuatro tarjetas comparten la primera fila. Debajo, sin hueco, van Hechos/Vencimientos y Recientes, y al final los proyectos.
  - La respuesta se abre en el panel lateral y no empuja la página. La persona comparó con una tarjeta bajo la caja y eligió el panel, así que la variante de prueba se retiró.
- **Hoy (Q26).**
  - El bloque Chat se quitó. Un tablero guardado que aún lo tenga recibe Detalle en su lugar, sin duplicarlo.
  - El semáforo pasa debajo del plan del día (franja inferior).
  - Abrir una tarea ya no salta: la causa era el `autoFocus` del título del Detalle en línea, que desplazaba la página. Medido: scroll 0 antes y 0 después.
  - Las cuatro cifras van en una franja compacta y la Agenda parte en tamaño pequeño.
- **Espacios con el asistente abierto** (pedido de la persona durante la tarea).
  - La columna lateral solo aparece si hay sitio (container query ≥ 1100 px). Con el asistente abierto, Detalle y los demás bloques laterales bajan debajo de las 3 columnas, a todo el ancho, y el formulario se reparte en filas.
  - Cada columna del Kanban muestra como máximo 5 tarjetas, con «Ver N más»; la seleccionada siempre se ve.
- **Aviso «También lo puedes hacer con el asistente» (Q29).**
  - Sale tras crear, editar, mover o poner fecha a mano, 1,2 s después del aviso propio de la acción. El botón Asistente brilla 6 s.
  - «Probar» abre el panel con el comienzo del pedido ya escrito. «No volver a mostrar» lo apaga en este equipo.
  - Reglas en `shell/nudge.ts`, con pruebas: una vez por tipo y sesión, al menos 10 min entre avisos.
- **Crear flujo (Q8 del pedido):** ventana centrada con el fondo difuminado (blur `sm`, aplicado a todos los diálogos). Borrar un flujo cierra si sale bien y avisa si falla (nota de T49).
- **Configuración (Q30).**
  - Ocupa todo el ancho: dos columnas, tres en pantallas grandes.
  - Nueva sección **Apariencia**: tema (claro, oscuro o como el sistema), acento con 6 presets (tokens en `styles.css`), tipografía (Geist, del sistema o con serifa) y **tamaño de la app**: 80, 90 (por defecto), 100, 110 o 125 %.
  - El acento y la tipografía se guardan con `desktop-preferences` de T49.
  - El zoom es CSS sobre el nativo: en Tauri suma solo la diferencia sobre el 90 % que ya aplica T49; en el navegador aplica el factor entero, así que la web también sale al 90 %.
- **Sobre mí y Cuenta como perfil (Q31).**
  - Cabecera con banda, iniciales, nombre, oficio y espacios, y cuatro cifras: hechas este mes, vencen en 7 días, abiertas y espacios.
  - Sobre mí añade «Actividad reciente» a dos columnas. Cuenta muestra el plan actual en la cabecera.
- **Más vistas (Q28).** Los espacios y proyectos tienen ahora las pestañas **Tabla** (orden por columna y filtro por palabras sin acentos) y **Cronograma** (6 semanas, barras, línea de hoy, Hoy y flechas). La vista que encaja con el oficio lleva la marca «sugerida»: Cronograma para abogado y estudiante, Tabla para contador. Se conserva la pestaña por defecto.
- **Nuevo espacio (Q27).** Nombre más tipo (Tablero o Lista), con miniatura de cada uno. Queda como **Borrador** etiquetado en el menú (`custom-space-drafts` de T49) y explica que aún no guarda tareas.
- **Cambio de tema sin bordes negros (punto 13).** El relieve (box-shadow) cambiaba de golpe mientras los colores hacían un fundido de 320 ms. Ahora toda la pantalla funde como una sola imagen (View Transitions). Con movimiento reducido el cambio es inmediato.
- **Teclado (punto 1).** Hay un contorno de foco visible en todo control; antes, `relief` tapaba el anillo de shadcn. Las tarjetas de vencimiento y del Kanban se alcanzan con Tab y se abren con Enter. Las filas de Tabla y las barras del Cronograma también.
- **Detalle:** botón **Borrar** con confirmación (`deleteItem` de T49). Si guardar falla, se muestra el mensaje de la API.
- **Avisos:** el aviso nativo del sistema muestra el texto limpio de la tarjeta, sin el protocolo de respuesta (nota de T49).
- **Pruebas nuevas.** `shell/nudge`, `shell/appearance`, `views/table-timeline`, cifras del perfil en `dashboard` y el Chat retirado de Hoy en `board`. Las expectativas de `board`/`trade` cambian de `chat` a `detail` en Hoy y añaden `table` y `timeline` a las pestañas, porque es lo que pidió la persona; no se bajó ningún listón.
- **Evidencia T50.**
  - Rama en `b153e25`; incluye el merge de `feat/t49-funcional` @ `bd9d28b`.
  - `scripts/check.sh` sale verde, incluidas todas las pruebas de `apps/desktop` (**251 pass / 0 fail**), y `pnpm lint` está limpio. El check corrió con `CARGO_TARGET_DIR` temporal porque `target/debug/orbit.exe` del worktree está bloqueado por un `orbit demo --ui` abierto a las 16:26 que no inicié yo y no detuve; es el mismo check completo.
  - Ventana Tauri real (`tauri build --debug --no-bundle`) con una base sembrada aparte, puerto 8766 y perfil WebView2 temporal, manejada por CDP en loopback:
    - zoom nativo al 90 % sin CSS añadido;
    - Hoy con Detalle;
    - espacio con el asistente abierto y Detalle debajo;
    - cambio de tema sin bordes negros;
    - 0 errores de consola.
  - Capturas: `T50-escritorio-*`.
- **Cierre del refactor (D76).**
  - Cuenta → Planes: las tres tarjetas comparten filas (CSS subgrid), así que el botón queda a la misma altura y con el mismo tamaño, y las listas también se alinean.
  - Inicio → «Hechos y vencimientos»: la gráfica crece hasta llenar la caja (antes tenía 220 px fijos).
  - Commit `b879c3d`. Pasaron typecheck, lint y las pruebas de la app (251/0). No volví a correr `check.sh` completo porque el cambio es de estilos en dos archivos y no toca Rust.
  - Capturas: `T50-cuenta-planes-alineados`, `T50-inicio-grafica-completa`.
- **NO EJECUTADO.** Hablar de punta a punta con micrófono y proveedor reales. Se vio con un micrófono simulado, bloqueando el envío de audio a la nube: el escenario sin caja, el orbe, Detener y Escribir. La voz del asistente es la de Codex (T49).
- **Capturas** en `.team/capturas/T50-*`: inicio, hoy, espacio con el asistente abierto, tabla, cronograma, nuevo flujo, nuevo espacio, configuración, sobre mí, cuenta y hablar.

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
| Bloque Chat | Retirado de Hoy y de «Añadir módulo»; un tablero guardado con él recibe Detalle | La persona lo pidió (T50, revierte Q20) | — |
| `apps/desktop/src/shell/CustomSpaces.tsx` (`HUECO:`) | Los espacios personalizados son borradores locales sin tareas | No hay contrato para crear un espacio en el núcleo (Codex lo pidió al integrador el 12-11 16:48) | Contrato `POST /api/spaces` + `space.created`; convertir el borrador en espacio real |
| Zoom de la app | Se aplica con CSS `zoom` sobre el 90 % nativo de Tauri, no con `set_zoom` | Cambiarlo en caliente con la API nativa necesita el permiso `core:webview:allow-set-webview-zoom` en `src-tauri` (área de Codex) | Añadir el permiso y llamar `getCurrentWebview().setZoom()` |
| Tamaño de texto (Q30) | No hay control aparte; lo cubre «Tamaño de la app» | Gran parte de la interfaz usa px fijos: un tamaño de texto por rem solo cambiaría una parte | Pasar los tamaños a rem si se quiere separar |

## Preguntas abiertas
- Fuente: impeccable marca Geist como «overused». ¿Se mantiene (D de T27) o se cambia en la landing?
- La landing queda para después, como pidió la persona.

## Limpieza
- Servidores detenidos: `orbit demo --ui` del worktree y la ventana Tauri de prueba.
- Temporales en scratchpad: la base copiada y los scripts. `packages/ui/shot.mjs` está excluido con `.git/info/exclude` y no se commitea.
- Los ítems de prueba se borraron de la base del worktree.
- `git status` limpio.
