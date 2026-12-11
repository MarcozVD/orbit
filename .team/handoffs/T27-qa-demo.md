# T27 — qa-demo — APROBADO

**Tiempo usado:** ~35 min · **Commit:** `feat/t27-design` @ `7274725` (PR #32) · build fresco y ventana Tauri real en `orbit-wt/qa` (fuera del repo), puertos 4601/8801/9223, base temporal `qa-t27.sqlite` con `orbit seed`.

## Qué se hizo

`bash scripts/check.sh` sobre `7274725`, revisión del diff completo, y **recorrido en la ventana de escritorio** de todo lo que pide el criterio: tokens Sky, Geist sin red, AA medido sobre el DOM renderizado (Hoy por módulo, Calendario, Configuración, Agentes, Sobre mí y las dos formas de chat) en claro y oscuro, y regresiones (onboarding, cambio de oficio, chat, Agentes, temblor a 1280×800 y 1920).

## Evidencia

- `bash scripts/check.sh` @ `7274725` → **exit 0**: Rust 98 passed / 3 ignored, clippy `-D warnings`, gen-types sin drift, typecheck, lint, **desktop 92/92** (incluye las 5 nuevas de `test/design.test.mjs`). El primer intento murió con `rustc` exit 143 (otro build concurrente en la máquina); la repetición en limpio con `CARGO_BUILD_JOBS=4` dio verde. No es hallazgo.
- **Ventana Tauri real**, harness `t27-qa2.mjs` → **22/22 PASS**:
  - Onboarding con «Abogado» y «Estudiante de ingeniería de sistemas» (en este commit, que aún no trae #30, el catálogo tiene 2 oficios; tras el merge con `main` son 4 — ver «Merge»).
  - `document.fonts.check("14px Geist")` y `("14px 'Geist Mono'")` **true**; `body` computa `Geist, ui-sans-serif…`; **0 peticiones externas** (las únicas no locales son `ipc.localhost`, el IPC interno de Tauri, no red).
  - AA medido sobre el DOM (texto propio, fondo resuelto subiendo por los ancestros, tamaño/peso para el umbral 3:1/4,5:1): **Hoy claro por módulo** Plan 5,08 · Vence pronto 4,76 · Agenda 5,08 · Chat 5,08; **Calendario** 4,76; **Configuración** 5,41; **Agentes** 5,08; **Sobre mí** 5,41; **chat flotante (Ctrl+J)** 5,08; **Hoy oscuro** 5,62; **Configuración oscuro** 6,15. Cero fallos.
  - El chat embebido ya **no toma el foco** al montar (6 muestras, `scrollTop 0`, `activeElement BODY`) y **sí** lo toma al hacer clic (arreglo de `ea0ea31`, criterio 3).
  - 1920: rejilla activa (`grid: true`) y `scrollTop 0` estable en 5 muestras; a 1280×800 el tablero sale apilado por la regresión conocida de #24 (abajo), sin salto ni desborde lateral (`scrollWidth 1280`).
  - Cambio de oficio desde **Sobre mí → «Cambiar de oficio»**: reabre el onboarding y «Estudiante» rearma el tablero (Plan, Vence pronto, taller de Cálculo, entrega de Software, Agenda · parciales) **sin errores de consola ni 4xx/5xx**.
- Revisión de diff: el cambio neto contra `8b926e7` son **4 archivos** (`packages/ui/src/styles.css` una línea, `packages/ui/src/assistant/animated-ai-chat.tsx` el foco, `apps/desktop/test/design.test.mjs` nuevo, `apps/desktop/CREDITS.md` nuevo). Sin secretos, sin red, sin entradas nuevas, sin contratos tocados, **sin pruebas borradas ni debilitadas** (las 5 nuevas se suman; las demás siguen pasando). `design.test.mjs` valida anclas de la paleta, 15 pares de texto en claro/oscuro, «sin hex sueltos fuera de `styles.css`» y que Geist/Geist Mono son las fuentes; el escaneo de hex lo comprobé aparte con `grep` sobre `apps/desktop/src` y `packages/ui/src`: **0 hex**.
- **El arreglo de contraste es real**: `--accent-soft` oscuro `#1f2a4a → #172033` lleva `accent` sobre `accent-soft` de **3,96 → 4,56**. Eso cierra el hallazgo heredado de T23/T26a («Ver cálculo» en oscuro 3,96) en cuanto #32 entre a `main`; el botón no existe en este commit (llega con #27/T26), así que lo dejo para re-medir en T29.

## Criterio de aceptación

- [x] Paleta Sky como tokens (un solo lugar) y Geist sin red — test nuevo + medición en la ventana.
- [x] AA: la prueba nueva pasa y **lo visible** en Hoy (todos sus módulos), Calendario, Configuración y chat lo cumple, en claro y oscuro.
- [x] Sin regresiones: onboarding, cambio de oficio, chat (foco), Agentes; sin temblor a 1920; a 1280×800 sin salto (el apilado es de #24).
- [x] `bash scripts/check.sh` exit 0.

## Merge

- El PR está basado en `8b926e7`, por detrás de `main` `358b349` (que ya tiene #30/#27). **Merge normal: sin conflictos** — el diff neto contra la base común son 4 archivos que `main` no toca.
- **Si el integrador hace cherry-pick del commit suelto, conflicta** (`modules.tsx`, `CREDITS.md`, `design.test.mjs`): el commit incluye el recorte intermedio de D56. Recomendación: **merge**, no cherry-pick.
- Verifiqué el resultado del merge sobre el árbol de `358b349`: copié la prueba al árbol de `main` y **pasa 4/5** solo por el `accent-soft` viejo; con la línea del PR aplicada **pasa 5/5**, y el escaneo de hex sigue limpio con los archivos de T26. Sin cambios posteriores en el árbol.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno en el PR. | El builder declara su único NO EJECUTADO (capturas en ventana); yo las hice. | — |

Atajos propios de QA (no del builder): el harness vive fuera del repo (`%TEMP%/opencode/qa-t26/`); excluí `ipc.localhost` del detector de red (es el IPC de Tauri, no una petición externa) y corregí dos aserciones mías (el catálogo de este commit tiene 2 oficios, no 4; y el chat se mide con su caja desplazada a la vista).

## Preguntas abiertas

- Ninguna para el líder. Si el integrador prefiere rebase, avisad y lo re-verifico en 5 minutos.

## Para huecos (no bloqueante)

1. **`core.accent-foreground` sobre `accent` en oscuro** = `#0d1226` sobre `#5b83eb` (texto oscuro en botón claro): el test cubre el par y pasa; solo anoto que el botón primario oscuro es claro, por si el jurado lo lee como «invertido».
2. **Sigue la regresión de #24 a 1280×800**: el tablero sale apilado en una columna (contenedor 990 px < `NARROW_PX 1024`). No la introduce #32 y ya está escalada en `canal.md` (03:58). La ventana por defecto de Tauri es justo 1280×800, así que afecta a cómo se ve el paso 2 si se graba sin maximizar.
3. `apps/desktop/CREDITS.md` cita «Thinking Orbs» y `packages/ui/CREDITS.md` los componentes de 21st.dev; comprobado que `thinking-orbs` se usa de verdad (`AssistantLauncher.tsx:39`) y que Geist tiene licencia OFL. Sin acción.
4. El hint de horas de silencio de #35 dice «se guarda en este equipo» aunque vive en la tabla `settings` del núcleo (ya reportado por la ronda de Haiku, no es de #32).

## Limpieza

- App de escritorio (identificador propio `app.orbit.qa.t27`), Vite 4601 y CDP 9223 detenidos al cerrar; base temporal y `bridge27/` propios. `git status` del worktree solo con logs de QA sin seguimiento; nada del árbol del builder tocado.
