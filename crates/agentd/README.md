# agentd — servicio de agentes de Orbit

Servicio Rust (axum) que corre en el servidor Linux de la persona (D77–D81). La app de escritorio
lo llama; **las claves de los modelos viven solo aquí**, en variables de entorno. Nunca se envían
al repo, a la app ni a los registros.

## Qué hace

- **5 agentes con modelo + 1 orquestador (código):** Conversador (Rápido), Lector (Largo),
  Sintetizador y Clasificador (Medio), Planificador (Fuerte, con herramientas).
- **Cadena mínima:** `Lector → Sintetizador → Clasificador → Planificador`, cada paso con contrato
  de entrada/salida JSON validado y un evento SSE (agente, estado, resumen, modelo, tokens, ms).
- **Las 8 capas:** prompts en archivos (`prompts/`), RAG de la petición + reglas por perfil
  (`rules/`), herramientas registradas, token firmado de Vercel, guardias (máscara de datos
  sensibles, anti-inyección, topes), caché por huella, router con principal y respaldo + límites
  por plan y tope global, y registros sin contenido (`/metrics` y JSON lines).
- **Propone, no ejecuta:** el Planificador devuelve `acciones`; el servidor no toca los datos de
  la persona.

## Arranque rápido (local, sin claves)

```bash
# 1. Pruebas con proveedor simulado (sin red, sin claves)
cargo test -p agentd

# 2. Configuración y tokens
cp crates/agentd/agentd.example.toml crates/agentd/agentd.toml
cp crates/agentd/.env.example crates/agentd/.env
# edita agentd.toml: bind, rutas, auth; pon las claves en .env

# 3. Arranca
cd crates/agentd
cargo run -p agentd -- --config agentd.toml
```

Con Docker (contexto = raíz del repo, porque el crate reutiliza `crates/llm`):

```bash
cd crates/agentd
docker compose up --build -d
docker compose logs -f
```

## Contrato del JWT (para `apps/cloud`)

El servidor solo acepta el token firmado que emite Vercel. Debe cumplir:

```json
{
  "sub": "cuenta-opaca",
  "plan": "free | pro | team",
  "exp": 1765500000,
  "iat": 1765496400,
  "iss": "orbit",
  "aud": "agentd",
  "jti": "opcional"
}
```

- Firma **RS256** con la clave privada del emisor; el servidor tiene la pública
  (`auth.public_key_file`). HS256 existe solo para prueba local (secreto ≥ 32 bytes por variable).
- `exp` obligatorio (margen de 30 s). `iss`/`aud` se comprueban si están configurados.
- `plan` desconocido → **403**. Sin token o firma inválida → **401**. Claim faltante → **401**.
- Las cuotas se cuentan por `sub`: dos cuentas no comparten cupo.

Generar el par de claves para pruebas:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out jwt-private.pem
openssl rsa -pubout -in jwt-private.pem -out jwt-public.pem
# jwt-private.pem queda SOLO en Vercel (env var); jwt-public.pem va al servidor.
```

## API

### `POST /v1/run` — cadena completa (SSE)

Cabecera `Authorization: Bearer <jwt>`. Cuerpo (`deny_unknown_fields`):

```json
{ "profile": "abogado", "document": "texto del documento" }
```

o `{ "profile": "...", "text": "..." }` (uno de los dos, no ambos). Respuesta `text/event-stream`,
un JSON por evento:

```
data: {"type":"step","step":1,"agent":"lector","status":"running","summary":"","tokens_in":0,"tokens_out":0,"ms":0,"cached":false}

data: {"type":"step","step":1,"agent":"lector","status":"done","summary":"3 hechos, 1 fechas, 0 citas","model":"deepseek-v4.1-flash-1017","provider":"tokenharbor","tokens_in":812,"tokens_out":140,"ms":900,"cached":false}

data: {"type":"final","request_id":"...","result":{"acciones":[...],"respuesta":"..."},"actions":[...],"tokens_in":...,"tokens_out":...,"cost_usd":0.0,"cached_steps":0,"ms":...}
```

En fallo el último evento es `{"type":"error","message":"...","status":429}`. Un plan o un cuerpo
inválidos, o un documento demasiado grande, se rechazan **antes** de abrir el stream (4xx normal).

### `POST /v1/chat` — Conversador

```json
{ "profile": "abogado", "message": "¿Qué hago con un auto notificado?" }
```

Devuelve `{ "reply": "...", "tokens_in": n, "tokens_out": n, "cached": false }`.

### `GET /healthz`

Sin token. `{ "status":"ok", "ready":true, "missing_levels":[], "models":[...], "prompts":[...],
"limits":{...}, "cache_entries":0 }`. Nunca muestra claves; sí los nombres de variables que faltan.

### `GET /metrics`

Requiere `X-Metrics-Token: <valor de metrics_token_env>`. Contadores por agente y por modelo,
tokens, costo estimado, latencia y errores. Sin contenido de documentos.

## Herramientas que el Planificador puede proponer

`compute_deadline`, `create_item`, `schedule_block`, `schedule_reminder` (los nombres reales de
`apps/desktop/src/assistant/tools.ts`). Cada `argumentos` se valida contra su esquema; una acción
inválida falla el paso y el orquestador reintenta **una** vez.

## Seguridad

- Claves solo por variable de entorno; el `agentd.toml` lleva **nombres** (`key_env`), no valores, y
  rechaza campos desconocidos (un `key = "sk-..."` no pasa).
- URL de proveedor solo `https://` (validación de configuración + SSRF de `crates/llm`).
- Guardias: máscara de cédulas/cuentas/correos, documento entre delimitadores que no se pueden
  cerrar desde dentro, topes de tamaño y de pasos, salida JSON validada.
- Caché guarda solo respuestas, con TTL y límite; los registros no llevan texto.
- Contenedor: usuario sin privilegios, `read_only`, `cap_drop: ALL`, publica solo en loopback.
- El servidor nunca modifica datos de la persona: propone acciones.

## Qué falta (HUECO conocidos, T52)

- `crates/llm` no reenvía `max_tokens`; el tope de salida por petición se comprueba después de la
  respuesta y se corta con un error honesto. Falta un campo en `ChatRequest` (área de builder-núcleo,
  ESCALA abierta).
- **Precios de los modelos a 0.0:** no hay tarifa por proveedor, así que `cost_usd` siempre sale 0 y
  el **tope global de gasto no corta** todavía. Se rellena en `agentd.toml`
  (`input_cost_per_mtok` / `output_cost_per_mtok`) o con una tabla de precios.
- **Cuotas en memoria:** reiniciar `agentd` perdona el día. Falta persistirlas (SQLite o la reserva de
  `apps/cloud`).
- **Equipos:** el token solo lleva la cuenta, no los asientos, así que 400 000 tokens/día es por
  cuenta; `seats_included` es la costura para multiplicar por asiento cuando `apps/cloud` lo diga.
- **Reglas por perfil:** `rules/abogado.example.json` es **forma, no contenido**; en el servidor se
  copia el JSON real de reglas del núcleo (`crates/core` / `rules/tests`). No se escriben plazos a
  mano.
- **Modelos en `agentd.toml`**, no en un `models.toml` aparte como decía el brief: un solo archivo
  de configuración con la misma validación (claves solo por nombre de variable).
- RAG: solo el documento de la petición y `rules/<perfil>.json`; no hay índice persistente.
- La app aún no consume este servicio (otra rama); el contrato SSE de arriba es el acordado.
- No se ha construido la imagen Docker en este equipo (sin Docker en el sandbox de la tarea).
