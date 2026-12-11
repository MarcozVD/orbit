# T23 — Secciones como antes, y cada una es un tablero de cajas → builder-app (intento 1)

**Timebox:** 240 min
**Rama:** feat/t23-section-boards · **Worktree:** el tuyo (`orbit-wt/t4b-app`). Sale de tu rama de T21 (o de main si T21 ya entró). PR en borrador contra main hasta HECHO.
**Objetivo:** volver a las secciones de antes (Hoy, Bandeja, Calendario, espacios y proyectos…), pero cada sección es un tablero al que se le meten módulos; los módulos son cajas, no pestañas.
**Paso de demo que habilita:** 2, 3, 5 y 6 (D46)

## Lo que pidió la persona (D46, corrige D34/D35)
- "No es un solo tablero": las secciones siguen como antes y **cada una** es un tablero. Ej.: en Calendario, el calendario grande y al lado el módulo del chat o del Kanban; cada materia o proceso con su propio tablero.
- Cada módulo es **una caja que hace una cosa**: se agranda, se achica, se mueve. Hoy parecen notas con pestaña: eso se quita.
- Secciones de configuración, "Sobre mí" y cuenta. En cuenta, los planes son **solo informativos**: "Cambiar plan" abre la landing.

## Hacer
1. **Navegación** en la barra lateral (la de T21, Dashboard Sidebar):
   - Arriba: selector de oficio. Luego: Buscar, **Hoy**, **Bandeja** (contador), **Calendario**, **Agentes**.
   - Sección **ESPACIOS**: los espacios del perfil (abogado: Procesos, Poderdantes, Audiencias; estudiante: Materias, Entregas, Personal); cada uno se despliega (›) en sus proyectos (cada proceso, cada materia). Espacio y proyecto abren su tablero, filtrado a lo suyo. "+ Nuevo" proyecto si la API lo permite; si no, ESCALA.
   - Abajo: **Configuración**, **Sobre mí**, **Cuenta**, modo claro/oscuro.
2. **Cada sección es un tablero de cajas** con `react-grid-layout` (MIT, aprobado en D46). Sustituye a dockview: quita `dockview`/`dockview-react` si ya no se usan.
   - Caja sólida: radio 8 px, borde 1 px, encabezado pequeño (ícono, nombre, menú ⋯). **Sin pestañas.**
   - Se arrastra por el encabezado y se redimensiona con el tirador de la esquina. El menú ofrece tamaño (S, M, L, ancho completo), maximizar/restaurar, mover y quitar; es también la alternativa por teclado.
   - "+ Añadir módulo" abre el catálogo: Vence pronto, Plan del día, Agenda, Kanban, Lista, Calendario, Bandeja, Avance, Detalle, Calculadora, Agentes y **Chat** (el asistente como caja; el orbe flotante de T21 se queda también).
   - Cada sección trae su distribución por defecto: Hoy (Plan del día, Vence pronto, Agenda, Chat); Bandeja (Bandeja, Detalle); Calendario (Calendario grande, Vence pronto); espacio o proyecto (Kanban, Lista, Vence pronto, Detalle); Agentes (Agentes, Detalle).
   - Se guarda por perfil y sección en localStorage (`orbit.board.<perfil>.<sección|space:id|project:id>`), con "Restablecer". Por debajo de 1024 px las cajas van en una columna.
   - La selección compartida y lo que ya hace cada módulo de T19 y T20 se conservan.
3. **Configuración:** solo ajustes reales, más **Integraciones** con "Google Calendar — próximamente" (D48: visible, sin conectar ni fingir). Tema; avisos de escritorio (cuando entre T22) y horas de silencio si la API los expone; estado del asistente ("configurado" o "sin configurar", **nunca** la clave). Si algo no existe en la API, no lo pintes.
4. **Sobre mí:** nombre (local), oficio actual con "Cambiar de oficio" (abre el onboarding de T20) y lo que Orbit usa de tu perfil (espacios, vocabulario, reglas). Sin campos falsos.
5. **Cuenta:** "Plan actual: Gratis" y el panel de planes con el aspecto de la Pricing Section de 21st.dev (6247; te la dejo el viernes 19:00 en `orbit-wt/21st-prompts/`). Hasta entonces, deja el hueco con el plan actual. Planes (D49), acumulativos: Gratis 0 USD; Pro 10 USD/mes (todo Gratis + modelo de Orbit incluido, perfiles ilimitados, Google/Outlook, sync, avisos avanzados, paquetes verificados); Equipos 7 USD por persona/mes (Pro con 30 % de descuento; ej. 10 personas = 70 USD) + espacios compartidos, roles, auditoría. Botón "Cambiar plan" que abre la URL de la landing en el navegador; la URL va en una constante de configuración.
6. Claro y oscuro; contraste AA; `prefers-reduced-motion`; foco visible.

## NO hacer
- Tocar `crates/*` (si falta una ruta, ESCALA). Datos o planes inventados. Romper crear, mover, perfiles, cálculo, Agentes u onboarding.

## Criterio de aceptación
- [ ] Hoy, Bandeja, Calendario, Agentes, cada espacio y cada proyecto abren su propio tablero con su distribución por defecto.
- [ ] En Calendario se añade el Chat y el Kanban al lado del calendario; se redimensionan y se mueven; al volver, siguen ahí.
- [ ] Cajas sin pestañas, con menú de tamaño y quitar; alternativa por teclado.
- [ ] Configuración, Sobre mí y Cuenta funcionan sin datos falsos; "Cambiar plan" abre la landing.
- [ ] `bash scripts/check.sh` verde; pruebas de la persistencia por sección.
- [ ] Capturas `.team/capturas/T23-*.png`: Hoy, Calendario con chat y Kanban al lado, un proyecto, Configuración, Cuenta (claro y oscuro).

## Entrega
PR + `.team/handoffs/T23-builder-app.md`.
