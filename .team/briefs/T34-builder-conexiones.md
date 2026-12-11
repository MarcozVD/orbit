# T34 — Rediseño C: Inicio con el asistente que navega y actúa a la vista → builder-conexiones (intento 1)

**Rama:** `feat/t34-home-agent` desde `origin/main` · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 240 min · **Decisión:** D56 (4), (10), (11) · **Después de** T31.
Coordinación: builder-app rediseña el armazón (T32) y las vistas (T33). Tú haces la lógica y la vista Inicio; usa los tokens y componentes que deje T32 (si aún no está en `main`, componentes actuales de `@orbit/ui` y ajustas al final).

## Hacer
1. **Hoy → Inicio** (primera vista): el asistente al centro. Al entrar saluda con contexto real del store ("ayer se trabajó en X; vence Y mañana; ¿seguimos?") con 2–3 acciones sugeridas. La persona elige **hablar** (micrófono) o **escribir**.
2. **El asistente navega**: herramienta `navigate` (mutates:false) que cambia de vista (calendario, kanban, proyectos, flujos, agentes…) y resalta el ítem. Al pedir "aparta el jueves 9–11 en el calendario para el recurso Pérez", el asistente cambia a Calendario, **se minimiza al orbe** y la persona ve cómo aparece el bloque (animación GSAP del ítem nuevo). La línea de tiempo de pasos se ve en el orbe minimizado, en lenguaje llano ("Abrí tu calendario", "Aparté jueves 9–11").
3. **Voz en vivo**: el texto aparece mientras se habla (como el dictado de Claude). Groq Whisper no hace streaming: envía trozos de ~1,5 s y muestra el parcial, o usa otra vía que funcione en WebView2; el texto final reemplaza al parcial. Mantener el aviso de privacidad.
4. Textos sin jerga técnica (nada de "tool", "MCP", "JSON" en pantalla).

## Criterio de aceptación
- Video corto o secuencia de capturas en ventana de escritorio: pedir por voz → cambia a Calendario → bloque aparece (`.team/capturas/T34-*.png`).
- Pruebas: `navigate` y saludo con contexto; `bash scripts/check.sh` verde.
## Entrega
PR + `.team/handoffs/T34-builder-conexiones.md`. QA (Haiku) + P2.

## Skills de diseño (D58, obligatorio)
**`impeccable` es la skill principal** para todo lo visual: arranca por ella (sistema, jerarquía, espaciado, color, tipografía, estados, auditoría final) y úsala para revisar el resultado antes de entregar. **`gsap`** y **`genjutsu`** son obligatorias para el movimiento, siempre subordinadas a lo que decida `impeccable`. Otras skills (p. ej. `ui-ux-pro-max`, `apple-design`) solo como apoyo. En el handoff, anota qué comandos o pasos de cada skill usaste. Claude: herramienta Skill. Codex/OpenCode: lee el `SKILL.md` de cada una (`~/.claude/skills/impeccable`, `~/.claude/skills/gsap`, `~/.claude/skills/genjutsu`, o tu copia en `~/.codex/skills` / `~/.agents/skills`).

## Referencia principal (D59)
**`.team/referencias/R-app-objetivo.png` es cómo debe quedar la app**; manda sobre las otras referencias cuando choquen. Rasgos a copiar: fondo casi negro y superficies un tono más claras con borde fino de 1 px, sin sombras ni brillos; esquinas pequeñas (nuestras 8/6 px); título de vista grande y sobrio ("Welcome back…") bajo una miga pequeña con ícono; fila de tarjetas de cifras (etiqueta pequeña gris, número grande blanco, ícono en un recuadro a la derecha); paneles con título a la izquierda y control pequeño a la derecha (filtro de fechas, buscar); listas en filas con fondo de superficie; tarjetas en rejilla con acciones de botón contorneado; barra lateral con grupos separados por líneas finas, ítem activo con fondo de superficie, carpetas con punto de color, tarjeta de plan abajo. Tipografía neutra, jerarquía por tamaño y gris, no por color. En claro, el mismo sistema invertido.
