# agentd — servicio de agentes de Orbit

Servicio Rust (axum) con [arranque local en Orbit de escritorio](#uso-local-con-orbit-de-escritorio-t55)
y modo servidor Linux (D77–D81). Las credenciales se leen en Rust y permanecen fuera del WebView.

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

## Ensayar el modo servidor en loopback (RS256, sin claves de modelo)

```bash
# 1. Pruebas con proveedor simulado (sin red, sin claves)
cargo test -p agentd

# 2. Configuración y tokens
cp crates/agentd/agentd.example.toml crates/agentd/agentd.toml
cp crates/agentd/.env.example crates/agentd/.env
cd crates/agentd
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out jwt-private.pem
openssl pkey -in jwt-private.pem -pubout -out jwt-public.pem
# Cambia public_key_file a "jwt-public.pem" y comenta records_file para el humo local.
# Exporta las variables de modelo al proceso si vas a hacer llamadas reales.
cargo run -p agentd -- --config agentd.toml
```

## Verificación T53 en Linux

Desde la raíz del repo, construye con `Cargo.lock` y las imágenes base fijadas por digest.

```bash
docker build -f crates/agentd/Dockerfile -t orbit-agentd:local .
cd crates/agentd
cp agentd.example.toml agentd.toml
cp .env.example .env
# Coloca jwt-public.pem con la clave pública del emisor. Debe ser legible por UID 10001.
# Puedes dejar vacías las variables de proveedor para comprobar el arranque.
docker compose config --quiet
docker compose up -d --no-build --wait
docker compose ps
test "$(curl -fsS http://127.0.0.1:8787/healthz)" = '{"status":"ok"}'
docker inspect --format '{{.HostConfig.ReadonlyRootfs}} {{json .HostConfig.CapDrop}} {{json .HostConfig.SecurityOpt}}' "$(docker compose ps -q agentd)"
docker compose exec -T agentd ldd /usr/local/bin/agentd
```

Compose enlaza `0.0.0.0:8787` dentro del contenedor y publica el puerto en el loopback del host.
El volumen de registros debe admitir escritura por UID 10001. Las variables de modelo vacías
cuentan como ausentes. Un nivel sin proveedor responde 503 al intentar usarlo.

### TLS y límite por IP

Ejecuta Caddy en el host, con `AGENTD_DOMAIN` en el entorno del servicio. El DNS del dominio debe
apuntar al host y Caddy debe recibir tráfico en 80 y 443 para emitir el certificado. El ejemplo
limita a 30 peticiones por minuto por IP de conexión directa. Si hay otro proxy delante de Caddy,
revisa el origen de la IP antes de habilitar el límite en producción.

Desde `crates/agentd`, con `xcaddy` disponible:

```bash
xcaddy build v2.11.9 --with github.com/mholt/caddy-ratelimit@5625512f24f6f59d6f64fb3aafe5eecff0b286db
./caddy list-modules | grep -Fx http.handlers.rate_limit
AGENTD_DOMAIN=agentd.example.com ./caddy validate --config Caddyfile.example --adapter caddyfile
# En T53, configura el dominio real en el servicio Caddy y usa Caddyfile.example como base.
test "$(curl -fsS "https://$AGENTD_DOMAIN/healthz")" = '{"status":"ok"}'
test "$(curl -sS -o /dev/null -w '%{http_code}' "https://$AGENTD_DOMAIN/metrics")" = 404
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
  (`auth.public_key_file`). Para pruebas locales, HS256 requiere `auth.allow_hs256_dev = true`
  y un secreto de 32 bytes o más en `auth.hs256_secret_env`.
- `iss`, `aud`, `iat` y `exp` son obligatorios. Vigencia máxima de 1 h con margen de reloj de 30 s.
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
inválidos, un documento demasiado grande o un límite de concurrencia se rechazan antes de abrir
el stream. Si la cadena supera su plazo de 180 s (configurable), termina con un evento de error 504.
Cerrar la conexión cancela el trabajo local y libera los permisos de concurrencia.

### `POST /v1/chat` — Conversador

```json
{ "profile": "abogado", "message": "¿Qué hago con un auto notificado?" }
```

Devuelve `{ "reply": "...", "tokens_in": n, "tokens_out": n, "cached": false }`.

### `GET /healthz`

Público, devuelve exactamente `{"status":"ok"}` como confirmación de que el proceso responde.

### `GET /metrics`

Disponible desde loopback. Requiere `X-Metrics-Token` con el valor de `metrics_token_env`, de
al menos 32 caracteres. Incluye contadores por agente y modelo, diagnósticos de proveedores y
prompts, y presupuesto del día. Los registros y las métricas omiten el contenido del documento.

## Herramientas que el Planificador puede proponer

`compute_deadline`, `create_item`, `schedule_block`, `schedule_reminder` (los nombres reales de
`apps/desktop/src/assistant/tools.ts`). Cada `argumentos` se valida contra su esquema; una acción
inválida falla el paso y el orquestador reintenta **una** vez.

## Seguridad

- Claves solo por variable de entorno; el `agentd.toml` lleva **nombres** (`key_env`), no valores, y
  rechaza campos desconocidos (un `key = "sk-..."` no pasa).
- URL de proveedor solo `https://` (validación de configuración + SSRF de `crates/llm`).
- Guardias: enmascarado heurístico de algunos formatos de cédula y cuenta, además de correos.
  Puede dejar pasar nombres, teléfonos, direcciones y números sin los prefijos esperados. La
  salida de cada paso sigue el contrato JSON y puede pasar al siguiente. El documento se
  delimita como dato. Hay topes de tamaño y de cantidad de pasos.
- La caché usa la huella de la cuenta y la entrada. Guarda la respuesta del agente (que puede
  incluir extractos) por un máximo de 600 s con la configuración de ejemplo, sin guardar el
  texto de entrada como tal.
- Contenedor: usuario sin privilegios, `read_only`, `cap_drop: ALL`, publica solo en loopback.
- El servidor nunca modifica datos de la persona: propone acciones.

### Presupuesto

El presupuesto global diario de tokens se comprueba con cada llamada, incluso al cambiar al
proveedor de respaldo. La cuota de la cuenta y el presupuesto global se reservan en la misma
operación. El servidor envía `max_tokens` y corta cuerpos de proveedor mayores a 1 MiB. Ajusta
la reserva con el uso que informa el proveedor. Si la llamada pudo facturarse y el uso queda
sin confirmar, conserva la estimación. Activar el tope opcional en USD requiere precios
positivos de entrada y salida en todos los modelos.

## Pendientes de T52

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
- El build y el humo de Docker con Caddy quedan para T53. P2 se repite antes de desplegar.
## Uso local con Orbit de escritorio (T55)

Orbit de escritorio arranca `agentd` dentro del mismo proceso. Escucha en un puerto dinámico
de `127.0.0.1` y termina al cerrar Orbit. La app guarda `agentd.token` en sus datos locales
con permisos del usuario. El WebView pide tokens firmados que duran dos minutos y conserva
el secreto de firma fuera de JavaScript.

### Configurar los modelos

1. Cierra Orbit. Abre `%USERPROFILE%\.config\orbit` en Windows o `~/.config/orbit` en macOS/Linux.
   Crea la carpeta si falta.
2. Usa el llavero de Configuración de Orbit o crea ahí `agentd.env`. Escribe una entrada por
   línea, sin comillas, de las que tengas. Se aceptan comentarios en líneas que empiezan por `#`.
   Guarda el archivo fuera del checkout y limita su lectura a tu usuario.

   ```dotenv
   TOKENHARBOR_API_KEY=
   TOKENROUTER_API_KEY=
   GROQ_API_KEY=
   ```

   Una credencial basta para cubrir los niveles del plantel predeterminado. Los cinco agentes
   conservan funciones distintas si comparten modelo. El llavero de proveedores compatibles
   se usa solo cuando Configuración apunta al endpoint de Tokenharbor o TokenRouter. Para
   transcribir con Whisper, configura Groq en el asistente. La clave de Groq puede venir del
   llavero o de `agentd.env`. Hablar usa el micrófono y una voz española instalada en el sistema.
3. Reinicia Orbit. Para personalizar niveles o reglas, copia [agentd.local.toml](agentd.local.toml)
   a la misma carpeta y edita esa copia. Los niveles personalizados respetan los destinos
   configurados y las credenciales se limitan a sus endpoints conocidos.

En el plantel local, Rápido, Medio y Largo usan DeepSeek de pago en Tokenharbor
(`deepseek-v4.1-flash-1017`) con respaldo DeepSeek Free en TokenRouter
(`deepseek/deepseek-v4.1-flash-1017-free`). Fuerte usa Groq
(`openai/gpt-oss-120b`) con respaldo Tokenharbor.

La coordinación y la aplicación de propuestas ocurren en el equipo. El texto de la petición
viaja al proveedor de modelo configurado. La app avisa antes de enviarlo. El servicio propone
acciones y la app las valida y aplica después de que la persona confirme.

### Ejecutar el binario aparte

`cargo run -p agentd -- --local` usa el mismo archivo de credenciales y escucha por defecto
en `127.0.0.1:8787`. Defina `AGENTD_LOCAL_SECRET` en la sesión con un secreto aleatorio de
al menos 32 bytes. Puede indicar otra plantilla con `--local --config <archivo>`. Para llamar
al binario por HTTP, el cliente debe firmar con ese secreto y los claims
`sub=orbit-desktop`, `plan=free`, `iss=orbit-local`, `aud=agentd-local`, `iat` y `exp`
en segundos. Tauri administra su propio servicio y secreto. El binario separado se usa para
pruebas o clientes locales.

Con `Accept: text/event-stream`, `POST /v1/chat` emite la misma forma `step`/ `final`/
`error` de `POST /v1/run`. El cliente JSON de chat sigue disponible. Para recorrer los cinco
agentes por `/v1/run`, envía `profile`, `document` e `instruction`; la solicitud histórica de
solo documento conserva cuatro pasos.

Los tokens locales HS256 sirven únicamente en la instancia local explícita. El arranque
de producción usa RS256 y su contrato de identidad existente.
