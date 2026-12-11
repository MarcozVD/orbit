# T32 — Rediseño A: armazón sólido (barra superior, tokens, scroll, menú propio) → builder-app (intento 1)

**Rama:** `feat/t32-shell` desde `origin/main` (después de fusionar T27 recortado) · **Worktree:** `orbit-wt/t4b-app` · **Timebox:** 180 min
**Decisión:** D56 (léela entera). **Referencias:** `.team/referencias/R-spotify-barra.png`, `R-solido-dashboard.png`, `R-kanban-vista.png`.
**Skills a usar:** `impeccable` (pulido y sistema de diseño), `gsap` / `genjutsu` (movimiento). Componentes: shadcn (ui.shadcn.com/docs/components, variante Base UI), adaptados a nuestras esquinas 8/6 px.

## Hacer
1. **Barra superior única tipo Spotify** (R-spotify-barra): a la izquierda atrás/adelante e Inicio; al centro búsqueda/paleta (Ctrl+K); a la derecha avisos y luego minimizar, maximizar y cerrar **dentro de la misma barra** (sin franja aparte). Sin foto de perfil. Arrastrable para mover la ventana. Reemplaza la barra de sección "Calendario · Añadir módulo · Restablecer": el título de la vista y sus acciones se rediseñan (p. ej. título + pestañas de la vista + un menú "⋯" con Añadir módulo / Restablecer), nada de botones sueltos.
2. **Sistema sólido** (R-solido-dashboard): superficies planas con borde fino y contraste por capas, sin halos, sin aspecto de nota adhesiva ni de ventana. Paleta Sky y Geist (de T27). Tokens en un solo sitio. Claro y oscuro. Serio y maduro.
3. **Scroll propio**: ocultar la barra nativa y usar una fina que sigue el tema (también en oscuro); conservar la regla `.orbit-scroll` que quitó el temblor.
4. **Sin funciones de navegador**: bloquear menú contextual nativo, recargar/zoom/imprimir/buscar del navegador y arrastrar imágenes; menú contextual propio (copiar, pegar y acciones del ítem donde aplique).
5. **Espaciado**: Configuración, Sobre mí y Cuenta usan el ancho (dos columnas o rejilla), sin columna centrada con márgenes vacíos.

## Criterio de aceptación
- Capturas en **ventana de escritorio**, claro y oscuro: `.team/capturas/T32-*.png` (barra, Configuración, una vista).
- Sin temblor; `bash scripts/check.sh` verde.
## Entrega
PR + `.team/handoffs/T32-builder-app.md`. QA por qa-demo en escritorio.

## Skills de diseño (D58, obligatorio)
**`impeccable` es la skill principal** para todo lo visual: arranca por ella (sistema, jerarquía, espaciado, color, tipografía, estados, auditoría final) y úsala para revisar el resultado antes de entregar. **`gsap`** y **`genjutsu`** son obligatorias para el movimiento, siempre subordinadas a lo que decida `impeccable`. Otras skills (p. ej. `ui-ux-pro-max`, `apple-design`) solo como apoyo. En el handoff, anota qué comandos o pasos de cada skill usaste. Claude: herramienta Skill. Codex/OpenCode: lee el `SKILL.md` de cada una (`~/.claude/skills/impeccable`, `~/.claude/skills/gsap`, `~/.claude/skills/genjutsu`, o tu copia en `~/.codex/skills` / `~/.agents/skills`).

## Referencia principal (D59)
**`.team/referencias/R-app-objetivo.png` es cómo debe quedar la app**; manda sobre las otras referencias cuando choquen. Rasgos a copiar: fondo casi negro y superficies un tono más claras con borde fino de 1 px, sin sombras ni brillos; esquinas pequeñas (nuestras 8/6 px); título de vista grande y sobrio ("Welcome back…") bajo una miga pequeña con ícono; fila de tarjetas de cifras (etiqueta pequeña gris, número grande blanco, ícono en un recuadro a la derecha); paneles con título a la izquierda y control pequeño a la derecha (filtro de fechas, buscar); listas en filas con fondo de superficie; tarjetas en rejilla con acciones de botón contorneado; barra lateral con grupos separados por líneas finas, ítem activo con fondo de superficie, carpetas con punto de color, tarjeta de plan abajo. Tipografía neutra, jerarquía por tamaño y gris, no por color. En claro, el mismo sistema invertido.
