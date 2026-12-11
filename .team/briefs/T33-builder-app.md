# T33 — Rediseño B: vistas con tema único y huecos de módulo → builder-app (intento 1)

**Rama:** `feat/t33-views` sobre T32 · **Worktree:** `orbit-wt/t4b-app` · **Timebox:** 240 min · **Decisión:** D56 (3), (7) · **Referencia:** `R-kanban-vista.png` (patrón para toda vista), `R-solido-dashboard.png`.
**Skills:** `impeccable`, `gsap`/`genjutsu`. Componentes shadcn (Base UI).

## Hacer
1. Quitar el tablero libre (react-grid-layout / dockview) de las vistas: cada vista es una pantalla sólida con **un tema**: Calendario es un calendario (componente **Calendar de shadcn Base UI**, ui.shadcn.com/docs/components/base/calendar, más agenda del día/semana), Kanban es un tablero como R-kanban-vista, Lista, Proyectos, y las vistas de oficio de T26.
2. Encabezado de vista como R-kanban-vista: migas, título grande, pestañas de subvista (Tablero / Lista / Calendario / Vencimientos).
3. **Módulos**: cada vista tiene huecos fijos (p. ej. lateral derecho o franja inferior); "Añadir módulo" coloca uno con **tamaño predeterminado** según el hueco. Nada de arrastrar ni redimensionar libre. Guardar la elección por perfil y vista. Migrar los tableros guardados sin romper el arranque.
4. Las cajas de oficio de T26 se vuelven módulos de hueco o secciones de su vista, con el mismo estilo sólido.

## Criterio de aceptación
- Capturas en ventana de escritorio, claro/oscuro, abogado y estudiante: Calendario, Kanban, una vista de oficio con un módulo añadido (`.team/capturas/T33-*.png`).
- `bash scripts/check.sh` verde; sin temblor; el recorrido de DEMO pasos 2, 5 sigue funcionando.
## Entrega
PR + handoff `.team/handoffs/T33-builder-app.md`. QA en escritorio.

## Skills de diseño (D58, obligatorio)
**`impeccable` es la skill principal** para todo lo visual: arranca por ella (sistema, jerarquía, espaciado, color, tipografía, estados, auditoría final) y úsala para revisar el resultado antes de entregar. **`gsap`** y **`genjutsu`** son obligatorias para el movimiento, siempre subordinadas a lo que decida `impeccable`. Otras skills (p. ej. `ui-ux-pro-max`, `apple-design`) solo como apoyo. En el handoff, anota qué comandos o pasos de cada skill usaste. Claude: herramienta Skill. Codex/OpenCode: lee el `SKILL.md` de cada una (`~/.claude/skills/impeccable`, `~/.claude/skills/gsap`, `~/.claude/skills/genjutsu`, o tu copia en `~/.codex/skills` / `~/.agents/skills`).

## Referencia principal (D59)
**`.team/referencias/R-app-objetivo.png` es cómo debe quedar la app**; manda sobre las otras referencias cuando choquen. Rasgos a copiar: fondo casi negro y superficies un tono más claras con borde fino de 1 px, sin sombras ni brillos; esquinas pequeñas (nuestras 8/6 px); título de vista grande y sobrio ("Welcome back…") bajo una miga pequeña con ícono; fila de tarjetas de cifras (etiqueta pequeña gris, número grande blanco, ícono en un recuadro a la derecha); paneles con título a la izquierda y control pequeño a la derecha (filtro de fechas, buscar); listas en filas con fondo de superficie; tarjetas en rejilla con acciones de botón contorneado; barra lateral con grupos separados por líneas finas, ítem activo con fondo de superficie, carpetas con punto de color, tarjeta de plan abajo. Tipografía neutra, jerarquía por tamaño y gris, no por color. En claro, el mismo sistema invertido.
