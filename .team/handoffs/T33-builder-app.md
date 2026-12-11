# T33 — builder-app — HECHO (falta captura en ventana de escritorio)

**Rama / commit:** `feat/t33-views` (sobre `feat/t32-shell`; incluye T32, T27 recortado y T26 hasta que entren). `bash scripts/check.sh` verde.

## Qué se hizo
1. **Fuera el tablero libre:** se quitó `react-grid-layout` (dependencia, CSS y `SectionBoard`). Cada vista es una pantalla sólida con **un tema** y **subvistas** (pestañas bajo el título, como R-kanban-vista):
   - **Hoy:** cuatro cifras (vencen esta semana, bloques de hoy, pendientes, hechos esta semana: etiqueta gris, número grande, ícono en recuadro, como R-app-objetivo) + Plan del día y Vence pronto.
   - **Calendario:** **Agenda** (componente Calendar de shadcn, Base UI, sobre `react-day-picker`, vestido con nuestros tokens, lunes primero, español, punto en los días con algo, y la agenda del día elegido) y **Mes** (FullCalendar de antes).
   - **Espacio / proyecto:** **Tablero** (columnas con barra de color, nombre y contador, como la referencia), **Lista** y **Vencimientos**.
   - **Bandeja** y **Agentes:** su tema en una sola pestaña (T35 las rehace).
2. **Módulos en huecos fijos** (`board/view-layout.ts`, puro): una columna lateral (360 px) y una franja bajo el contenido. «Añadir módulo» lo coloca en su hueco con **tamaño predeterminado** (Pequeño/Mediano/Grande = 240/340/460 px) y se puede cambiar de tamaño, subir, bajar o quitar desde su menú «⋯». **Sin arrastrar ni redimensionar libre.** Se guardan por perfil y vista (`orbit.view.<perfil>.<vista>`).
3. **Migración sin romper el arranque:** un tablero libre guardado antes (`orbit.board.*`) se convierte la primera vez (se descartan los módulos que ahora son el tema de la vista, el resto conserva su módulo y alcance); datos corruptos o desconocidos solo significan «usar los de fábrica». Probado en navegador con un tablero guardado viejo.
4. **Cajas de oficio (T26):** son módulos con hueco: Matriz y Semana académica, en la franja (anchas); Ficha 360, Semáforo, Calculadora de oficio y Flujos, en la columna. Cada oficio los trae por defecto en Hoy (`defaultViewModules`); el resto, en «Añadir módulo».
5. «Restablecer» (menú «⋯» de la vista, paleta y Configuración) vuelve a los módulos de fábrica de esa vista o de todas.

## Skills (D58)
- **impeccable (principal):** `craft-floor.md` y `polish.md` como lista de verificación; mismas decisiones de sistema que T32 (superficies planas, borde de 1 px, jerarquía por tamaño y gris, sin tarjetas dentro de tarjetas salvo las filas de lista). `detect.mjs` solo avisa de Geist (lo exige el brief).
- **gsap / genjutsu:** entrada de vista y de paneles de T32 (`shell/motion.ts`); no añadí movimiento nuevo en esta tarea.

## Evidencia
- 72 pruebas JS verdes: `board.test.mjs` reescrito (pestañas, módulos de fábrica, huecos y tamaños, añadir/mover/quitar, guardado, **migración**, datos corruptos, restablecer), cifras de Hoy y agenda del día (`shell.test.mjs`), módulos por oficio (`trade.test.mjs`), sin temblor (`scroll.test.mjs`).
- Navegador (API simulada, claro y oscuro, 0 errores): Hoy, Calendario (Agenda y Mes), Tablero, Vencimientos, con Matriz y Ficha 360 añadidas, y la migración. Capturas `.team/capturas/T33-{inicio,calendario,calendario-mes,tablero,vencimientos,con-modulos}-{claro,oscuro}.png`.

## Atajos tomados / NO EJECUTADO
- **NO EJECUTADO — capturas en la ventana de escritorio** (abogado y estudiante) y el recorrido de DEMO pasos 2 y 5: los puertos 1420/8765 los ocupa otro Orbit de otra copia. Con el seed real tampoco se probó.
- Calendario de shadcn: no se descargó con `shadcn add` (necesita configuración de proyecto); se reescribió con la misma estructura sobre `react-day-picker` 10 (MIT), con nuestras clases. Dependencia nueva: `react-day-picker`.
- «Abrir» del menú contextual: la agenda del día ya lleva `data-item-id`; las tarjetas del tablero y las filas de lista aún no (HUECO).
- Bandeja y Agentes siguen con su contenido actual hasta T35.
