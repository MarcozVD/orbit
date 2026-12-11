# T5 — revisión de seguridad P2 (L4, L3.4)

Rama `feat/t5-assistant` (`39054f5`), worktree `orbit-wt/t5-assistant`. Solo lectura. Solo se revisó contra L4 y L3.4.

crates/llm/src/lib.rs:55-65,70-76 · L4.4 · MAYOR · `LlmState::new` y `from_env` aceptan token vacío (`ORBIT_API_TOKEN=""`). Con token vacío, una petición sin cabecera `X-Orbit-Token` pasa el guard (`""` == `""` en `token_matches`). · Rechazar token vacío o de menos de N bytes en `new` (devolver `Result`) y en `from_env`; añadir test.
crates/llm/src/provider.rs:218 · L4.12 · MENOR · `ORBIT_LLM_BASE_URL` redirige la clave (`bearer_auth`) a cualquier URL, incluida `http://`. Sin validación. reqwest quita `Authorization` en redirecciones entre hosts, así que el riesgo es solo por configuración del entorno. · Exigir `https://` (salvo `127.0.0.1` en tests) o ignorar la variable en builds de demo.
crates/llm/src/routes.rs:312-315 · L4.2/L4.12 · MENOR · `model` lo elige el cliente y se reenvía al proveedor con la clave del equipo; la webview puede usar cualquier modelo (coste/cuota). · Ignorar `model` del cuerpo o limitarlo a una lista permitida.
crates/llm/src/routes.rs:252-260 · L4.4 · MENOR · `Origin` se valida con `starts_with("http://localhost:")`; el sufijo después de `:` no se verifica como puerto numérico. Los navegadores no generan un Origin así, y el token sigue siendo exigido. · Parsear y exigir puerto de solo dígitos.
crates/llm/src/routes.rs:362-365 · L4.2 · MENOR · `filename` del query se pasa tal cual a multipart, sin límite de longitud ni charset. · Limitar a `[A-Za-z0-9._-]{1,64}` o ignorar y derivarlo siempre del MIME.
crates/llm/src/secrets.rs:40 · L4.12 · MENOR · `dotenvy::dotenv()` busca `.env` subiendo desde el cwd. Es respaldo de desarrollo (D13), pero en un build empaquetado cargaría un `.env` ajeno. · Llamarlo solo bajo `cfg(debug_assertions)` o con feature `dev-env`.
crates/llm/src/routes.rs:414-417 · L4.4 · MENOR · `POST /api/assistant/test` y `/chat` no tienen límite de frecuencia; con el token válido pueden gastar cuota. Sin riesgo de fuga de la clave. · Limitar frecuencia más adelante (no bloquea la demo).
apps/desktop/src/assistant/loop.ts:114-116 · L4.2/L4.5 · MENOR · El tope de 8 cuenta turnos del modelo, no llamadas a herramientas: un turno puede traer N `tool_calls` y se ejecutan todas. · Limitar `tool_calls` por turno (p. ej. 8) y total por ejecución.
apps/desktop/src/assistant/loop.ts:136 · L4.2 · MENOR · `tools.find(...) ?? findTool(name)` vuelve al registro global aunque `options.tools` restrinja el conjunto. · Quitar el fallback.
apps/desktop/src/assistant/messages.ts:7-8 · L4.7 · MENOR · El aviso dice «No se comparte nada más de tus datos», pero los resultados de herramientas (proyectos, ítems, fechas) vuelven al modelo en el siguiente turno (`toolMessage` en `loop.ts`). El texto es inexacto. Además `privacyNotice` no se usa en ningún sitio de este diff (lo pinta builder-app): no se pudo verificar que se muestre. · Reescribir: «…se envían a Groq tu pedido y los datos de los procesos/ítems que consulte el asistente». Verificar en la UI de T6.

## Verificado sin hallazgos
- L4.1/L4.12: la clave solo sale en `bearer_auth` hacia el proveedor. No hay `Debug` en `GroqProvider`/`LlmState`, ni `tracing`/`println!`/`dbg!` en `crates/llm/src`. `LlmError` no lleva el cuerpo ni la clave del proveedor; `Upstream` solo guarda el código de estado. `/status` y `/test` no devuelven la clave. Llavero `orbit`/`groq_api_key` correcto.
- Búsqueda de secretos en el diff (`gsk_|api[_-]?key|secret|token`): solo nombres de campos y el ejemplo `gsk_example` en un test unitario (valor falso). No abrí `.env`. Handoff sin claves.
- L4.4: guard como `layer` sobre todas las rutas, se ejecuta antes de leer el cuerpo; `Host` ausente se rechaza; token en tiempo constante (con la salvedad del token vacío, arriba). El bind a `127.0.0.1` es responsabilidad de `crates/api`: **no verificado** (no está en este diff).
- Límites: `Json` con el límite por defecto de axum (2 MB) en `/chat`; 25 MB en `/transcribe`; timeout de 120 s al proveedor.
- L3.4: sin `unwrap()`/`expect()`/`panic!` en `crates/llm/src`; errores mapeados a `LlmError`.
- L4.2: cada llamada se valida con `z.strictObject` (nombre y argumentos) antes de ejecutar; JSON roto y herramienta desconocida se rechazan sin ejecutar; la respuesta del modelo se valida con `chatCompletionSchema`. Los ids de ruta usan `encodeURIComponent`.
- L4.5: sin `exec`/`spawn`/`eval`/`new Function`/`window.open`/`innerHTML`/`dangerouslySetInnerHTML` en `src/assistant`. Las herramientas solo llaman a la API local.

## No verificado
- Que `crates/api` monte `llm::router` con el mismo token y bind a `127.0.0.1` (T2, PR #5).
- Que la UI muestre el aviso L4.7 y renderice la respuesta del modelo como texto (builder-app, T6).
- No ejecuté `cargo test`/`pnpm test` (no se pidió; el handoff reporta 17 y 15 pasadas).

## Veredicto (ronda 1, histórico)
RECHAZADO — un MAYOR (token vacío abre el guard, L4.4). Corregir `lib.rs` y añadir un test; los MENOR no bloquean. Con ese arreglo, reenviar para revisión rápida.

---

# Ronda 2 — revisión del arreglo (PR #14, `2c8e184`, solo lectura)

## MAYOR (token vacío, L4.4) — CERRADO
- `crates/llm/src/lib.rs`: `validate_token` exige ≥ 16 bytes (`MIN_TOKEN_BYTES`) y sin espacios ni caracteres de control; lo usan `new`, `for_token` y `from_env` (ahora devuelven `Result`).
- `crates/llm/src/routes.rs` `token_matches`: defensa extra, un token esperado vacío nunca coincide.
- Tests: `empty_token_is_rejected`, `short_token_is_rejected`, `whitespace_in_token_is_rejected`, `a_long_token_is_accepted`, `an_empty_expected_token_never_matches`.
- `cargo test -p llm`: 18 unit + 10 router pasan (ejecutado por mí; los 3 `live` quedan `ignored`, sin red).

## Montaje en `crates/api` — OK
- `crates/api/src/lib.rs`: `Server::bind` exige token de 64 hex, hace bind a `Ipv4Addr::LOCALHOST`, construye `LlmState::for_token(config.token)` y hace `.merge(llm::router(assistant))` **antes** del `layer(security::check)`: las rutas del asistente pasan por el guard de la API y por el suyo propio, con el mismo token.
- `crates/api/tests/http.rs:305` `mounts_the_assistant_routes_with_the_same_token` cubre status con token y rechazo sin token. No lo ejecuté.
- Cierra el «no verificado» de la ronda 1 (bind a `127.0.0.1` y montaje).

## MENOR tapados
- `ORBIT_LLM_BASE_URL` (L4.12): `safe_base_url` solo acepta `https://` o loopback; si no, usa el valor por defecto. Con tests.
- `model` del cliente: se elimina de `ChatRequest`; el modelo lo fija el servidor.
- `Origin`: puerto numérico y cabe en `u16` (`loopback_origin_with_port`), con test.
- `filename`: `sanitize_filename` (≤ 64, `[A-Za-z0-9._-]`, sin `.`/`..`), con test.
- `dotenvy`: solo con `debug_assertions`.
- `loop.ts`: tope de 8 `tool_calls` por turno y 24 por ejecución; sin fallback a `findTool` global.
- `messages.ts`: el aviso L4.7 ya dice que se envían los datos de procesos e ítems consultados.

## MENOR que siguen abiertos (no bloquean)
- Sin límite de frecuencia en `/chat` y `/test` (token válido puede gastar cuota). Aceptable para la demo.
- No verifiqué que la UI (T6) muestre `privacyNotice` ni que renderice la respuesta del modelo como texto; hay `packages/ui/src/today/AssistantBar.tsx` en la rama, no la revisé.
- No ejecuté los tests TS ni `cargo test -p api`.

## Veredicto final
APROBADO

---

# Nota posterior — montaje tras el merge de main (verificado en `cba3a83`, rama T9)

`crates/api/src/lib.rs`: `bind` a `Ipv4Addr::LOCALHOST`, `LlmState::for_token(config.token.clone())` (token de 64 hex), `.merge(llm::router(assistant))` antes de `security::check`, y test `mounts_the_assistant_routes_with_the_same_token` presente. `crates/llm` y `apps/desktop/src/assistant` sin cambios desde `2c8e184`. Condición pendiente de la ronda 2 cumplida. Veredicto de T5: APROBADO.

---

# Ronda 3 — tejido `f570bde` (builder-nucleo, rama `feat/t5-assistant`)

Revisado con `git diff 2c8e184 f570bde` y `git show f570bde:<ruta>`, solo lectura. No hice checkout (el worktree tiene otra rama) ni ejecuté tests.

## Montaje del asistente en `crates/api/src/lib.rs` — OK
- Bind a `Ipv4Addr::LOCALHOST`; el token debe ser de 64 hex antes de abrir el listener.
- `LlmState::for_token(config.token.clone())` usa el token de la API (que `validate_token` sigue exigiendo ≥ 16 bytes sin espacios).
- `.merge(llm::router(assistant))` va **antes** de `.layer(security::check)`: las rutas `/api/assistant/*` pasan por el guard de la API y por el suyo.
- `crates/llm` y `security.rs` no cambiaron desde `2c8e184`.
- `crates/api/tests/http.rs` conserva `mounts_the_assistant_routes_with_the_same_token` y comprueba también que sin token se rechazan `/api/assistant/*`, `/api/questions`, `/api/notices`, `/api/items` y `/ws`.
- `/api/notices/tick` sigue limitado a `demo || debug_assertions`.

## D40: `DeadlineRequest` con `amount`/`unit`/`calendar` opcionales — OK
- `routes/deadlines.rs`: usa `rules::compute_bounded`. El tope (36 600 días / 1 200 meses) se aplica **después** de resolver `amount` y `unit` desde la regla, así que omitir campos no esquiva el límite. Antes de este cambio el tope se calculaba sobre los campos del cliente.
- `rules/calendar.rs::rule_for`: un `rule_id` con `amount`/`unit`/`calendar` que no concuerden se rechaza (`RuleMismatch`); sin regla, faltar `amount`/`unit`/`calendar` da `MissingField`; calendario distinto a `co-judicial` da `UnknownCalendar`; `amount == 0` sigue dando `ZeroAmount`. Sin `unwrap`/panics nuevos en el diff (L3.4).
- Hay tests nuevos en `rules/src/tests.rs` (`named_rules_resolve_omitted_fields_and_validate_overrides`, rechazos de cero, calendario y regla inválidos): cubre L5.1. No verifiqué que cubran todos los casos validados por abogado.
- `rules::compute` (sin tope) solo se usa en `crates/cli/src/seed.rs` con datos fijos propios; ninguna ruta HTTP lo llama.

## `apps/desktop/src/assistant/tools.ts` — OK
- Se eliminan los valores de relleno (`amount: 1`, `unit: business_days`). El `request` se arma con `...args`, pero `args` sale de `computeDeadlineArgs.parse` (`z.strictObject`, `amount` ≤ 400, `calendar` ≤ 40, `rule_id` ≤ 120), así que solo pasan campos conocidos y validados (L4.2). El servidor vuelve a validar y a aplicar el tope.
- La descripción de la herramienta y los tests usan ids reales de regla (`reposicion`, etc.).

## Hallazgos nuevos
Ninguno.

## No verificado
- Ejecución de `cargo test`/`pnpm test`/`check.sh` sobre `f570bde`.
- Que los ids de regla de la descripción (`apelacion-auto`, `contestacion-verbal`) existan en `rules/`.
- La integración entre `f570bde` (T5) y la rama T9 (`cba3a83`), que parten de bases distintas y tocan `crates/api/src/lib.rs`: habrá que revisar el merge cuando exista (el guard y el orden del `merge` deben conservarse).

## Veredicto sobre `f570bde`
APROBADO
