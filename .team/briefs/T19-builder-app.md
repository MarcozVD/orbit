# T19 — Tablero de módulos + estilo sólido → builder-app (intento 1)

**Timebox:** 180 min
**Rama:** feat/t19-board · **Worktree:** el tuyo, `C:/Users/mvale/Documents/orbit-wt/t4b-app`. Empieza en cuanto abras el PR de T18, sin esperar su merge: `git switch -c feat/t19-board feat/t18-notify`; cuando T18 entre, `git merge origin/main`.
**Objetivo:** la app deja de ser un conjunto de pantallas por apartado y pasa a ser **un solo tablero dividido en módulos** que la persona acomoda (p. ej. el Kanban al lado del Calendario), con estilo sólido.
**Paso de demo que habilita:** 2–6 (todo lo que se ve en el video pasa por aquí)

## Decisiones (D34, D35; mandan sobre D17)
- **Acoplado tipo VS Code con `dockview-react`** (MIT, React 19; D35 lo aprueba junto con `dockview`). Los módulos llenan la pantalla; arrastrar un módulo al borde de otro lo divide; separadores para cambiar tamaño; pestañas para apilar.
- **Estilo sólido:** superficies planas, borde de 1 px de poco contraste, esquinas de **3 px** en módulos y **2 px** en botones y campos, **nada con forma de píldora** (solo avatares y puntos de estado son círculos). Sin sombras, sin vidrio, sin neumorfismo, sin degradados dentro de la app. Densidad de herramienta (texto base 13–14 px, rejilla de 4 px). Se mantienen paleta Sky como acento (#2A5CE6 claro, #5B83EB oscuro), grises grafito, Geist/Geist Mono, claro y oscuro.
- **Fuera de la app:** border-beam, liquid-gooey y el degradado Sky (la landing va aparte). Como máximo un indicador discreto de "pensando" para el asistente.
- **Barra lateral → riel delgado de íconos** (~48 px): tableros guardados, "+ módulo" (catálogo), y abajo avisos, modo claro/oscuro y perfil. Sin apartados.
- **Asistente:** barra fija abajo, siempre a mano (fuera de los módulos), y un módulo opcional con la línea de tiempo de lo que hace (llega con T5).
- **Componentes de 21st.dev (D36):** botones, cards, navegación (riel), inputs, selects, menús, tabs, diálogos y paneles, tooltips, avatares, badges, calendarios, tablas y estados vacíos salen de https://21st.dev/community/components, instalados con la CLI de 21st (`npx @21st-dev/cli add <autor>/<componente>`; el registro exige la sesión de 21st que abre la persona). Solo componentes cuya página muestre licencia MIT u otra permisiva; cada uno se anota en `packages/ui/CREDITS.md` (enlace a su página, autor, licencia). Se adaptan a los tokens sólidos de arriba (3/2 px, sin brillo, sin degradados, sin vidrio). Sus dependencias npm van en el handoff: preaprobadas si son MIT/permisivas y ligeras (motion, Radix y lucide ya lo están); cualquier otra, `CONTRATO`/pregunta en canal. Sileo (avisos) y dockview (tablero) se mantienen. Sin sesión de 21st: **no copies código a mano desde la web** (términos de 21st.dev); sigue con los componentes actuales y avísalo en `canal.md`.
- Si la persona manda referencias visuales, mandan sobre este brief en lo visual: pregunta en `canal.md` si chocan.

## Hacer
1. **Tokens** en `packages/ui` según lo de arriba (radios 3/2, bordes, superficies, densidad). Tema de dockview propio (`orbit`) con variables CSS: pestañas, separadores y zonas de soltar en el mismo estilo sólido.
2. **Shell:** barra de título (T18) + riel + área de dockview + barra del asistente fija. Notificaciones Sileo (T18): ajusta los márgenes al riel y a la barra del asistente.
3. **Módulos** (cada función actual pasa a ser un panel; reutiliza la lógica y la capa de datos de T4b, no la reescribas): Hoy/agenda · Plan del día · Vence pronto (con "Ver cálculo") · Kanban (por espacio; arrastrar sigue guardando) · Lista · Calendario (mes/semana) · Bandeja · Proyectos/avance · Detalle del elemento (la ficha actual) · Calculadora de términos (`/api/deadlines/calculate`). Agentes, Asistente y Avisos se suman cuando entren T8, T5 y T13 (T19b): **no los muestres antes**, y nada de pantallas "próximamente".
4. **Módulos conectados:** un estado de selección compartido: elegir un elemento en Kanban, Lista, Calendario o Vence pronto lo abre en Detalle y lo marca en los demás. Cada módulo tiene en su cabecera su filtro de espacio o proyecto y sus acciones (+ nuevo, cerrar, dividir).
5. **Catálogo "+ módulo"** para agregar; cerrar quita. **Distribución guardada por perfil** (`toJSON`/`fromJSON` de dockview, en `localStorage` por id de perfil) y **tableros de inicio por perfil**: Abogado → Vence pronto + Plan del día + Agenda, y Kanban de procesos + Detalle; Estudiante → Entregas (Kanban) + Calendario + Plan del día. "Restablecer tablero".
6. **Accesibilidad:** todo lo de arrastrar tiene alternativa por menú o teclado ("mover a la derecha / abajo / a pestaña"), foco visible, contraste AA en claro y oscuro, `prefers-reduced-motion`. Ventana estrecha (< 1024 px en navegador): los módulos pasan a pestañas.
7. Quita la navegación por apartados y las vistas sueltas que queden sin uso. Usa la skill `impeccable` para revisar el resultado antes de entregar.

## NO hacer
- No tocar `crates/*` ni contratos. No más dependencias que `dockview-react` + `dockview`. No datos inventados (H3/H4).

## Criterio de aceptación
- [ ] Arrastrar el Kanban al lado del Calendario los divide; lo mismo por menú/teclado. Recargar restaura la distribución; cambiar de perfil carga la suya.
- [ ] Elegir un elemento en el Kanban lo abre en Detalle y lo marca en el Calendario.
- [ ] Todo lo que funcionaba en T4b sigue funcionando (crear, mover y persistir, cambio de perfil, calendario, cálculo).
- [ ] Ningún radio > 3 px salvo avatares y puntos; sin sombras, vidrio ni degradados en la app.
- [ ] Pruebas de guardar/restaurar distribución, tableros de inicio y selección compartida; `bash scripts/check.sh` verde.
- [ ] Capturas `.team/capturas/T19-*.png`: tablero de inicio de cada perfil en claro y oscuro (1280 y 1920), y Kanban junto al Calendario.

## Entrega
PR contra main + `.team/handoffs/T19-builder-app.md` (PROTOCOLO §2).
