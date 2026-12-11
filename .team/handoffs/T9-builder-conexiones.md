# T9 — builder-conexiones — HECHO

**Tiempo usado:** ~150 de 150 min · **Rama / commit:** `feat/t9-telegram` @ `cf0b89a` (merge de `origin/main` `3b100df` en `15ad8a0`; `b97e329` con `NoticeKind::reminder`; `b66a635` repone `zod`; `cf0b89a` saca el chat/token reales del repo). La rama salió de `feat/t13-notices` y llevaba T5 encima (PR #14) porque `schedule_reminder` vive ahí; con #12 ya en `main` el merge trae T8/T13/T18 completos y el PR #18 queda limpio de esa parte (solo T5 #14 sigue pendiente).

## Qué se hizo

- **Canal de salida (`crates/notify/src/telegram.rs`).** `NoticeChannel` para Telegram: reclama cupo y deduplicación con `Store::publish_notice` y después lanza `hermes send` como **proceso hijo con argv** (`[-p <perfil>] send --to <destino> -- <texto>`), nunca un shell (L4.5). Perfil, destino y binario por entorno (`ORBIT_HERMES_PROFILE`, `ORBIT_HERMES_TARGET`, `ORBIT_HERMES_PROGRAM`); por defecto el perfil por defecto de Hermes y `telegram`, que es lo que usa la demo (`hermes send` no encuentra Telegram en el perfil `equipo`; el gateway sí lo sirve por `profile_routes`). El canal se activa con `ORBIT_TELEGRAM=1`; sin esa variable todo sigue en la app, así que las pruebas no mandan nada real. Timeout de 45 s con `kill` y salida del hijo a `null` (sin cuerpo ni token en logs). Si el transporte falla, el aviso queda en la app y se registra solo el id y el motivo.
- **Entrada (`crates/notify/hermes-hook/`).** Gancho de gateway de Hermes (`HOOK.yaml` + `handler.py`, evento `agent:start`) que convierte `SÍ/NO/OTRA <bloque>` en `POST /api/notices/:id/respond`. Filtra por `platform=telegram` y por chat permitido, exige la gramática exacta (id real `block:<uuid>:<epoch>`), busca el aviso **sin responder** cuyo `proposed_block.id` coincide y responde con `{answer, block_id}`; el resto del flujo (crear el `time_block`, `block.scheduled`) es el de T13 y no se duplica. **No lleva ningún token**: lo lee al ejecutarse de `%LOCALAPPDATA%\orbit\hermes-hook.json` (ACL del usuario, fuera del repo) o de `ORBIT_API_URL`/`ORBIT_API_TOKEN`/`ORBIT_TELEGRAM_CHATS`; no sigue redirecciones. **Se instala y desinstala con scripts del repo** (`install.ps1`, `uninstall.ps1`) documentados en el `README.md` del proyecto y en `hermes-hook/README.md`. Nada por stdout, ni el token ni el texto.
- **Recordatorios.** `schedule_reminder` ya no responde «no disponible»: valida `at` (ISO con zona) o `in_minutes` (1–1440), crea un `Item { kind: reminder, starts_at, source: assistant }` con el espacio del proyecto o el primero de la persona, y devuelve la hora. El motor (`crates/notify`) entrega cada recordatorio una sola vez (clave `reminder:<item_id>`) cuando llega su hora, con 10 min de gracia y respetando horas de silencio, con `NoticeKind::reminder` (carga `{ item_id, title, at }`, mensaje `[Orbit] Recordatorio: <title>`; CONTRATOS §1/§11). El prompt del asistente lleva fecha **y hora** locales para resolver «en 2 minutos». La variante es aditiva en `orbit-core` y la unión TS se regeneró.
- **Privacidad (L4.10).** Por defecto los avisos no llevan el nombre del proyecto/cliente: con proyecto dicen «uno de tus vencimientos»; sin proyecto, el título del ítem. `ORBIT_NOTICE_NAMES=1` activa el nombre del proceso.

## Evidencia

- `cargo test -p notify` → **11 + 4 verdes** (canal con Hermes simulado: argv exacto, sin interpolar el texto, dedupe, fallo de transporte conserva el aviso; recordatorios a su hora, una sola vez, silencio; privacidad con y sin nombres).
- `python -m unittest discover -s crates/notify/hermes-hook/tests` → **10 verdes** (parser con y sin tilde, `block:<uuid>:<epoch>`, chats ajenos, config inválida, config por entorno, redirección no seguida, flujo completo contra API simulada, 409 sin excepción ni token filtrado).
- `pnpm --filter desktop test` → **30 verdes** (2 nuevos: recordatorio a +2 min como ítem; hora pasada rechazada; 2 nuevos de esquema).
- `pnpm typecheck` → los 3 paquetes en `Done`.
- **Mensaje real por Telegram** (paso 4): `POST /api/notices/tick {"now":"2026-12-10T07:30:00-05:00"}` sobre la API de demo (puerto 8877, `ORBIT_TELEGRAM=1`) → aviso `deadline_soon` con el texto de §11 y `SÍ/NO/OTRA <bloque>`; **llegó al Telegram de la persona** (verificado también el envío directo del transporte: `cargo test -p notify sends_a_real_message -- --ignored`, 13 s).
- **Respuesta → bloque (paso 4):** con el gancho instalado y su configuración real, `handler.handle("agent:start", {platform:"telegram", chat_id:"<chat configurado>", message:"SÍ block:…"})` contra la API real → aviso `answer: yes`, `time_block` creado (`source: assistant`, 08:00–09:00) y evento `block.scheduled` con actor `person:local` y `source_item_id`.
- **Recordatorio real:** ítem `kind: reminder` a las 18:01:11 → aviso entregado a las 18:01:32 con `[Orbit] Recordatorio: Llamar al juzgado` (el retraso es el tick de 30 s más el envío).
- `hermes gateway status` → **detenido**. A las 17:54 no había gateway (status y list vacíos); levanté uno para probar y lo detuve al terminar, como pidió el líder. El gancho queda instalado en `profiles/equipo/hooks/orbit-telegram` (el chat cae en el perfil `equipo` por `profile_routes`): al arrancar el gateway de `orbit-hermes` carga solo.
- `"C:\Program Files\Git\bin\bash.exe" scripts/check.sh` → **✓ check passed** (toda la batería Rust, clippy `-D warnings`, tipos al día, lint limpio, **30/30 JS**). Repetido tras el merge de `main` `3b100df`: **exit 0**.
- **Merge de `main`:** `15ad8a0` (trae T8/T13 tejido/T18). El conflicto dejó fuera `zod` (T5) y lo repuso `b66a635`; `__pycache__` ignorado en `cba3a83`.

## Criterio de aceptación

- [x] `tick` a las 07:30 del día anterior → mensaje real con el formato de §11 — evidencia arriba (ítem nuevo de prueba a 2026-12-11 para no chocar con el dedupe del seed).
- [x] `SÍ <id>` → bloque creado y `block.scheduled` por WS — verificado por el gancho real contra la API real; **NO EJECUTADO** el último tramo (que Hermes entregue el texto del teléfono al gancho): requiere que la persona escriba por Telegram. El gateway está arriba y el gancho cargado; el mismo `handler` con el payload que emite Hermes (`platform`, `chat_id`, `message`) funciona.
- [x] Recordatorio a 2 minutos → llega a su hora — verificado con el motor y el canal reales (18:01:11 → 18:01:32).
- [x] Pruebas del parser y del canal con Hermes simulado; `check.sh` — pruebas verdes; `check.sh` pendiente de cierre.

## Ruta de demo

- Pasos 3 y 4: canal de salida real, recordatorio real, respuesta → bloque real. Para grabar: `ORBIT_TELEGRAM=1 pnpm demo` (Tauri), gateway arriba y gancho instalado con el token de la app (`%LOCALAPPDATA%\app.orbit.desktop\api.token`, API `8765`). Lo dejé instalado así. Si se quiere que el mensaje nombre el proceso (como en la narración del guion), añadir `ORBIT_NOTICE_NAMES=1` (es la activación explícita de L4.10); sin ella el aviso dice «uno de tus vencimientos».

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `hermes-hook` (sin marca en código) | El agente del perfil sigue contestando al «SÍ …» con su propia respuesta LLM | Un `post_gateway_admission` que corte el turno vive en un plugin de Hermes y pide tocar `config.yaml` | Plugin de Hermes que devuelva `handled` para los mensajes ya procesados por Orbit |
| Verificación | Mandé 3 mensajes reales de prueba al Telegram de la persona; uno salió con el nombre del proceso del seed («Pérez vs. Gómez») antes de activar la redacción por defecto | Probar el canal y el motor de verdad (H4) | Ya corregido: por defecto no salen nombres; los datos del seed son ficticios |
| `apps/desktop/src/assistant/tools.ts:162,213` | HUECOS heredados de T5 (calculo sin id antes del ítem; `amount`/`unit` de relleno con `rule_id`) | Ajenos a T9 | Ver handoff T5 |

## Para la revisión de seguridad (P2)

- **Gancho instalado (fuera del repo):** `%LOCALAPPDATA%\hermes\profiles\equipo\hooks\orbit-telegram\` (`HOOK.yaml` + `handler.py`).
- **Configuración con el token (fuera del repo):** `%LOCALAPPDATA%\orbit\hermes-hook.json`, ACL solo del usuario; alternativa por entorno.
- **Qué reenvía:** solo `platform: telegram`, solo chats de `chat_ids`, solo texto con forma `SÍ|SI|NO|OTRA <id>` (`[0-9A-Za-z:._-]{8,96}`), solo a un aviso **sin responder** cuyo `proposed_block.id` coincide. Cualquier otra cosa se ignora sin llamar a la API.
- **Salida:** solo `POST /api/notices/:id/respond` con `{answer, block_id}` sobre `127.0.0.1`; sin redirecciones; stdout vacío; el token nunca se registra.
- **Código:** la lectura del token vive en `load_config()`; el flujo HTTP en `_request`/`find_notice`/`handle`. Pruebas en `hermes-hook/tests/test_handler.py` (10).
- **Sin datos reales en el repo:** el chat se pasa con `-Chat <id>` o `ORBIT_TELEGRAM_CHATS` (sin valor por defecto) y el token con `-TokenFile` o `ORBIT_API_TOKEN` (nunca por argv); las pruebas usan el chat ficticio `100000001`. Verificado con `git grep` (0 coincidencias en el worktree y en `.team/`) y probado el instalador/desinstalador en un `LOCALAPPDATA` temporal. #18 se fusionará con **squash** para que nada de esto entre al historial de `main`.
- **Hallazgos P2 atendidos:** `.pyc` fuera y `__pycache__/` ignorado (`cba3a83`); `-Token` eliminado (`cf0b89a`); id real sustituido en docs/tests (`cf0b89a`) y también en `.team/handoffs/T9-seguridad.md` (redacción de una línea para que no entre al repo). Documentado que `chat_ids` debe ser un chat privado; un ítem **sin** proyecto usa su título (texto de la propia persona), anotado en el código.

## Preguntas abiertas

- CONTRATO de `NoticeKind::reminder`: **resuelto** por el integrador en §1/§11 y implementado en `b97e329` (variante aditiva en `orbit-core`, carga `{ item_id, title, at }`, tipos regenerados). Ya no queda el `HUECO` de `deadline_soon`.
- El tramo Hermes-celular→gancho se prueba con la persona cuando arranque el gateway tras la P2.
- `demo --ui` genera un token nuevo en cada arranque (`apps/desktop/.env.local`): el gancho hay que reinstalarlo por sesión. La app Tauri usa `api.token` persistente, que es el que dejé configurado.

## Limpieza

- Detuve la API de verificación (puerto 8877), el arnés y el gateway; borré `data/`, `apps/desktop/.env.local` y los temporales. `git status` limpio; `feat/t5-assistant` intacta.
