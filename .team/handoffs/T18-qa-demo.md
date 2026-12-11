# T18 — qa-demo — APROBADO

**Tiempo usado:** ~35 min de 40 · **Rama / commit:** `feat/t18-notify` @ `6607ee6` (PR #13).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree único `orbit-wt/qa` (detached, D30), build fresco, target propio (C10) · navegador Chromium 1255 vía `playwright-core`.

## Qué se hizo

`check.sh` sobre el commit exacto y un **smoke de navegador real** con Playwright: arranca la app de verdad (`orbit demo --ui`, DB temporal, API en 49713, vite en 1420) e intercepta `GET /api/events` para inyectar eventos del bus, porque la rama todavía no tiene emisores con actor distinto de la persona. Revisión del diff contra L4/L2.1 y §2.

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **45 pruebas Rust, 0 fallos**, clippy `-D warnings` limpio, tipos TS al día, `pnpm typecheck`/`lint` OK, `pnpm test` **19/19** (shared 3 + desktop **16**, incluidas las nuevas de posición y mapeo). CI de #13 `check` = **pass** (1m32s).
- Smoke Playwright (`qa-t18-smoke.mjs`) sobre la app real servida en `http://localhost:1420` → **11/11 PASS**:
  - La app pinta contenido (593 caracteres, sin ventana en blanco) y monta la región `aria-live="polite"` (`data-testid="notice-live"`).
  - Evento con actor **persona** → **0 avisos**.
  - Evento `item.created` con actor **agente** estando en otra vista → **aviso Sileo** con título «Nuevo elemento de Hermes», descripción «Preparar memorial» y botón **Ver**.
  - Posición: `top-right` a **1440 px** (`x=1058,y=28`) y pasa a `bottom-right` a **1100 px** (`x=718,y=572`) al cambiar el ancho en vivo.
  - `aria-live` repite título y descripción: «Nuevo elemento de Hermes. Preparar memorial».
  - **0 errores de consola** durante el aviso.
- Por lectura: los nombres de evento vigilados (`item.created`, `block.scheduled`, `deadline.failed`, `question.received`, `run.started`, `run.finished`, `notice.sent`) coinciden con §2; `notice.sent` se lee de forma defensiva con la forma `Notice` de §11. `noticeFor` es puro y está probado sin navegador. `capabilities/default.json` añade solo `core:window:allow-show` (además de los ya presentes). Sin secretos, sin `exec`/`eval`/`innerHTML`.

## Criterio de aceptación

- [x] Evento de otro actor con la persona en otra vista → aviso Sileo en la posición del ancho; misma acción de la persona → no avisa (smoke 11/11).
- [x] Claro/oscuro: el tema del `<Toaster>` sigue el modo de Orbit (`dark`); `aria-live` presente; `bash scripts/check.sh` verde.
- [x] Capturas en `.team/capturas/T18-*.png` (ventana de escritorio, avisos a 1440 y 1100 px, claro/oscuro, error de JS forzado).
- [ ] `tauri dev` con arrastrar/minimizar/maximizar/**cerrar** con clic real — **NO EJECUTADO** por QA (necesita una ventana interactiva; no es reproducible en un arnés sin GUI). El builder lo verificó por WebView2/CDP y dejó su propio hueco: el **botón cerrar** no se reprodujo con ratón real, solo por IPC.
- [ ] Error de JS forzado → pantalla de error — **POR LECTURA** (`ErrorBoundary` raíz envuelve `<App/>`, muestra «Algo salió mal» + «Volver a cargar») y captura del builder; no lo forcé en mi arnés.

## Ruta de demo

- Paso 1 (la app abre) y los avisos de 3, 4 y 6 quedan **listos a nivel de mecanismo** (posición, actor, vista, `aria-live`, tema). Siguen **🔴** porque en esta rama `crates/api` no tiene emisores con actor distinto de la persona (el puente y los avisos de T13 viven en otras ramas); el aviso se probó inyectando el evento. Nada simulado en la app: el aviso es el componente real.

## Atajos tomados (obligatorio)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno distinto de los que el builder ya declaró | Los tres `HUECO:` del diff están marcados y afirmados en su handoff: `OrbitEvent` a mano, `notice.sent` defensivo, `ErrorBoundary` solo `console.error`; y el sondeo en navegador | — |

## Hallazgos

- **Sin BLOQUEANTE.**
- **IMPORTANTE (criterio, hueco del builder).** El **botón Cerrar** no está verificado con un clic real (solo por IPC): el builder lo dice en su handoff («un clic sintético no cerró, probablemente por foco»). El video no cierra la ventana, así que no frena la demo, pero la lista de criterios incluye «cierra». Recomendación: un clic real antes de grabar y, si falla, revisarlo.
- **IMPORTANTE (riesgo de demo, no del código).** Al preparar el smoke encontré un **vite colgado del worktree `orbit-wt/t4b-app` (pid 15676) ocupando el 1420**. Como `vite.config.ts` usa `strictPort: true`, `orbit demo --ui` **falla** hasta que se libera el puerto. Es un resto del entorno del builder (su handoff dice que lo paró). Lo detuve para poder correr el smoke; nadie más debería dejarlo abierto antes de grabar.
- **SUGERENCIA (§2 vs brief).** `notify/mapping.ts` vigila `question.created`, que **no existe en §2** (el contrato usa `question.received`); la rama `question.created` del `switch` queda muerta. El brief de T18 nombra `question.created`, así que es una divergencia brief/contrato que corrige el líder. Sin efecto en runtime.
- **SUGERENCIA.** En navegador `useOrbitEvents` entrega **todos** los eventos devueltos por el sondeo (sin filtrar por `WATCHED_EVENTS`), mientras que en Tauri sí filtra. Inocuo (`noticeFor` descarta los desconocidos), pero conviene unificar.
- **SUGERENCIA.** El `since` del sondeo usa el reloj local y compara ISO como cadena (`e.at > since`); si el reloj de la máquina fuera por delante de las marcas del store, podría saltarse eventos. Es la misma máquina, así que no se ve; anotado por si el reloj cambia.
- **SUGERENCIA (diseño, no toco por D32).** `notice.sent` con `kind: "deadline_soon"` se pinta como aviso `error` (rojo); un vencimiento próximo no es un error. Es decisión de diseño; lo dejo anotado.

## Preguntas abiertas

- Ninguna bloqueante.

## Limpieza

- Procesos del `demo --ui` (API/vite/esbuild) y el vite colgado de `t4b-app` detenidos; puertos 1420/1431/49713 libres; `apps/desktop/.env.local` retirado; DB y captura del arnés en `%TEMP%/orbit-qa-t18`; arnés fuera del repo (evita `pnpm lint`). `git status` del worktree limpio.
