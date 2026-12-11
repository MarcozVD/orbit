# T21 — builder-app — HECHO PARCIAL (falta la animación de 1075)

**Rama / commit:** feat/t21-style (PR #21 en borrador, apilado sobre feat/t20-agents-onboarding / #17)

## Qué se hizo
- **Botón:** el Get Started Button de 21st.dev tal como viene (texto copiado por el líder, D45) en `@orbit/ui` (`get-started-button.tsx`); solo tokens y tamaños. Se usa en los «Nuevo» y en «Armar mi tablero». El botón base tiene variante grafito (`default`) y azul (`accent`).
- **Barra lateral (código propio, D47):** el Dashboard Sidebar 14941 se retiró por licencia «unknown»; `@orbit/ui/shell/sidebar-nav.tsx` es código nuestro con el mismo aspecto, sin nada de terceros. Estructura (selector arriba, grupos con hijos, atajos, insignia, ítems inferiores). Los datos mock pasaron a props: selector = perfil activo («Perfil activo» donde decía «Pro Plan», «Elegir oficio de nuevo…» donde decía «Create Workspace»); Hoy y Bandeja (con contador), TABLEROS, AGENTES; abajo «Agregar módulo» (los módulos como hijos), «Restablecer tablero» y modo claro/oscuro. Barra de contenido con botón de plegar y ruta Oficio / Tablero. Se pliega entera (como la referencia); el plegado a íconos con apertura al pasar el ratón llega con 1075.
- **Asistente:** vuelve el **orbe flotante** (`thinking-orbs`, abajo a la derecha, se anima mientras piensa) que abre el **Animated AI Chat** (1904, jatin-yadav05) como capa centrada: «¿En qué te ayudo hoy?», paleta con `/`, atajos de Orbit (Marcar en el calendario, Crear flujo de trabajo, Pendientes, Prompts guardados, Calcular término), ⌘ de comandos, adjuntar (selector real de archivos) y micrófono. Ctrl/⌘+J abre y cierra, Esc cierra, el orbe es un botón con foco. Conectado a `useAssistantRun` (T5): envía, muestra los pasos y la respuesta; sin modelo configurado muestra el error del núcleo. Se retiró la barra fija de abajo.
- **Esquinas D37:** 8 px botones, módulos y tarjetas; 6 px campos y chips (`--radius-field`).
- `CREDITS.md` con los tres componentes.
## Evidencia
- `bash scripts/check.sh` → verde.
- Navegador contra `pnpm demo --ui`: barra abierta/plegada, selector de oficio (cambiar a Estudiante carga su tablero), «Agregar módulo» añade el módulo, orbe abre el chat, `/c` abre la paleta, Esc cierra, Ctrl+J abre y cierra; 0 errores de consola.
- Capturas `.team/capturas/T21-*.png`: barra abierta/plegada (claro y oscuro), selector de oficio, orbe, chat abierto y con comandos (claro y oscuro), botón en reposo y con el ratón encima.
## Criterio de aceptación
- [x] Barra lateral, botón y chat con orbe como las referencias, claro y oscuro; esquinas 8/6 px
- [x] Atajos de Orbit en el chat; el orbe abre y cierra el chat (también por teclado)
- [x] `CREDITS.md`; check.sh verde
- [x] Capturas
- [ ] Animación de plegado/hover de la barra (1075) — NO EJECUTADO: llega el viernes con el cupo.
- [ ] Contraste AA medido con herramienta — NO EJECUTADO: se usaron los tokens de T19; no medí con un verificador.
## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Chat | adjuntos y micrófono sin efecto (solo nombres de archivo / interruptor) | dependen de T5 y de Whisper | T5 |
| Chat | sin blur, halos ni degradados que traía la referencia | D34/D37 («más serio») | — |
| Barra | sin «Buscar» ni «Ajustes» | no hacen nada todavía | cuando existan |
## Dependencias nuevas (en `@orbit/ui`)
- `motion` (aprobada) en lugar de `framer-motion`; `thinking-orbs` (vuelve, D37).
## Preguntas abiertas
- Para el viernes: 1075 (animación de la barra) y el Contact Card (5689) de T20.
## Limpieza
- `demo --ui` y vite detenidos; `.env.local` borrado; descarga temporal de 14941 borrada.
