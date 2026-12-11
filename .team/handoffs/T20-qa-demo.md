# T20 — qa-demo — APROBADO

**Tiempo usado:** ~35 min de 40 · **Rama / commit:** `feat/t20-agents-onboarding` @ `a3c0730` (PR #17; incluye el merge de `main` `67a72e6` = #16 y el commit propio de T20 `42083ee` + `4bf4327`).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree único `orbit-wt/qa` (detached `a3c0730`, D30), build fresco, target propio (C10) · navegador Chromium 1255 (`playwright-core`).

## Qué se hizo

`check.sh` sobre el commit exacto; revisión del diff propio frente a `main` (28 archivos, **solo** `apps/desktop` y `packages/ui`, **cero `crates/*`**): módulo Agentes, onboarding, ajustes de T19 y esquinas D37. Un **humo Playwright sobre la app real** (`orbit demo --ui`, DB temporal y `ORBIT_BRIDGE_DIR` apuntando a una **copia temporal de `.team/`** —127 archivos— para no tocar la real), que recorre onboarding → tablero → Agentes → oficio de nuevo → estudiante. Verificación de las capturas y de la ventana Tauri.

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **62 pruebas Rust, 0 fallos**, clippy `-D warnings` limpio, tipos TS al día, `pnpm lint` limpio, `pnpm test` **3/3 shared + 28/28 desktop** (incluidas las 6 nuevas: `agents.test.mjs` + `lib.test.mjs`). CI de #17 `check` = **SUCCESS**. PR **MERGEABLE**.
- **Humo Playwright sobre la app real → 18/18 PASS:**
  - **Sin perfil → onboarding:** aparece «¿A qué te dedicas?»; se ofrecen **solo los oficios disponibles** (`Abogado`, `Estudiante de ingeniería de sistemas`) y **se ocultan** `Contador` y `Médica` (H3/H4); hay campo de texto libre.
  - **Oficio desconocido:** «soy panadero» → **estado de error visible** («No encontré ese oficio entre los disponibles. Elige uno de la lista.»), sin pantalla en blanco y sin construir tablero.
  - **Texto libre arma el tablero:** «soy abogada litigante» → tablero del abogado con **5 módulos** (`agenda,detail,due,kanban,plan`) y **se arma módulo a módulo** (2 módulos a los ~250 ms, 5 al final; `prefers-reduced-motion` lo desactiva en el código). El tablero queda **guardado** (`orbit.board.profile:lawyer`).
  - **Módulo Agentes** (añadido por «+ módulo»): muestra **23 tareas reales** del puente agrupadas por estado y agente; **10 preguntas pendientes**; al **responder** una, el contador de pendientes baja (**10 → 9**) y la tarjeta pasa a **«Respondida»**; elegir una **tarea la abre en Detalle** (selección compartida, ítems fuera del perfil traídos por API).
  - **Volver a elegir oficio:** el menú de perfil ofrece «Elegir oficio de nuevo…»; reabre el onboarding; elegir **Estudiante** carga **su** tablero (`calendar,kanban,plan`).
  - **0 errores de consola** en toda la corrida.
- **Aislamiento:** la respuesta que escribí fue a la **copia temporal**; la **`.team/respuestas.md` real quedó intacta** (mtime 14:23, anterior a la corrida).
- **Capturas** `.team/capturas/T20-*.png`: las 8 existen y son reales (revisé `T20-onboarding.png` —onboarding con 2 oficios y texto libre—, `T20-agentes-claro.png` —módulo Agentes con preguntas pendientes y cajas de respuesta— y `T20-ventana-tauri-tablero.png` —**ventana Tauri real** con title bar, tableros y el módulo Agentes—). Ninguna en blanco.
- **Esquinas D37:** `--radius-frame/card/control = 8px`, `--radius-field = 6px`; `badge/input/select/textarea` usan `rounded-field`; Kanban con `flex-1` (columnas al ancho), sin título duplicado en el módulo (queda `sr-only`), estados vacíos compactos y filas/tarjetas más densas. Sin sombras/vidrio/degradados nuevos.

## Criterio de aceptación

- [x] El módulo Agentes muestra las tareas reales de `.team/` (copia temporal) con estado y agente; responder marca respondida (18/18).
- [x] Sin perfil → onboarding → abogado arma el tablero; estudiante carga el suyo (18/18).
- [x] Ajustes del punto 3 hechos; `check.sh` verde.
- [x] Capturas `.team/capturas/T20-*.png` (incluida la ventana Tauri) — verificadas.

## Seguridad y contratos (L4)

Solo UI; **cero `crates/*`**, sin deps nuevas, sin `dangerouslySetInnerHTML`/`eval`/`new Function`/`child_process`/`document.write` en el diff (grep limpio). Consume los contratos existentes sin inventar: `GET /api/items?project_id=`, `GET /api/runs`, `GET /api/questions`, `POST /api/questions/{id}/answer` (§3/§12), `GET /api/profiles`. El id del puente `project:orbit-team` coincide con `BRIDGE_PROJECT_ID` de `crates/store/src/bridge.rs`. Nada simulado en pantalla (los datos del puente son reales; el seed es el del demo).

## Hallazgos

- **Sin `BLOQUEANTE`.** Sin `IMPORTANTE`.
- **SUGERENCIA (marcado de atajos, H2).** Los 3 atajos están **declarados** en «Atajos tomados» (registrados → no bloquean), pero **no llevan la marca `HUECO:` en el código**: el sondeo de 10 s (`board/AgentsModule.tsx:12`, `POLL_MS`), el «sin tope de alto por tarjeta» y la coincidencia por palabras sin sinónimos (`lib/trade.ts`). H2 pide las dos cosas; conviene añadir el comentario o que `HUECOS.md` los registre como «marca HUECO: no».
- **SUGERENCIA (POR LECTURA).** En `Board.buildInView`, si el tablero por defecto de un perfil tuviera **0 módulos**, el `forEach` no corre y `loading` queda `true` (nunca guarda el layout). Hoy no es alcanzable (abogado=5, estudiante=3), pero un perfil sin módulos dejaría el tablero sin persistir.

## Ruta de demo

- **Paso 2 → 🟢** (onboarding que arma el tablero por oficio, verificado 18/18). Nota para el líder: el catálogo muestra **2 oficios** (abogado, estudiante); la narración de `DEMO.md` menciona «contador y médica», hoy ocultos por el brief.
- **Paso 6:** el **módulo Agentes ✅**; queda confirmar en pantalla el **aviso de escritorio de la pregunta** y la bandeja, así que el paso sigue 🟡.

## Limpieza

- Demo de prueba detenido; puertos 49730/1420 libres; `apps/desktop/.env.local` ausente; DB y copia temporal del puente en `%TEMP%/orbit-qa-t17`; arnés fuera del repo. `git status` del worktree de QA limpio.
