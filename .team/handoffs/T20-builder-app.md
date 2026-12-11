# T20 — builder-app — HECHO

**Tiempo usado:** ~110 de 150 min · **Rama / commit:** feat/t20-agents-onboarding (sale de feat/t19-board: incluye los commits de T19 hasta que #16 entre a main; después `git merge origin/main`)

## Qué se hizo
- **Módulo Agentes** (en «+ módulo»): preguntas de los agentes con caja de respuesta y botones de opciones (`POST /api/questions/:id/answer`; la respondida pasa a «Respondida»), tareas del proyecto `project:orbit-team` agrupadas por estado con su agente, y trabajo reciente por agente (runs con estado, avance y última línea de log). Elegir una tarea la abre en Detalle (selección compartida); Detalle trae por API los elementos que no son del perfil.
- **Onboarding** (sin perfil guardado, o «Elegir oficio de nuevo…» en el menú de perfil): solo los oficios disponibles de `/api/profiles` (hoy abogado y estudiante). Clic o texto libre («soy abogada litigante») con coincidencia por palabras sin LLM (`lib/trade.ts`). Al elegir, los módulos del tablero aparecen uno a uno cada 220 ms con un fundido de 180 ms; con `prefers-reduced-motion` aparecen de golpe.
- **Ajustes de T19:** columnas del Kanban se estiran al ancho del módulo; sin título repetido dentro del módulo (solo filtros y acciones; el título queda para lector de pantalla); estados vacíos compactos; tarjetas, filas y paneles más densos.
- Corregido: plural «actuaciónes» → «actuaciones».
## Evidencia
- `bash scripts/check.sh` → verde. `pnpm --filter desktop test` → 28 pruebas (agrupar tareas, runs por agente, orden de preguntas, coincidencia de oficio, y las anteriores).
- Navegador contra `pnpm demo --ui` con `ORBIT_BRIDGE_DIR` apuntando a una **copia temporal** de `.team/`: 21 tareas reales, 9 preguntas pendientes; responder una la marca respondida (9→8 pendientes) y aparece en el `respuestas.md` de la copia. Sin perfil → onboarding → texto «soy panadero» da error, «soy abogada litigante» arma el tablero (3 módulos a los 650 ms, 5 al final); «Elegir oficio» → Estudiante carga Entregas | Calendario | Plan. 0 errores de consola.
- Ventana Tauri real (`pnpm --filter desktop tauri dev`, WebView2): ventana visible a los **7,2 s** del comando con la compilación ya hecha (T18: 73 s en frío); onboarding y tablero con Agentes capturados. Los datos de esa ventana son los de su propia base (vacía, sin seed) más los del puente.
- Capturas: `.team/capturas/T20-{onboarding,tablero-armandose,abogado-tablero-claro,agentes-claro,agentes-oscuro,estudiante-tablero-claro,ventana-tauri-onboarding,ventana-tauri-tablero}.png`.
## Criterio de aceptación
- [x] Agentes muestra tareas reales de `.team/` (copia temporal) con estado y agente; responder marca respondida
- [x] Sin perfil → onboarding → abogado arma el tablero; estudiante carga el suyo
- [x] Ajustes del punto 3; check.sh verde
- [x] Capturas, incluida la ventana Tauri
## Ruta de demo
- Pasos 2 y 6 verificados en navegador y en la ventana Tauri; verde.
## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `Agentes` | sondeo cada 10 s, no eventos en vivo | el módulo no escucha `run.*`/`question.*` aún | engancharlo al bus como las notificaciones |
| `Agentes` | sin límite de alto por tarjeta: con muchas preguntas la lista es larga | no se pidió | colapsar las respondidas |
| `lib/trade.ts` | coincidencia solo contra el nombre del perfil | sin sinónimos en `Profile` | campo de sinónimos en los datos del perfil |
## Preguntas abiertas / avisos al líder
- **Cupo de 21st.dev gastado antes de tu mensaje de cambio:** descargué `get 143` (Button, Origin UI) y `get 167` (Input, Origin UI) —MIT, `Copyright (c) 2025 coss.com and Origin UI`, verificado en el LICENSE del repo— justo antes de recibir «no descargues». **No usé nada de ese código** (no está en el repo; borré los archivos descargados) y no escribí `CREDITS.md`. Las 2 descargas de hoy quedan consumidas.
- Observé que Playwright al conectarse por CDP a la ventana Tauri llegó a minimizarla; solo afecta a las pruebas, no a la app.
## Limpieza
- `tauri dev`, vite, `orbit demo` y WebView2 (9222) detenidos; `.env.local` borrado; la copia temporal de `.team/` está en el scratchpad, no en el repo.
