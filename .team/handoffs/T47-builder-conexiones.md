# T47 — builder-conexiones — HECHO

**Tiempo usado:** ~95 de 150 min · **Rama / commit:** `fix/t47-demo-steps` @ `72a6c3b` · **PR #47**.
**Base:** `feat/t43-byo-llm` @ `1608e5f` (PR #45). El integrador debe fusionar en orden **#43 → #44 → #45 → #47**: #47 trae encima los dos commits de #45 (`73117c5` de T43-P2 y `72a6c3b` de T47).

## Resultado en una línea

Las dos frases del guion cierran con la frase exacta, sin preguntas, con el modelo real (`tokenharbor2` · `deepseek-v4.1-flash-1017`), y el cálculo del plazo lleva el id que el calendario sí conoce.

## Qué se hizo

1. **Paso 3 · abogado** — `me notificaron por estado un auto en el proceso Pérez`:
   `find_project` → `create_item` → `compute_deadline` (**una sola vez**) → `schedule_block` → `schedule_reminder`.
   Respuesta real: «…la reposición vence el miércoles 16/12/2026 (3 días hábiles desde hoy, art. 318 CGP); te reservé el bloque de 9:00 a 11:00 ese día y un aviso a las 8:00».
   - **Causa raíz encontrada:** el prompt y la descripción de la herramienta pedían `co.cgp.318.reposicion`, que no existe (el id del calendario es `reposicion`). La ruta contestaba **422 «Regla desconocida»**, el modelo reintentaba y agotaba los 8 pasos → «No pude terminar el pedido dentro del número de pasos permitido». Reproducido a mano con `POST /api/deadlines/calculate` (`reposicion` → 200; `co.cgp.318.reposicion` → 422).
   - Arreglo: `selectTools` inyecta en `compute_deadline` los ids reales del perfil (`rule_ids` de `/api/profiles`) en la descripción y en el parámetro `rule_id`; el prompt ya no inventa un id. Los ids solo viajan cuando la cadena de vencimientos se ofrece, así el presupuesto de tokens no sube sin necesidad.
2. **Paso 5 · estudiante** — `tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes`:
   el prompt resuelve el día de la semana como «el próximo, hoy incluido» y pide una sola llamada a `plan_blocks` con el espacio de la lista. Crea los dos pendientes y el bloque que quepa; si el parcial es hoy, lo dice en una frase **sin preguntar**.
3. **TPD de Groq** (`crates/llm` + `apps/desktop/src/assistant/rateLimit.ts`):
   - `LlmError::DailyQuota` y `is_daily_quota` sobre el cuerpo del 429; mensaje honesto «se acabó el cupo de hoy del modelo; cámbialo en Configuración» y **sin reintentos**.
   - Se devuelven `x-ratelimit-*` al cliente; la cola del app los usa para frenar y `dailyUsageIn` guarda el gasto del día en `localStorage`.
   - `isRetryable` lee también el `message` de objetos planos (el cliente lanza `{status, message}`), no solo de `Error`.
4. **Respaldo real documentado y probado** (`crates/llm`): `ORBIT_LLM_FALLBACK_MODEL` se lee en `for_token` y en el proveedor. Con `tokenharbor2` como principal, el respaldo es `deepseek-v4.1-flash-1017-fast` del mismo endpoint.
   - Cómo se probó: `ORBIT_LLM_CONFIG` apuntando a un JSON temporal con `{"kind":"openai","base_url":"https://tokenharbor.ai/v1","model":"deepseek-v4.1-flash-1017","fallback_model":"deepseek-v4.1-flash-1017-fast"}` y la clave pegada en **Configuración → Asistente** (acaba en el llavero del sistema). La clave nunca se escribió en el repo ni se imprimió.
   - **Bug de lectura arreglado en el camino:** `ProviderKind::OpenAi` se serializaba como `open_ai`, así que un `llm.json` escrito a mano con `"openai"` no parseaba y el puente **caía a Groq en silencio** (el estado mostraba Groq con el archivo de tokenharbor). Ahora `openai` es la forma canónica y `open_ai` se acepta como alias; test nuevo `a_hand_written_openai_config_keeps_its_kind`.
5. **Prompt sin preguntas de cierre** (`prompts.ts`): se dice explícitamente que, si algo no cabe, se diga en una frase; preguntar solo cuando falte un dato imprescindible **antes** de crear nada.

## Evidencia (comandos)

- `cargo test -p llm` → **41 lib** + **17 router** verdes (nuevo: `a_used_up_daily_quota_answers_once_with_an_honest_message`, `a_hand_written_openai_config_keeps_its_kind`).
- `cargo clippy -p llm --all-targets -- -D warnings` → verde. `cargo fmt -p llm -- --check` → verde (no toqué `crates/api`/`crates/core`; sus diffs de fmt son preexistentes y ajenos).
- `pnpm --filter desktop typecheck` → 0 errores.
- `pnpm --filter desktop test` → **198/198** (nuevos: `budget`/`rateLimit` de TPD, `demo.test.mjs` con las dos frases y el test de ids de regla).
- `bash scripts/check.sh` (Git Bash) → **✓ check passed**.
- Presupuesto T37 intacto, sin tocar `budget.ts`: cadena del paso 3 = **10 328** tokens estimados (tope `MAX_STEP3_RUN_TOKENS = 10 500`); primer turno del paso 5 = 1 310 (tope 1 600).
- **Tokens reales** (medidos con `usage` del proveedor, mismo bucle/herramientas/prompt del app, 11/12/2026):
  - paso 3: 5 llamadas · prompt 9 327 · completion 918 · **total 10 245** · termina en pregunta: **no**.
  - paso 5: 2 llamadas · prompt 3 318 · completion 982 · **total 4 300** · termina en pregunta: **no**.
  - **Total de las dos frases: 14 545 tokens en 7 llamadas** (cabe de sobra en el TPD de 200 000 de Groq; con tokenharbor2 no aplica).
- Capturas (ventana del navegador de escritorio, vite 1420 con la API local): `.team/capturas/T47-paso3.png`, `T47-paso5.png`, `T47-conexion.png`. El panel «Vence pronto» del paso 5 muestra los dos pendientes con «Ver cálculo».
- Log de la corrida con el modelo real: `%TEMP%\opencode\t47\t47-run.log`.

## Pasos de demo verificados (DEMO.md, pasos 3 y 5)

1. `cargo run -p cli -- demo --ui` con `ORBIT_DB_PATH` y `ORBIT_API_PORT` propios.
2. Configuración → Asistente → «Compatible con OpenAI» → `https://tokenharbor.ai/v1` → modelo → clave → «Probar conexión» → «Conectado».
3. Perfil Abogado, `Ctrl+J`, frase del paso 3 → ítem, plazo 16/12 con cálculo, bloque y recordatorio; sin preguntas.
4. Cambiar a perfil Estudiante, frase del paso 5 → los dos pendientes y el bloque; sin preguntas.

## Atajos tomados

- **`HUECO:` en `tools.ts`** (ya existía, sigue vigente): la selección de herramientas es por palabras clave, no una decisión del modelo; una frase fuera del vocabulario podría dejarle sin la herramienta que quería.
- **Registro de tokens:** la app sigue **estimando** el gasto (`budget.ts`) para la cola; la respuesta real trae `usage` y **no se persiste**. Las cifras reales del handoff salen de un script de medición fuera del repo (`%TEMP%\opencode\t47\measure_real.mjs`), no de la UI.
- **Paso 5 con el parcial el mismo día:** el plan solo puede reservar el bloque de la entrega; el del parcial no cabe. Es comportamiento real del planificador, no una simulación.
- **Clave en el llavero:** tras la prueba, la clave de `tokenharbor2` quedó guardada en el llavero del sistema (`orbit/openai_api_key`). Se borra con «Olvidar clave» en Configuración. `%APPDATA%\orbit\llm.json` se restauró a su valor previo (Groq) al terminar.
- **Rama apilada:** #47 incluye los commits de #45; si #45 se fusiona antes, #47 se reduce a `72a6c3b`.

## Pendiente / fuera de mi área

- **ESCALA abierta** por tocar `crates/llm` (área de builder-nucleo): los cambios son `DailyQuota` + `x-ratelimit-*` + alias `openai` + `ORBIT_LLM_FALLBACK_MODEL`; todos con test y sin tocar contratos.
- QA (T29) debe repetir los pasos 3 y 5 **con el modelo real** y con el simulado; el TPD ya no debe mostrar el aviso engañoso.
