# T34 — qa-demo — RECHAZADO

**Tiempo usado:** ~95 de 60 min (timebox excedido por compilación fría de Tauri en máquina cargada) · **Rama / commit:** `feat/t34-home-agent` @ `a66f418` (PR #39)

## Qué se hizo
- Copia temporal con worktree detached en `a66f418` (fuera del repo), `.env` copiado a la copia (no impreso), `git worktree` borrado después.
- `bash scripts/check.sh` → **EXIT 0, ✓ check passed** (build, tests Rust, clippy `-D warnings`, tipos sin drift, typecheck, lint, landing, tests JS).
- Revisión del diff (`git diff 358b349 a66f418`): `navigate` con Zod estricto y `mutates:false`; `item_id` solo se usa en `querySelector` con `CSS.escape`; sin `innerHTML`/`dangerouslySetInnerHTML`; `voiceLive.ts` y `useVoiceInput.ts` revisados.
- Levantado API demo (`orbit demo --ui`, puerto 8891, datos ficticios) y Vite en 5191 (puertos propios, no 1420 que estaba ocupado por otro proceso).

## Evidencia
- `bash scripts/check.sh` → `check passed`; `apps/desktop` tests → `# tests 118 / # pass 118 / # fail 0`.
- `GET /api/assistant/status` (token por cabecera) → `{"connected":true,"model":"openai/gpt-oss-120b"}` (clave real presente).
- Navegador (Chrome, `http://localhost:5191/`), POR REPRODUCCIÓN:
  - Con la API desconocida para el origen: pantalla «Orbit no está conectado» (esperado; CORS solo permite `http://localhost:1420`).
  - Tras permitir el origen **solo en mi copia temporal** (`UI_PORT` = 5191, `vite.config` puerto 5191; cambios no commiteados y descartados): la app no pinta (`#root` vacío), y la página deja de responder a inyección de script (`Script injection timed out after 5000ms`), en dos pestañas y tras recargar. Consola sin errores de React ni excepciones capturadas.

## Criterio de aceptación
- [ ] Inicio con saludo real, 2–3 acciones, escribir y hablar, claro y oscuro — NO EJECUTADO: la página se congela al conectar con la API (ver evidencia). Sin captura válida (las capturas salían en blanco o en «no conectado»).
- [ ] Cadena con clave real («aparta el jueves de 9 a 11…» → Calendario → bloque resaltado) — NO EJECUTADO: bloqueado por el congelamiento.
- [x] `navigate` `mutates:false` — POR LECTURA: `tools.ts` declara `mutates: false`; las herramientas de escritura siguen igual (no revisado en ejecución).
- [ ] Voz en vivo — NO EJECUTADO: sin micrófono en headless; POR LECTURA: el parcial se reemplaza por el final en `stop()` (`text` acumulado → `setPartial("")` → envío), aviso de privacidad no tocado en el diff.
- [ ] `prefers-reduced-motion` — POR LECTURA: `App.tsx` comprueba `matchMedia` antes de `gsap.fromTo`; no probado en ejecución.

## Hallazgos
1. **BLOQUEANTE (pendiente de confirmar en build sin parche):** la vista se congela tras conectar con la API. Reproducido 2 veces en Chrome con mi parche de CORS. Hipótesis a revisar: bucle de render o efecto en `Workspace`/`HomeView` (el efecto de `highlight` depende de `[highlight, section]` y `setSection`/`setHighlight` del bus; `HomeView` no revisado en detalle). **Acción para el builder:** reproducir sobre `localhost:1420` sin parche (`cargo run -p cli -- demo --ui`) y mirar si la vista Inicio pinta.
2. IMPORTANTE (POR LECTURA): `navigate` no comprueba que `space_id`/`project_id` existan en el store; un id inventado por el modelo manda a `space:<id>` sin validar y puede dejar un tablero vacío. Debe mostrar error o caer en Inicio.
3. IMPORTANTE (POR LECTURA): en `useVoiceInput`/`voiceLive`, un trozo que falla se descarta en silencio (`catch {}`): el texto final puede perder palabras sin aviso.
4. SUGERENCIA (POR LECTURA): `spoken` lo escribe el modelo (máx. 120) y se muestra en la línea de tiempo; conviene limitarlo a las frases del catálogo.

## Ruta de demo
- Pasos verificados: 0 de 4 de T34 en ejecución · Estado: **rojo** (Inicio no pinta con API conectada).

## Atajos tomados (del builder, revisados)
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Cadena del video | Navegación probada por bus, no con el modelo | Sin clave en su sesión | Grabar con clave real (ya presente en la mía; ver bloqueo) |
| Micrófono | Sin audio real | Headless | Probar en ventana Tauri |

## Preguntas abiertas
- ¿El congelamiento aparece en Tauri (WebView2) sin mi parche? Lo decide el builder al reproducir en 1420.

## Entorno
- Windows 11, Chrome (extensión), Node/pnpm, Rust (cargo) con build en frío; build = `a66f418`; API 8891 y Vite 5191 con parche temporal de puerto CORS en la copia temporal (no commiteado).

## Para huecos
- Validación de `space_id`/`project_id` en `navigate` (hallazgo 2).
- Pérdida silenciosa de trozos en voz en vivo (hallazgo 3).

## Limpieza
- Procesos detenidos por PID: API 8891 y Vite 5191 (los míos); el proceso del puerto 1420 es ajeno y no se tocó.
- Worktree `qa-t34` eliminado y podado; carpeta borrada. `orbit-wt/qa` (de otro agente) no tocado.
- Sin capturas válidas guardadas en `.team/capturas/`.
