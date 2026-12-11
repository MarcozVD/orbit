# T19 — qa-demo — APROBADO

**Tiempo usado:** ~40 min de 40 · **Rama / commit:** `feat/t19-board` @ `77ccb7a` (PR #16).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree único `orbit-wt/qa` (detached, D30), build fresco, target propio (C10) · navegador Chromium 1255 (`playwright-core`) · ventana real Tauri/WebView2.

## Qué se hizo

`check.sh` sobre el commit exacto; un **humo de navegador real** con Playwright sobre `orbit demo --ui` (tablero, catálogo, persistencia, reinicio, selección, cambio de perfil, estrecho); y **una apertura de la ventana Tauri real** (hueco H16) con captura de la ventana. Revisión del diff frente a L4/L2.1 y §2 (radios, sombras/vidrio/degradados, contratos de eventos).

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **45 pruebas Rust, 0 fallos**, clippy `-D warnings` limpio, tipos TS al día, `pnpm typecheck`/`lint` OK, `pnpm test` **26/26** (shared 3 + desktop 23, incluidas las nuevas de tableros de inicio, guardar/restaurar, JSON corrupto, ids únicos y claves de vista). CI de #16 `check` = **pass** (1m34s).
- **Humo Playwright sobre la app real (`orbit demo --ui`, API 49715, vite 1420) → 21/21 PASS:**
  - El tablero pinta (688 caracteres, sin ventana en blanco) y el **riel** (`aside[aria-label="Orbit"]`) está montado; el tablero de inicio del abogado abre con **due,plan,agenda,kanban,detail**.
  - **Estilo sólido:** ningún radio entre 4 px y un círculo; **0 sombras**, **0 `backdrop-filter`**, **0 `background-image`** dentro del tablero.
  - **Catálogo ``+ módulo``** añade Calendario (5→6) y el módulo queda abierto.
  - **Persistencia por perfil:** clave `orbit.board.profile:lawyer`; **recargar restaura** (6→6).
  - **Restablecer tablero** vuelve al de inicio (6→5).
  - **Selección compartida:** clic en «Revisar expediente — López vs. Rivas» → abre **Detalle** con ese ítem y **el Calendario lo marca** (`orbit-ev-selected`, marked=1).
  - **Alternativa a arrastrar (menú):** el menú «⋯» del módulo ofrece destinos de mover y «Cerrar módulo» (13 ítems); **mover por menú cambia el tablero guardado**.
  - **Cambio de perfil:** a «Estudiante de ingeniería de sistemas» carga **su** tablero (calendar,kanban,plan).
  - **Anchura estrecha (900 px):** los módulos pasan a **1 grupo/pestañas**. **0 errores de consola**.
- **Ventana Tauri real (H16).** `orbit demo` (→ `pnpm --filter desktop tauri dev`, WebView2): la API escuchó en `http://127.0.0.1:49716` (~10 s en caliente); la ventana titulada **Orbit** aparece y **renderiza el tablero de inicio del abogado** con los datos del seed (Vence pronto + Plan + Agenda arriba, Procesos kanban + Detalle abajo, barra del asistente). Captura: `%TEMP%/orbit-qa-t19-tauri/tauri-window-top.png`. Sin marco blanco ni pantalla en blanco.

## Criterio de aceptación

- [x] Menú/teclado dividen/mueven (verificado: el menú ofrece destinos y «Cerrar», y mover cambia el tablero guardado); **recargar restaura**; **cambiar de perfil carga la suya**. Arrastrar con el ratón en sí: NO EJECUTADO por QA (lo cubre dockview; el builder lo anotó).
- [x] Elegir en Kanban abre **Detalle** y marca en **Calendario** (21/21).
- [~] Lo de T4b sigue funcionando: verificado **selección, calendario, cambio de perfil y persistencia**; «crear/mover y persistir» y «cálculo» **POR LECTURA** + capturas del builder (vistas y capa de datos reutilizadas de T4b; no volví a ejercer crear/mover).
- [x] Radios ≤3 px salvo avatares/puntos; sin sombras, vidrio ni degradados (auditoría 0 violaciones).
- [x] Pruebas de guardar/restaurar, tableros de inicio y selección compartida (`board.test.mjs`); `check.sh` verde.
- [x] Capturas `.team/capturas/T19-*.png` (10: abogado/estudiante × claro/oscuro × 1280/1920, kanban-calendario, estrecho-900).

## Ruta de demo

- Pasos 2–6 (parte de interfaz): el **tablero de módulos** funciona **sin nada simulado** (datos del seed) en navegador y en la ventana real; sigue **🔴** en `DEMO.md` solo porque los pasos dependen de piezas aún sin entrar (asistente T5, calendario T7, Telegram T9, agentes T20). El andamiaje visual del paso 2–6 queda listo.

## Atajos tomados (no son fallos)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `board/modules.tsx` Calculadora | `co-judicial` fijo; reglas por id del perfil | no hay endpoint que liste reglas con nombre | endpoint de reglas |
| Narrow (<1024) | pestañas fusionando grupos de dockview | `<1024` no tiene diseño propio | diseño de móvil |
| `ui/src/types.ts` | `TodayData`/`ScreenState` sin uso | no tocar más de lo pedido | borrar |

## Hallazgos

- **Sin BLOQUEANTE.**
- **IMPORTANTE (integración, no del código).** La rama está **detrás de `main`**: `main` ya incluye `#13` (T18), `#10` (T8) y `#12` (T13, teñido) — `3b100df` —, y `#16` sale de `6607ee6` (T18) sin ese tejido. `#16` es `MERGEABLE/CLEAN` y CI pass, así que el merge es mecánico, pero **al fusionar hay que tejer para no perder T8/T13** (el integrador ya lo sabe; sin efecto en los criterios de T19, que son de UI).
- **SUGERENCIA (§2 vs brief, persiste de T18).** `notify/mapping.ts` vigila `question.created`, que **no está en §2** (el contrato usa `question.received`): rama muerta. Lo corrige el líder (brief o §2).
- **SUGERENCIA (brief §2 vs realidad).** El brief del riel menciona «abajo avisos, modo claro/oscuro y perfil», pero el riel trae tablero, «+ módulo», «Restablecer», tema y perfil; **el botón de avisos no está** (el brief §3 dice que Avisos entra en T19b con T13, ya en main). Confirmar con el líder qué toca en T19b.
- **SUGERENCIA.** `bg-surface-2` se usa en la barra del asistente y los paneles, pero conviene confirmar que el token existe en el tema (no rompe; el estilo se ve correcto en la captura).
- **Nota (no hallazgo).** El criterio «arrastrar con el ratón» del builder sigue NO EJECUTADO; el equivalente por menú/teclado sí funciona y el resultado (grupos) se verificó. No frena.

## Preguntas abiertas

- Ninguna bloqueante.

## Limpieza

- `demo --ui`, `tauri dev`, vite, esbuild y `orbit-desktop.exe` detenidos; puertos 1420/1431/49715/49716/8765 libres; `apps/desktop/.env.local` retirado; DB temporal en `%TEMP%/orbit-qa-t19`; captura de la ventana en `%TEMP%/orbit-qa-t19-tauri`; arneses **fuera del repo** (`%TEMP%/qa-t19`). `git status` del worktree limpio.
