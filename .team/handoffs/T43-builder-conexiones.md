# T43 — builder-conexiones — HECHO

**Tiempo usado:** ~95 de 100 min · **Rama / commit:** `feat/t43-byo-llm` @ `6a785a7` · **PR #45** (apilado sobre `feat/t41-dictate-talk`, PR #44, que a su vez va sobre `fix/t37-token-budget-r2`, PR #43: fusionar #43 y luego #44).

**Base:** `feat/t41-dictate-talk` @ `cb4ace6` (la pantalla usa `rateLimit.ts` de T41 para pasarle los límites a la cola).

## Qué se hizo

1. **Configuración > Asistente** (`apps/desktop/src/assistant/AssistantSettings.tsx`, montada desde `PageViews.tsx` en lugar del card viejo):
   - Tres familias: **Groq**, **compatible con OpenAI** (OpenRouter, LM Studio, vLLM…) y **Anthropic**. Al cambiar de familia, la pantalla propone endpoint y modelo de arranque; todo se puede editar.
   - Campos: endpoint, modelo de chat, modelo de respaldo (opcional), peticiones/min y tokens/min (los usa la cola de T41), y estado de herramientas/voz en llano.
   - **Clave**: se guarda aparte; la UI solo muestra «····`últimos 4`». Hay «Guardar clave» y «Olvidar clave»; nunca se rellena el campo con la clave guardada.
   - Estados de carga, error («No pude cargar la configuración») y vacío («Sin clave»). Nada técnico en la ruta principal: «Conectado», «Probar conexión», «Sin clave».
2. **Probar conexión** (`POST /api/assistant/test`): guarda primero el formulario y después prueba, así lo probado es lo que se usará. Respuesta en llano: «Conectado: `<modelo>`» o el motivo (clave rechazada, sin red, endpoint no seguro). Además lanza una sonda con una herramienta trivial para saber si el modelo las acepta (D64).
3. **Aviso sin herramientas** (`AssistantHost.tsx` + `HomeView.tsx`): si el modelo conectado no acepta herramientas, Inicio muestra un aviso no bloqueante («puedo conversar y responder, pero no crear ni mover cosas por ti»). Si el proveedor no transcribe (Anthropic, sin Whisper), se desactiva el dictado y se explica («escribe tu petición en el cuadro de texto»).
4. **Rust** (`crates/llm`):
   - `config.rs` (nuevo): `ProviderKind`, `Limits`, `ProviderConfig`, carga/guardado atómico en `%APPDATA%\orbit\llm.json` u `ORBIT_LLM_CONFIG`, validación de HTTPS con loopback permitido para pruebas, defaults por familia; 9 tests.
   - `anthropic.rs` (nuevo): adaptador de la Messages API (system + turnos, tools bidireccionales, 429 con reintento); 6 tests.
   - `secrets.rs`: clave por proveedor (`orbit/<kind>_api_key`) con `key_hint` («····1234»); `.env` solo en debug.
   - `routes.rs`: `GET/PUT /api/assistant/config`, `POST/DELETE /api/assistant/key`, `POST /api/assistant/test`; `status` devuelve familia, límites, `tool_calls`, `transcribes` y `key_hint`. `ConfigBody` con `deny_unknown_fields`; la clave no viaja en el cuerpo de la config.
   - `lib.rs`: `LlmState` con `RwLock<Settings>`, `apply`, `save_key`/`forget_key`, `set_tool_calls`, `provider_for` (reconstruye el proveedor cuando cambia la config).
5. **Límites a la cola de T41** (`useAssistantRun.ts` → `rateLimit.ts`): `createRateLimitedProvider` acepta `limits`; `AssistantHost` los toma del `status`. Sin configurar, se mantienen los medidos de Groq.

## Evidencia

- `cargo test -p llm` → **35 lib + 15 router** (5 nuevos en `crates/llm/tests/router.rs`: ida y vuelta de config sin clave, HTTP plano a host ajeno rechazado, proveedor desconocido, clave en blanco, status con límites).
- `cargo clippy -p llm --all-targets -- -D warnings` → verde. `cargo check --workspace` → verde.
- `cargo fmt -p llm -- --check` → verde (solo formateé `crates/llm`; los diffs de `crates/api` y `crates/core` son preexistentes y ajenos).
- `pnpm --filter desktop typecheck` → 0 errores.
- `pnpm --filter desktop test` → **188/188** (`assistantSettings.test.mjs` +5: parseo de config, campos desconocidos rechazados, clave ausente en el cuerpo, hint de cuatro dígitos).
- `& 'C:\Program Files\Git\bin\bash.exe' scripts/check.sh` → **check passed** (Rust, shared, deska, desktop 188; clippy, tipos, typecheck y lint verdes).
- Demo real en Chromium (vite 1420 + API 8776, DB temporal, `ORBIT_LLM_CONFIG` temporal) contra un **proveedor falso OpenAI-compatible local** en `127.0.0.1:8788` (sin red externa, sin credenciales reales):
  - `T43-asistente.png`: pantalla con proveedor Groq por defecto y estado «Sin clave».
  - `T43-compatible.png`: familia compatible con OpenAI con endpoint y modelo propios.
  - `T43-probar.png`: «Conectado: tool-happy» tras guardar la clave y probar.
  - `T43-sin-herramientas.png`: modelo `no-tools` → «Conectado: no-tools», con el aviso de que no acepta herramientas.
  - `T43-aviso-inicio.png`: Inicio con el aviso no bloqueante.
  - `T43-sin-clave.png`: «Olvidar clave» deja «Sin clave».
  - Clave de prueba `sk-demo-NOT-A-REAL-KEY-4321`: el script **comprueba que no aparece en el contenido de la página**, y un barrido de los logs de la demo no la encuentra. Al terminar se borró del keychain (`POST /api/assistant/key` DELETE + `cmdkey /delete`), `llm.json` y la SQLite temporal se eliminaron.

## Criterio de aceptación

- [x] Elegir proveedor (Groq / compatible con OpenAI / Anthropic) y guardarlo — `T43-asistente.png`, `T43-compatible.png`, tests de `config.rs`.
- [x] Probar conexión con mensaje claro; probar guarda antes — `T43-probar.png`, `assistantSettings.test.mjs`.
- [x] Clave solo en almacén seguro; últimos 4 en la UI; nunca en SQLite, logs ni capturas — `secrets.rs`, `key_hint`, aserción de Playwright y barrido de logs.
- [x] Detección de tool calls con aviso en llano — `routes.rs::test`, `T43-sin-herramientas.png`, `T43-aviso-inicio.png`.
- [x] Límites configurables usados por la cola de T41 — `useAssistantRun.ts` + `rateLimit.ts`, test de status con límites.
- [x] Lenguaje no técnico — textos de `i18n.ts` (`settings.assistant.*`) y avisos de Inicio.
- [x] Pruebas con proveedor falso local, clave inválida, sin red y sin filtrar la clave — proveedor falso local (demo), `router.rs` (clave en blanco, host no seguro), prueba de UI con clave inválida (`assistantTest` devuelve error en llano), y aserción de no filtración.
- [ ] Capturas en **ventana Tauri** — NO EJECUTADO: son de Chromium sobre el mismo front (vite); el componente es el mismo que monta el webview. Pendiente de la pasada de QA.

## Ruta de demo

- **Paso 5** (conectar un modelo) ya se hace desde Configuración > Asistente: elegir familia, pegar la clave, «Guardar clave», «Probar conexión». Verificado de punta a punta contra el proveedor falso.
- **Paso 3/6** (pedido con acciones): con un modelo que acepta herramientas usa el camino de siempre; con uno que no, Inicio lo avisa y no falla a mitad.
- Estado: verde en navegador con proveedor local; falta la pasada en la app de escritorio y la validación con una clave real de cada familia (no se usaron claves reales aquí).

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `AssistantSettings.tsx` `SUGGESTIONS` | Endpoint y modelo de arranque duplicados en TS (marcado `HUECO:`) | No hay endpoint que devuelva los defaults; la validación real está en `crates/llm/src/config.rs` | Añadir `GET /api/assistant/providers` o generar la tabla desde Rust |
| `routes.rs::test` | Soporte de herramientas inferido del estado de la sonda (400/422 = no) | Una llamada real de herramienta costaría otra ronda y podría escribir | Round-trip real con una herramienta de solo lectura |
| Demo T43 | Proveedor falso local en `127.0.0.1:8788`, no Groq/OpenAI/Anthropic reales | No se usan claves reales ni red externa en la demo; el adaptador Anthropic solo se probó con JSON simulado | Repetir «Probar conexión» con una clave real de cada familia |
| `anthropic.rs` | Adaptador probado solo con cuerpos simulados; `transcribes: false` (sin Whisper) | Anthropic no ofrece transcripción; no había clave real | Probar contra la Messages API real y decidir si el dictado usa otro proveedor |
| Capturas `T43-*` | Chromium (vite), no la ventana Tauri | Mismo front, evita compilar Tauri y el conflicto con la instancia de QA | Relanzar la app de escritorio sobre la rama y repetir las 6 capturas |

## Preguntas abiertas

- `crates/llm` sigue a nombre de builder-nucleo (ESCALA abierta en `.team/canal.md` desde T37/T41). T43 añade ~1.400 líneas ahí; si el líder prefiere, builder-nucleo revisa `config.rs`/`anthropic.rs`.
- **P2 (seguridad) pendiente**: manejo de clave (keychain, hint, borrado), validación de URL y que la clave no viaje en config ni en logs. El proveedor falso no usa secretos reales.

## Limpieza

- API 8776, vite 1420 y proveedor falso 8788 detenidos; `.env`/`apps/desktop/.env.local` borrados; `llm.json` y SQLite temporales borrados; clave de demo eliminada del keychain (`cmdkey /list` sin `orbit`).
- No toqué el `stash@{0}` ajeno ni ramas de otros; `git status` del worktree limpio (solo quedan los scripts de demo en `%TEMP%`).
