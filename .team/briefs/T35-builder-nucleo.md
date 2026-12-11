# T35 — Rediseño D: Agentes y Flujos → builder-nucleo (Codex, relevo de builder-app por cuota) (intento 1)

**Rama:** `feat/t35-agents-flows` desde `origin/main` · **Worktree:** `orbit-wt/t2-core` (nueva rama en tu worktree; deja `feat/t26a-profiles` como está) · **Timebox:** 180 min · **Decisión:** D56 (5), (6), (11)

## Hacer
1. **Agentes** sin scroll de página: filtros/pestañas por **feed** (todo), **proyecto** y **agente** (quién preguntó). Tareas en Kanban **Por hacer / En curso / Hechas**; en Hechas solo las **5 últimas**, el resto en un **historial** a un clic (panel lateral). Preguntas de agentes como lista compacta agrupada por agente, con respuesta en línea. Misma información que hoy, mejor repartida.
2. **Bandeja → Flujos**: la entrada "Bandeja" de la barra lateral pasa a **Flujos**. Cada flujo se dibuja como grafo de nodos unidos (estilo gráfica de ramas de GitHub): un nodo por paso, estado por color, el paso en curso animado al ejecutar. "Ejecutar" sigue exigiendo el clic (#31, T30). Crear flujo escribiendo o con el asistente.
3. Las aprobaciones y lo que antes vivía en Bandeja pasan a una **ventana emergente pequeña** (desde el ícono de avisos de la barra superior).
4. Lenguaje llano para no programadores.
## Criterio de aceptación
Capturas en escritorio claro/oscuro con datos reales del puente (`.team/capturas/T35-*.png`); paso 6 de DEMO sigue funcionando; `check.sh` verde.
## Entrega
PR + handoff. QA en escritorio.

## Nota del líder (D57)
Arrancas ya, en paralelo con builder-app (T32 armazón, T33 vistas). Usa los tokens Sky + Geist que estén en `main` y los componentes de `@orbit/ui`; toca solo lo de Agentes, Flujos y la ventana emergente de aprobaciones (archivos nuevos donde puedas) para no chocar con T32/T33. Cuando T32 entre a `main`, integras `main` y ajustas al estilo nuevo. Skills de diseño: no tienes las de Claude; sigue `.team/referencias/` y D56 al pie de la letra. Disco: P4 (avisa si C: < 15 GB).

## Skills de diseño (D58, obligatorio)
**`impeccable` es la skill principal** para todo lo visual: arranca por ella (sistema, jerarquía, espaciado, color, tipografía, estados, auditoría final) y úsala para revisar el resultado antes de entregar. **`gsap`** y **`genjutsu`** son obligatorias para el movimiento, siempre subordinadas a lo que decida `impeccable`. Otras skills (p. ej. `ui-ux-pro-max`, `apple-design`) solo como apoyo. En el handoff, anota qué comandos o pasos de cada skill usaste. Claude: herramienta Skill. Codex/OpenCode: lee el `SKILL.md` de cada una (`~/.claude/skills/impeccable`, `~/.claude/skills/gsap`, `~/.claude/skills/genjutsu`, o tu copia en `~/.codex/skills` / `~/.agents/skills`).

## Referencia principal (D59)
**`.team/referencias/R-app-objetivo.png` es cómo debe quedar la app**; manda sobre las otras referencias cuando choquen. Rasgos a copiar: fondo casi negro y superficies un tono más claras con borde fino de 1 px, sin sombras ni brillos; esquinas pequeñas (nuestras 8/6 px); título de vista grande y sobrio ("Welcome back…") bajo una miga pequeña con ícono; fila de tarjetas de cifras (etiqueta pequeña gris, número grande blanco, ícono en un recuadro a la derecha); paneles con título a la izquierda y control pequeño a la derecha (filtro de fechas, buscar); listas en filas con fondo de superficie; tarjetas en rejilla con acciones de botón contorneado; barra lateral con grupos separados por líneas finas, ítem activo con fondo de superficie, carpetas con punto de color, tarjeta de plan abajo. Tipografía neutra, jerarquía por tamaño y gris, no por color. En claro, el mismo sistema invertido.
