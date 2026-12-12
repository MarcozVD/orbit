# T52 — builder-conexiones — HECHO

**Tiempo usado:** ≈35 min de 150 (19:33 → 20:07) · **Rama / commit:** `feat/t52-agentd` @ `dc6f66e` · **PR:** #51 (abierto contra `main`, sin fusionar) · **Worktree:** `orbit-wt/t52-agentd`

## Qué se hizo

Crate nuevo **`crates/agentd`** (bin `agentd` + lib), Rust/axum 0.8, que corre en el VPS de la persona con Docker. Reutiliza `crates/llm` para hablar con cualquier endpoint OpenAI-compatible. No toca `apps/desktop`, `apps/landing`, `packages/ui` ni `apps/cloud`.

- **5 agentes con modelo + orquestador (código).** Conversador (Rápido), Lector (Largo), Sintetizador y Clasificador (Medio), Planificador (Fuerte, con herramientas). El orquestador decide el orden, pasa JSON entre agentes, aplica guardias y límites y emite un evento por paso.
- **Cadena de la demo:** `Lector → Sintetizador → Clasificador → Planificador`, con contrato de entrada/salida por paso validado en `orchestrator::step` y **un solo reintento** si la respuesta no cumple.
- **Las 8 capas, una por módulo:** `agents` (prompts versionados por hash, `include_str!` + override en disco), `orchestrator` (RAG de la petición + `rules/<perfil>.json` como dato), `tools` (4 herramientas; propone, nunca ejecuta), `auth` (JWT del emisor), `guards` (máscara, anti-inyección, topes, validación de salida), `cache` (huella SHA-256, TTL, sin texto), `router`+`limits` (principal/respaldo por nivel, cuotas por cuenta, tope global), `observability` (registro JSONL sin contenido + `/metrics`).
- **API:** `POST /v1/run` (SSE), `POST /v1/chat`, `GET /healthz`, `GET /metrics` (token propio, comparación en tiempo constante con `subtle`).
- **Despliegue:** `Dockerfile` multi-stage (usuario 10001, sin privilegios), `docker-compose.yml` (solo loopback, `read_only`, `cap_drop: ALL`, `no-new-privileges`), `.env.example` **solo nombres**, `agentd.example.toml`, `README.md`.
- **Claves solo en el servidor.** La configuración lleva el *nombre* de la variable (`key_env`) y rechaza campos desconocidos: un `key = "sk-..."` en el TOML no se acepta (`config::tests::a_key_cannot_be_smuggled_into_the_configuration`). `secrets::SecretNames` no imprime valores y `Verifier` tiene `Debug` sin material de clave.

### Contrato del JWT (para `apps/cloud`, T48)

```json
{ "sub": "cuenta-opaca", "plan": "free|pro|team", "exp": 1765500000, "iat": 1765496400,
  "iss": "orbit", "aud": "agentd", "jti": "opcional" }
```

- **RS256** con la privada en el emisor (Vercel) y la pública en el servidor (`auth.public_key_file` o `auth.public_key_env`). **HS256** solo para prueba local, secreto ≥ 32 bytes (se rechaza si es más corto).
- `exp` obligatorio (margen 30 s), `iss`/`aud` comprobados si están configurados, `alg` fijado en configuración (un token con otro algoritmo → 401).
- Sin token, firma inválida, caducado o claim faltante → **401**. `plan` desconocido → **403**.
- Cuota y caché se cuentan por `sub`: dos cuentas no comparten cupo (`limits::tests::accounts_do_not_share_their_quota`).

### Eventos SSE (para la app)

`text/event-stream`, un JSON por `data:`. Tipos: `step` (dos por agente: `running` y `done`/`error`), `final`, `error`.

```
data: {"type":"step","step":1,"agent":"lector","status":"done","summary":"2 hechos, 1 fechas, 2 citas","model":"deepseek-v4.1-flash-1017","provider":"tokenharbor","tokens_in":407,"tokens_out":417,"ms":3701,"cached":false}
data: {"type":"final","request_id":"…","result":{…},"actions":[…],"tokens_in":2946,"tokens_out":1467,"cost_usd":0.0,"cached_steps":0,"ms":14217}
data: {"type":"error","message":"…","status":429}
```

El `summary` es corto a propósito (nunca el documento). El evento final incluye `actions` en el mismo formato que ya ejecuta `apps/desktop/src/assistant/tools.ts`. Plan, cuerpo o tamaño inválidos se rechazan **antes** de abrir el stream (4xx normal, no un 200 con error dentro).

## Evidencia

- `cargo test -p agentd` → **69 pruebas**, 0 fallos (proveedor simulado `ScriptedProvider`: cadena completa, caché, cuotas y aislamiento, inyección, token inválido/alterado/expirado/algoritmo distinto, 429 y cuota diaria con respaldo, acción inválida, un solo reintento, perfil sin path traversal).
- `cargo clippy -p agentd --all-targets -- -D warnings` → limpio.
- `cargo fmt -p agentd -- --check` → limpio.
- `bash scripts/check.sh` → **✓ check passed** (workspace + app).
- **Humo real** con `tokenharbor/deepseek-v4.1-flash-1017` (clave leída del llavero de la sesión, solo en memoria del proceso):
  - `POST /v1/chat` → 200, 245 in / 179 out.
  - `POST /v1/run` con un documento ejecutivo → 200 en 14,2 s, **4 pasos**, 2 946 in / 1 467 out, **3 acciones propuestas** (`create_item` 18-dic, `schedule_block` 14-dic 09:00–11:00, `schedule_reminder` 17-dic 09:00) y respuesta final que dice «No hay reglas de cómputo en tu perfil, por lo que la fecha se toma de la síntesis y conviene verificarla».
  - `/healthz` con solo `TOKENHARBOR_API_KEY`: los 4 niveles `ready:true`; `/metrics` con token: `requests:4`, `by_model` solo `tokenharbor/deepseek-v4.1-flash-1017` → **el Planificador usó el respaldo de D81** porque no hay `GROQ_API_KEY` en local, y funcionó.
  - Registro JSONL: 4 líneas con `request_id`, cuenta, plan, agente, modelo, tokens, ms, costo, error. **Sin contenido**.
- **Humo de arranque sin claves:** `/healthz` lista las variables que faltan (`TOKENHARBOR_API_KEY`, `TOKENROUTER_API_KEY`, `GROQ_API_KEY`); sin token → 401; con token → SSE con `{"type":"error",…,"status":503}`; `/metrics` sin token → 401, con token → 200.
- **Fallo encontrado y corregido en el humo:** el modelo real a veces devuelve `{"respuesta":"…"}` al Conversador aunque el prompt pida texto; ahora se desenvuelve (`1dd2fce`) y hay prueba.

## Criterio de aceptación

- [x] Crate/servicio nuevo, sin tocar frontend ni `apps/cloud` — `git diff --stat origin/main...HEAD` solo `crates/agentd/**`, `Cargo.lock`, `.gitignore`.
- [x] 5 agentes con modelo + orquestador de código; cadena `Lector → Sintetizador → Clasificador → Planificador` con contrato JSON validado — `orchestrator::tests::the_full_chain_emits_one_event_per_step_and_proposes_actions`.
- [x] Eventos SSE por paso (agente, estado, resumen, modelo, tokens, ms) y final con acciones — humo real + `http::tests::a_valid_run_streams_the_steps_and_the_final_event`.
- [x] Modelos D81 configurables en archivo con principal y respaldo, sin código — `config::tests::the_d81_models_are_the_default_when_the_file_is_silent`.
- [x] Capa 1 prompts versionados — `agents::tests::editing_a_prompt_changes_its_version`.
- [x] Capa 2 RAG = documento de la petición + reglas por perfil como dato — `orchestrator::load_rules`, `rules/abogado.example.json`.
- [x] Capa 3 herramientas = acciones propuestas, nunca ejecutadas — `tools::tests`, `orchestrator::tests::tool_calls_become_proposed_actions`.
- [x] Capa 4 token firmado con `sub`/`plan`/`exp`, RS256 recomendado, 401/403 — `auth::tests`, `http::tests`.
- [x] Capa 5 guardias: máscara de cédula/cuenta/correo, delimitadores anti-inyección, topes, validación con reintento acotado — `guards::tests`, `orchestrator::tests::the_document_is_delimited_and_an_injection_stays_inside`, `…garbage_fails_after_one_retry`.
- [x] Capa 6 caché por huella sin guardar texto, TTL y tope — `cache::tests`, `orchestrator::tests::the_second_identical_run_is_served_from_the_cache`.
- [x] Capa 7 router con respaldo ante 429/cuota/error + límites por plan + tope global — `router::tests`, `limits::tests`, `orchestrator::tests::the_daily_quota_stops_the_chain_with_an_honest_message`.
- [x] Capa 8 observabilidad sin contenido, `/metrics` + JSONL — `observability::tests`, humo real.
- [x] `Dockerfile`, `docker-compose.yml`, `.env.example` (solo nombres), README — presentes en `crates/agentd/`.
- [x] Pruebas con proveedor simulado, sin red ni claves — toda la suite.
- [x] `bash scripts/check.sh` verde.
- [x] No se desplegó nada ni se entró a ningún servidor.
- [ ] **Imagen Docker construida** — NO EJECUTADO: no hay Docker en este equipo/sandbox. El `Dockerfile` y el `compose` están escritos y revisados, no ejecutados.
- [ ] **P2 del revisor-seguridad** — pendiente (requisito del brief): claves, SSRF, anti-inyección y token.
- [ ] **Clave de Groq (Fuerte)** — NO EJECUTADO: no hay `GROQ_API_KEY` en esta máquina; el nivel Fuerte se probó por su **respaldo** DeepSeek (funcionó). La ruta Groq está cubierta por las pruebas con proveedor simulado, no con Groq real.

## Ruta de demo

- **Pasos verificados: ninguno de `.team/DEMO.md`.** Este servicio todavía **no está cableado a la app** (el asistente de los pasos 3/5 sigue corriendo en la app con `useAssistantRun`), así que no altera el guion ni sus estados. Lo que sí se verificó: `scripts/check.sh` verde con la app intacta (205 pruebas) y la cadena real de 4 agentes por SSE contra Tokenharbor.
- Estado del guion: **sin cambios por T52** (sigue como estaba en T47).

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `config.rs` (`Target.input_cost_per_mtok` / `output_cost_per_mtok`) | Precio por defecto **0.0** porque no conozco la tarifa de Tokenharbor/TokenRouter/Groq. Consecuencia: `cost_usd` siempre 0 y **el tope global de gasto nunca corta**. Marcado `HUECO:` | No inventar precios; el mecanismo del tope está probado con cifras sintéticas en `limits::tests` | Rellenar precios en `agentd.toml` o añadir tabla de precios por proveedor |
| `limits.rs` | Contadores **en memoria**: reiniciar `agentd` perdona el día. Marcado `HUECO:` | Timebox; el mecanismo (rollover UTC y aislamiento por cuenta) está probado | Persistir en SQLite o usar la reserva de `apps/cloud` |
| `config.rs` (`Limits::default`) | Equipos = **400 000 por cuenta**, no por asiento, porque el token no trae asientos. `seats_included` queda como costura. Marcado `HUECO:` | El claim `sub` es la cuenta; sin contrato de asientos no se puede multiplicar | `apps/cloud` añade asientos al JWT o a la reserva y se multiplica |
| `router.rs` (tras `read_answer`) | **`max_tokens` no se envía** (`llm::ChatRequest` no tiene el campo; crate de builder-núcleo). El tope de salida se comprueba **después** de la respuesta (`RouterError::TooLong`, 422). Marcado `HUECO:` | `crates/llm` está fuera de mi área; hay `ESCALA` abierta desde T43/T47 | Agregar `max_tokens: Option<u32>` a `ChatRequest` en `crates/llm` y pasarlo aquí |
| `rules/abogado.example.json` | Archivo de **forma, no de contenido**: ids y nombres de ejemplo, no las reglas verificadas de `crates/core` ni `rules/tests`. Lleva campo `hueco` con el aviso | El servidor carga las reglas reales del disco del servidor; escribir plazos a mano violaría L2.4 | Exportar el JSON real por perfil desde el núcleo y montarlo en `rules/` |
| `agentd.example.toml` / `Config` | Los modelos viven en **`agentd.toml`**, no en un `models.toml` separado como decía el brief | Un solo archivo con la misma validación estricta; menos superficie de error | Partir la sección `[models]` a su propio archivo si se quiere |
| `prompts/` | Prompts propios, cortos, escritos por mí (versión por hash) | El brief los pide versionados en archivos; nadie más los tenía | Revisar con el líder y ajustar contenido sin cambiar el contrato |
| `crates/agentd/Dockerfile` + `docker-compose.yml` | **No construidos ni ejecutados** (sin Docker en el sandbox) | No hay Docker aquí; no se permite desplegar | `docker build -f crates/agentd/Dockerfile -t orbit-agentd .` en el VPS |
| `rules/` montaje en compose | Monta `./rules` y `./prompts` desde el host | No hay índice persistente; el brief pide RAG solo de la petición | Nada: es el diseño pedido (sin memoria permanente) |

## Preguntas abiertas

1. **ESCALA vigente:** necesito `max_tokens` en `crates/llm::ChatRequest` (área de builder-núcleo) para cortar la salida **antes** de pagar los tokens. Mientras no exista, un modelo verboso cuesta y luego se rechaza.
2. **Precios (para el tope global):** ¿quién fija la tarifa por proveedor: `apps/cloud` en la configuración del servidor o Yo en una tabla? Sin precios, el tope global de D80 no corta nada.
3. **Asientos de Equipos:** ¿el claim va en el JWT (`seats`) o llega por la reserva de `apps/cloud`?
4. **P2:** el brief exige revisión de seguridad (claves, SSRF, anti-inyección, token) antes de fusionar. El PR #51 queda esperando.
5. **Cableado con la app:** el contrato SSE está documentado, pero la app de los pasos 3/5 no lo consume; ¿se cablea en otra tarea o se queda como servicio opcional para el video?
6. **Nombre de herramienta:** el brief decía `plan_blocks` y usé `schedule_block`, que es el nombre real de `apps/desktop/src/assistant/tools.ts`. Si el video debe mostrar `plan_blocks`, hay que decidir cuál manda.

## P2 rechazado · corte por indicación del líder (2026-12-11, ~20:2x)

El líder pidió **detener T52** y dejar que Codex rehaga/corrija `agentd`. Estado exacto, para que quien siga no tenga que adivinar:

- **Lo revisado por P2 y lo publicado:** #51 sigue en `dc6f66e` (**no empujé nada más**). `.team/handoffs/T52-seguridad.md` aplica a ese árbol, no al de trabajo.
- **Rama local `feat/t52-agentd` = `be5be0d`** (`wip(agentd): start the P2 fixes; does not compile yet`), **sin push**. Ese commit **no compila**: `state.rs` todavía llama a la API vieja de `Quotas`.

### Lo que ya quedó hecho en `be5be0d` (puntos 1, 2 y 8 de P2, solo en la parte de librería)

| P2 | Estado | Dónde |
|---|---|---|
| 1 · tope global efectivo | **Hecho**: `[global] day_tokens_cap` obligatorio y siempre activo; `day_spend_cap_usd` por defecto `0.0` (apagado) y `validate()` **rechaza** un tope en dólares si algún modelo no tiene precio > 0. Tests: `the_global_token_budget_stops_every_account_even_without_prices`, `a_dollar_cap_without_prices_is_refused`, `a_priced_dollar_cap_is_accepted`, `the_global_token_cap_cannot_be_zero` | `config.rs`, `limits.rs` |
| 2 · carrera de cuota | **Hecho**: `Quotas::reserve` cobra el estimado **en el mismo lock** y devuelve `Reservation`; `settle` ajusta a lo real y `cancel` devuelve el estimado. Añadido `Concurrency` (semáforo por cuenta, p. ej. 2, y global) con `try_acquire` → 429 `Busy`, sin cola. Tests: `two_parallel_requests_cannot_both_pass_with_used_zero`, `settling_refunds_or_charges_the_difference`, `cancelling_gives_the_estimate_back`, `concurrency_refuses_the_third_request_of_one_account`, `concurrency_has_a_global_ceiling` | `limits.rs` |
| 8 · `exp - iat` | **Hecho**: `iat` obligatorio y `exp - iat <= 3600` (`MAX_LIFETIME_SECONDS`), nuevo `AuthError::LifetimeTooLong`; `issuer`/`audience` ahora **obligatorios** en `validate()`; `auth.allow_hs256_dev` explícito para HS256. Tests: `issuer_and_audience_are_mandatory`, `hs256_is_refused_without_the_local_flag`, `the_timeout_and_concurrency_must_be_positive` (falta añadir el test del tiempo de vida en `auth.rs`) | `auth.rs`, `config.rs` |
| 3 · timeout total y concurrencia | **Solo config**: `guards.total_timeout_seconds` (180), `concurrency_per_account` (2) y `concurrency_global` (16). Falta aplicarlo en `orchestrator.rs` (`tokio::time::timeout`), cortar con `events.is_closed()` y canal acotado + `TimeoutLayer` en `http.rs` | `config.rs` |
| 4 · Docker | **No tocado**. Sin cambios: sigue `bind = "127.0.0.1:8787"` en el ejemplo, `.env.example` con `KEY=` vacías y el `Dockerfile` con `libdbus-1-dev`. **Dato nuevo para quien lo haga:** `reqwest 0.13.5` de este workspace va con **rustls** y `keyring 4.2` usa **zbus** (ambos puros en Rust): la imagen no necesita `libssl-dev` ni `libdbus`, solo `ca-certificates` en el runtime. Falta `bind` por variable (`AGENTD_BIND=0.0.0.0:8787` en compose), tratar variable vacía como ausente en `secrets.rs`, `.dockerignore`, digest fijos y `docker build/run` real | `Dockerfile`, `docker-compose.yml`, `secrets.rs` |
| 5 · `/healthz` público | **No tocado**: aún devuelve niveles, variables faltantes, prompts y gasto | `http.rs` |
| 6 · Caddy y recursos | **No tocado**: no hay `Caddyfile`, ni `mem_limit`/`cpus`/`pids_limit`/`healthcheck` en compose | `crates/agentd/` |
| 9 · caché por cuenta | **No tocado**: la huella sigue sin `sub` | `cache.rs`, `orchestrator.rs` |
| 12 · token de métricas | **No tocado** | `http.rs`, `state.rs` |
| 13 · `.dockerignore` | **No tocado** | raíz del repo |

### Qué está roto ahora mismo en la rama

`state.rs` (`Quotas::new(config.limits, config.global.day_spend_cap_usd)`) y `orchestrator.rs` (`quotas.check`/`quotas.record`) siguen en la API vieja, y `auth.rs` tiene los tests a medio actualizar (`iat`). **No corrí `scripts/check.sh` después de `be5be0d`**: el árbol no compila. Para retomar: completar `state.rs` (`Quotas::new(limits, global)`, `Concurrency` y validación de token de métricas ≥ 32), `orchestrator.rs` (reserva/settle/cancel, timeout, canal acotado, `sub` en la huella) y `http.rs` (healthz mínimo, `TimeoutLayer`, `ReceiverStream`), y luego los puntos 4, 5, 6, 9, 12, 13 de P2.

Nada de esto se empujó ni se desplegó; no hay procesos abiertos y no hay secretos en la rama.

## Limpieza

- Procesos: los `agentd` de humo se detuvieron (`Stop-Process` en cada script); no queda ninguno escuchando en 8791–8794.
- Temporales: borrados `t52-smoke*`, `t52-pr.md`, `t52-commit-msg.txt`, `t52-check-final*.log` de `%TEMP%/opencode`.
- No se creó `.env` ni `agentd.toml` dentro del worktree; `.gitignore` cubre `crates/agentd/agentd.toml` y `crates/agentd/*.pem`.
- `git status` limpio; sin cambios fuera de `crates/agentd/`, `Cargo.lock` y `.gitignore`.
- La clave real se leyó solo a la memoria del proceso: no aparece en repo, logs, registros del servicio, argumentos ni capturas.
