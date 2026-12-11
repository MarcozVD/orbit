# huecos-r2 — Barrido tras los merges del jueves → huecos (solo `.team/`)

**Timebox:** 45 min · **Base:** `main` @ 6fe7bb9 (T5+H1, T13, T19, T20, #19 H18, #20 H5) + ramas abiertas #21 (T21) y las de T22/T23 cuando aparezcan.

## Cambios de rumbo que debes reflejar
- D43: Telegram NO es parte de Orbit (solo canal del equipo hacia la persona). H2 y todo hueco de Telegram: descartar o reescribir hacia T22 (avisos de escritorio).
- D46: secciones como antes, cada una tablero de cajas (T23, react-grid-layout sustituye a dockview); Chat como módulo; Configuración, Sobre mí, Cuenta.
- D47: la barra 14941 no tiene licencia (se reescribe).

## Hacer
1. Re-verificar los 🔴 de la ruta del video (H1, H5, H16, H2) contra main y cerrar los tapados con evidencia (`ruta:línea`, commit).
2. Barrer handoffs nuevos: T5, T13 (tejido), T19-qa, T20, T21, T2/H5, T8/H18, T5-seguridad, T9-seguridad (solo lo que no sea Telegram).
3. Nuevos huecos en la ruta del video con D43/D46: paso 4 sin notificación nativa hasta T22; paso 3 con el chat sin conectar en #21; dockview → react-grid-layout (lo que se pierde).
4. `.team/HUECOS.md` al día (Resumen y Prioridad) y handoff `.team/handoffs/huecos-r2.md` con la tabla 🔴 primero.
