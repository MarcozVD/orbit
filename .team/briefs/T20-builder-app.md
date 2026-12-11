# T20 — Módulo Agentes + onboarding que arma el tablero + ajustes → builder-app (intento 1)

**Timebox:** 150 min
**Rama:** feat/t20-agents-onboarding · **Worktree:** el tuyo, `orbit-wt/t4b-app`: `git switch -c feat/t20-agents-onboarding feat/t19-board` (apilada; cuando #13 y #15 entren, `git merge origin/main`).
**Objetivo:** (1) el tablero de agentes del paso 6 como módulo; (2) el paso 2: elegir oficio y ver cómo Orbit arma el tablero; (3) los ajustes de distribución vistos en las capturas de T19.
**Paso de demo que habilita:** 2 y 6

## ENTRADAS
- `.team/CONTRATOS.md` §3 (`/api/runs`, `/api/questions`, `/api/questions/:id/answer`, `/api/profiles`, `/api/profiles/:id/apply`), §6 (puente), §12 (preguntas). T8 ya está en main.
- `.team/DEMO.md` pasos 2 y 6 · `docs/PERFILES.md` §1 (módulos compartidos) · D34–D36 (tablero y estilo).

## Hacer
1. **Módulo Agentes** (en el catálogo "+ módulo"): el proyecto `project:orbit-team` del puente con sus tareas por estado y agente, los runs recientes por agente (línea de tiempo) y las **preguntas** pendientes de los agentes con caja de respuesta (`POST /api/questions/:id/answer`); la pregunta respondida se ve como tal. Elegir una tarea la abre en Detalle (selección compartida).
2. **Onboarding** (primera vez o sin perfil), **con el diseño del Contact Card de 21st.dev** (id 5689, https://21st.dev/@shaban/components/contact-card; descárgalo hoy con `npx @21st-dev/cli@1.18.1 get 5689`, lo más nativo posible, ver T21 y D37): a la izquierda el título y qué hace Orbit; a la derecha el formulario "¿A qué te dedicas o qué estudias?". Pantalla limpia con el catálogo de oficios que existen en `/api/profiles` (hoy abogado y estudiante; los demás de PERFILES.md no se muestran hasta tener datos reales, H3/H4). Elegir uno (clic, o escribir "soy abogada litigante" con coincidencia simple por palabras, sin LLM) aplica el perfil y **el tablero se arma a la vista**: los módulos del tablero de inicio aparecen uno a uno (animación corta y sobria, 150–250 ms por módulo, sin animación con `prefers-reduced-motion`). Desde el perfil del riel se vuelve a elegir oficio.
3. **Ajustes de T19:** las columnas del Kanban se estiran al ancho del módulo; sin título duplicado dentro del módulo (la pestaña ya lo nombra: deja solo filtros y acciones); estados vacíos compactos; filas y tarjetas más densas.
4. Una pasada en la ventana Tauri real (T18 la dejó fiable): tablero + onboarding, con el tiempo de arranque medido.

**Esquinas (D37):** 8 px en botones, módulos y tarjetas; 6 px en campos y chips (reemplaza 3/2 px).

## NO hacer
- Tocar `crates/*`. Inventar oficios o datos. Dependencias nuevas.

## Criterio de aceptación
- [ ] El módulo Agentes muestra las tareas reales de `.team/` (en pruebas, una copia temporal) con estado y agente; responder una pregunta la marca respondida.
- [ ] Sin perfil → onboarding → elegir abogado → el tablero se arma; cambiar a estudiante → su tablero.
- [ ] Ajustes del punto 3 hechos; `bash scripts/check.sh` verde.
- [ ] Capturas `.team/capturas/T20-*.png`: onboarding, tablero armándose, Agentes en claro y oscuro, ventana Tauri.

## Entrega
PR en borrador hasta HECHO + `.team/handoffs/T20-builder-app.md`.
