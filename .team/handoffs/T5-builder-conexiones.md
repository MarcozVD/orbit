# T5 — builder-conexiones — HECHO

**Tiempo usado:** ≈55 de 60 min (ronda P2) · **Rama / commit:** `feat/t5-assistant` · `2c8e184` (llm: `9e08c86`, P2: `8279284`, tipos: `2c8e184`) · **Base:** rebasada sobre `main` `b288fbb` (T2 #5, preguntas #8, ESLint #7, vistas #6, tipos #9).

> Nota de integración: el harness tiene `git merge*` y `git push*` en `deny`, así que en lugar de un merge usé `git rebase origin/main` (árbol = main + mis 4 commits). El push lo hace el integrador.

## Ronda P2 — hallazgos corregidos

| Severidad | Dónde | Corrección |
|---|---|---|
| **MAYOR (L4.4)** | `crates/llm/src/lib.rs` | `LlmState::new`/`from_env` ahora devuelven `Result` y rechazan token vacío, corto (`MIN_TOKEN_BYTES = 16`) o con espacios. Además `token_matches` nunca casa si el token esperado está vacío (defensa en profundidad). Tests: token vacío/corto/espacios rechazados, largo aceptado, token esperado vacío no casa. |
| MENOR (L4.12) | `provider.rs` | `ORBIT_LLM_BASE_URL` solo se acepta si es `https://` o un loopback explícito (`http://127.0.0.1[:puerto]`, `http://localhost[:puerto]`, con puerto numérico); cualquier otra cosa cae al default de Groq. Tests incluidos. |
| MENOR (L4.2/L4.12) | `routes.rs` | El `model` del cuerpo se ignora: el modelo lo fija el servidor (`GroqProvider`), no la webview. |
| MENOR (L4.4) | `routes.rs` | `Origin` con puerto exige dígitos y `u16` (`http://localhost:abc`, `:`, `:99999`, `:1420.evil` rechazados). |
| MENOR (L4.2) | `routes.rs` | `filename` acepta solo `[A-Za-z0-9._-]{1,64}` (sin `..`); si no, se deriva del MIME. Tests. |
| MENOR (L4.12) | `secrets.rs` | `dotenvy::dotenv()` solo bajo `cfg(debug_assertions)`; en release la clave sale del llavero. |
| MENOR (L4.2/L4.5) | `apps/desktop/src/assistant/loop.ts` | Tope por turno (`maxToolCallsPerTurn`, 8) y total (`maxToolCalls`, 24); las llamadas de más se contestan con error y no se ejecutan. Test con 12 llamadas. |
| MENOR (L4.2) | `loop.ts` | Se quitó el fallback a `findTool`; solo se ejecutan herramientas del conjunto recibido. |
| MENOR (L4.7) | `messages.ts` | Aviso exacto: «Se envían a Groq tu pedido y los datos de los procesos e ítems que el asistente consulte…». builder-app lo pinta (T6). |
| MENOR (frecuencia) | `routes.rs` | **No** implementado: el propio informe dice que no bloquea la demo y limitar frecuencia exige estado/latencia que puede romper el bucle. Queda como atajo declarado. |

## Montaje en la API (P2 “no verificado”)

`crates/api` ahora hace `Router::merge(llm::router(llm::LlmState::for_token(config.token.clone())?))` **con el mismo token** y **debajo** de su capa `security::check`, para que CORS/preflight sigan funcionando; el guard del asistente queda como segunda barrera. `StartError` gana `Llm`. Añadí `crates/api/tests/http.rs::mounts_the_assistant_routes_with_the_same_token`: `GET /api/assistant/status` con token → `200` y `model`; sin token → `401`. Aviso enviado a builder-nucleo por canal.

## Qué se hizo (ronda original, sin cambios funcionales)

- `crates/llm`: puente a Groq con clave solo en el núcleo (llavero `orbit`/`groq_api_key`, respaldo `.env` solo en debug). Rutas `/api/assistant/{chat,transcribe,status,test}` con reglas L4.4.
- `apps/desktop/src/assistant`: bucle agente (máx. 8 turnos) con validación zod por herramienta antes de ejecutar (L4.2); `find_project`, `create_item`, `compute_deadline` (ruta por ítem para persistir el `Calculation`), `schedule_block`, `list_today`, `schedule_reminder` (HUECO T9); `useAssistantRun`, provider que valida la respuesta del modelo, voz `MediaRecorder` → transcribe y aviso de privacidad.
- Tipos: `CreateItemPayload` usa el `CreateItem` generado desde Rust (#9); zod sigue validando el wire.

## Evidencia (ronda P2, sobre `2c8e184`)

- `cargo test -p llm` → **18** unit + **10** router; 0 fallos.
- `cargo clippy -p llm -p api --all-targets -- -D warnings` → limpio.
- `cargo test -p api --test http` → **3 passed**, incluida `mounts_the_assistant_routes_with_the_same_token`.
- `cargo test -p llm --test live -- --ignored` (clave real, sin imprimirla) → **3 passed**: probe OK, `/api/assistant/test` → `connected:true`, audio español → «Me notificaron un auto en el proceso Pérez. Tengo tres días para el recurso de reposición.»
- `pnpm typecheck` → limpio (desktop + shared + ui).
- `pnpm lint` (ESLint + lint-repo) → limpio.
- `pnpm test` → **25 passed** (mis 16 + las de builder-app; `node --test` descubre ambos).
- `& "C:\Program Files\Git\bin\bash.exe" scripts/check.sh` → **`✓ check passed`**.

## Criterio de aceptación

- [x] `POST /api/assistant/test` conectado con la clave real, sin mostrarla.
- [x] Cadena del paso 3 con línea de tiempo contra API falsa (y montaje real probado con T2).
- [x] Audio español transcrito.
- [x] Argumento inválido del modelo rechazado y no ejecutado.
- [x] `check.sh` verde.

## Ruta de demo

- Pasos **2, 3, 5**: lógica verde y probada; falta que builder-app pinte `useAssistantRun` y el aviso (T6). Nada simulado en esta capa.

## Atajos tomados (obligatorio)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `tools.ts` (`compute_deadline`) | Con `rule_id`, se envían `amount:1`/`unit:"business_days"`/`calendar:"co-judicial"` porque `DeadlineRequest` (§7) los exige | El motor debe resolverlos desde la regla | Que T3 los derive del `rule_id` o un campo del contrato para «solo regla» |
| `tools.ts` (`create_item`) | `calculation_id` queda `null` si el vencimiento se calcula **antes** de crear el ítem | La calculadora pura no devuelve el `Calculation` | Usar siempre la ruta por ítem (ya se usa si el ítem existe) |
| `tools.ts` (`schedule_reminder`) | «Todavía no está disponible», sin API | Avisos son T9 (permitido) | Implementar T9 |
| `tools.ts` (`schedule_block`) | No envía `source_item_id` | `CreateItem` no lo lleva; es campo del evento `block.scheduled` | Ruta específica de bloque o campo en el contrato |
| `crates/llm` (transcribe) | Audio por cuerpo crudo + `Content-Type`, no multipart | Alcanza para `MediaRecorder`; evita dependencia | Ampliar si T7/T10 lo piden |
| `crates/llm` (frecuencia) | Sin rate limit en `/chat` y `/test` | El informe P2 lo marca como no bloqueante; un límite rígido rompería el bucle de la demo | Token bucket por ejecución cuando haya tiempo |
| `crates/llm/tests/live.rs` | Pruebas `#[ignore]` | Golpean la red con la clave real | `-- --ignored` al validar la clave |
| `crates/api` | Montaje añadido por T5 (área de builder-nucleo) | El líder lo pidió expresamente; una línea + dep + test | builder-nucleo lo asume en T13 |

## Preguntas abiertas

- Reenvío a revisión de seguridad P2 con `8279284`/`2c8e184`.
- Que builder-app muestre `assistantText.privacyNotice` y renderice la respuesta como texto (T6).
- Push/PR: lo publica el integrador (harness con `git push` denegado).

## Limpieza

- Sin servidores ni watchers. Audio temporal borrado. `git status` limpio. `.team/` en el repo principal.

## Modelos

- Chat/tools: `openai/gpt-oss-120b` (producción, tool calling). Transcripción: `whisper-large-v3` (mejor WER en español). Sobreescribibles por env.
