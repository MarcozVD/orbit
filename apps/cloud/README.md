# Orbit Cloud

API TypeScript para cuentas, planes, equipos y medición. Orbit sigue siendo local-first. La base de nube guarda identificadores de cuenta, credenciales derivadas, plan, equipo, uso y referencias de facturación. Los perfiles, archivos de trabajo y conversaciones se mantienen en el cliente. Sync y servicios incluidos se anuncian como derechos de plan. Su integración con escritorio y el proveedor de modelo queda para otra entrega.

## Despliegue en Vercel

1. Crea una base PostgreSQL dedicada por entorno. Aplica migraciones con el rol propietario de la base. Para un servicio como Neon, el runtime puede usar la URL del pooler y las migraciones pueden usar la conexión directa. Retira los parámetros SSL de la URL copiada. El cliente exige TLS con verificación de certificado.
2. Desde la raíz del monorepo, ejecuta la migración con `DATABASE_URL` disponible en la sesión y comprueba el resultado. Correr la migración de nuevo conserva los datos. Aplica migraciones desde una sola sesión operativa por entorno.
3. En Vercel, crea o importa un proyecto llamado `orbit-cloud`. Selecciona **Other**, **Root Directory** `apps/cloud` y Node.js **22.x**. Usa la detección del monorepo pnpm y sus comandos por defecto. Carga las variables en el entorno correspondiente y usa una base distinta para Preview.
4. Vincula y despliega desde la raíz del monorepo con la CLI de Vercel y tu cuenta. Verifica `GET /v1/plans` en el URL desplegado. Debe responder 200 con `free`, `pro`, `team` y el modo de facturación.

```sh
pnpm install --frozen-lockfile
pnpm --filter @orbit/cloud migrate
vercel link --project orbit-cloud
vercel deploy --prod
```

[Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js) · [Monorepos](https://vercel.com/docs/monorepos) · [Vercel CLI](https://vercel.com/docs/cli/deploy)

| Variable | Uso |
|---|---|
| `DATABASE_URL` | URL PostgreSQL dedicada, con TLS. Usar el rol de migración localmente y un rol de aplicación con permisos de lectura/escritura sobre las tablas en Vercel. |
| `ORBIT_ALLOWED_ORIGINS` | Orígenes exactos de Orbit separados por coma. Incluir el de landing y, si aplica, `tauri://localhost` y `http://tauri.localhost`. |
| `ORBIT_RATE_KEY` | Clave para derivar identificadores temporales de rate limit. |
| `ORBIT_SERVICE_KEY` | Clave del servicio que reserva y liquida uso. |
| `ORBIT_OPERATOR_KEY` | Clave del operador que asigna planes manualmente. |
| `CRON_SECRET` | Clave que Vercel envía al ejecutar la limpieza diaria. |
| `ORBIT_AGENT_JWT_PRIVATE_KEY` | PEM privado RSA de al menos 2048 bits. Variable secreta obligatoria. La API devuelve 503 si falta o es inválida. |
| `STRIPE_TEST_SECRET_KEY` | Opcional. Vacía activa modo manual. Con Stripe, solo claves de prueba. |
| `STRIPE_TEST_WEBHOOK_SECRET` | Secreto de firma del endpoint Stripe de prueba. |
| `STRIPE_TEST_PRO_PRICE_ID` | Precio recurrente de prueba para Pro. |
| `STRIPE_TEST_TEAM_PRICE_ID` | Precio recurrente de prueba para Equipos, distinto del de Pro. |
| `STRIPE_TEST_PORTAL_CONFIG_ID` | Configuración del portal de clientes en Stripe de prueba. |
| `ORBIT_BILLING_RETURN_URL` | URL HTTPS de retorno del Checkout y portal, en un origen autorizado. |

Genera las cuatro claves de forma independiente con 32 bytes aleatorios, en base64url sin relleno. Guarda los valores mediante variables de entorno o el gestor de secretos. Prepara el esquema antes de arrancar la función. Mantén activadas las variables de sistema de Vercel para aplicar límites por IP. Si necesitas retirar un deployment, revierte la versión de la función y conserva el esquema y sus datos.

Para el rol de aplicación, concede `USAGE` en el esquema dedicado y `SELECT`, `INSERT`, `UPDATE` y `DELETE` en sus tablas operativas. Concede únicamente `SELECT` e `INSERT` sobre `team_audit` y `manual_plan_audit`. Usa un rol separado para ejecutar migraciones.

## Integración

Tipos de petición y respuesta en [contrato TypeScript](src/contract.ts), exportado como `@orbit/cloud/contract`. Las rutas protegidas aceptan `Authorization: Bearer <token>`. Escribe JSON con `Content-Type: application/json`. Errores devuelven `code` y `message`. El cliente puede traducir por código.

| Ruta | Uso |
|---|---|
| `GET /v1/plans` | Catálogo público desde la tabla única de planes. `maxProfiles: null` significa ilimitados. Los importes comerciales siguen pendientes de definición. |
| `POST /v1/auth/register` | Envía `password` (12–128 caracteres y máximo 256 bytes UTF-8). Devuelve 201 con `accountId` compartible, `loginId` privado y `recoveryCode`. |
| `POST /v1/auth/login` | Envía `loginId` y `password`. Devuelve `token`, `expiresAt` y `accountId`. |
| `POST /v1/auth/recover` | Envía `loginId`, `recoveryCode` y la nueva `password`. Devuelve un código nuevo y revoca todas las sesiones anteriores. |
| `POST /v1/auth/logout` | Revoca el token actual. |
| `GET /v1/entitlements` | Plan efectivo y transición próxima. Con `?teamId=…` aplica derechos del propietario a ese contexto y devuelve rol, estado y `canUseIncludedModel`. |
| `POST /v1/agent-token` | Canjea una sesión de cuenta por `{ token, expiresAt }` para `agentd`. Acepta un cuerpo JSON opcional con `{ teamId? }`. |
| `GET /v1/teams` / `POST /v1/teams` | Lista equipos propios y asignados, o crea uno con `name`. |
| `GET /v1/teams/{teamId}` | Equipo, rol, miembros, asientos y estado. |
| `POST /v1/teams/{teamId}/invitations` | Invita con `accountId` y `role`. Comparte el token con su destinatario por un canal privado. |
| `DELETE /v1/teams/{teamId}/invitations/{accountId}` | Revoca una invitación. |
| `POST /v1/invitations/accept` | Acepta con `token` desde la sesión del destinatario. |
| `PATCH /v1/teams/{teamId}/members/{accountId}` | Cambia `role`. |
| `DELETE /v1/teams/{teamId}/members/{accountId}` | Quita el miembro o permite salir al propio miembro. |
| `GET /v1/teams/{teamId}/audit` | Auditoría del equipo. Acepta `limit` de 1 a 100 y `before` con el cursor anterior. |
| `POST /v1/billing/checkout` | Devuelve URL de Checkout de prueba para `plan: "pro"` o `"team"`. |
| `POST /v1/billing/portal` | Devuelve URL de portal de prueba para la suscripción de la cuenta. |
| `POST /v1/operator/plan` | Modo manual. Envía `accountId` y `plan` con la clave de operador como bearer. |

La contraseña se deriva con scrypt y sal aleatoria. Guarda el `loginId` y el código de recuperación en un gestor de contraseñas. El código de 256 bits se entrega una vez y se rota al usarlo. Si se pierde junto con la contraseña, la cuenta es irrecuperable. Cada sesión vence en 30 días y una cuenta puede conservar diez sesiones simultáneas. El cliente de escritorio debe guardar el token en el llavero del sistema. La API no admite cookies. El origen HTTP de Tauri es un origen virtual de WebView en Windows. La API desplegada usa HTTPS.

Equipos tiene cinco asientos, incluido el propietario, y permite un equipo por cuenta propietaria. Roles JSON `owner`, `admin`, `member`, `viewer`. Propietario y admin auditan. El administrador gestiona miembros y lectores. El propietario también gestiona administradores y conserva su rol. Una invitación dura 72 horas y ocupa un asiento al aceptarse. Tras degradar, el equipo queda archivado para lectura y permite revocar invitaciones, quitar miembros o salir.

Un gestor puede comprobar si es invitable un UUID de cuenta que ya conoce. En el equipo circula el `accountId` compartible. El `loginId` privado se entrega al registrar y no aparece en equipos ni auditoría.

### Token para `agentd`

1. La app inicia sesión en Cloud y conserva el bearer de sesión en el llavero. Solicita `POST /v1/agent-token` con ese bearer y, si el usuario trabaja en un equipo, envía `{ "teamId": "…" }`.
2. Cloud emite un JWT RS256 de diez minutos con `iss=orbit`, `aud=agentd`, `sub` igual al `accountId` opaco, `plan` efectivo, `iat`, `exp` y un `jti` nuevo. Incluye `teamId` solo al autorizar el contexto de equipo. El encabezado lleva un `kid` derivado del SHA-256 de la clave pública SPKI.
3. La app mantiene el JWT en memoria y lo envía como `Authorization: Bearer <JWT>` a `/v1/chat` o `/v1/run` de `agentd` por HTTPS. Renueva al vencer `expiresAt`. Cerrar sesión impide renovar. Los JWT emitidos siguen siendo válidos hasta su vencimiento más la tolerancia de reloj de `agentd` (30 segundos).

Pro y Equipos pueden pedir un token personal. Propietarios, administradores y miembros pueden pedir un token con plan `team` para un equipo activo. Cloud autoriza ese contexto y `agentd` aplica sus cupos por `sub`. El emisor devuelve `403 model_unavailable` para Gratis sin contexto de equipo, `403 forbidden` para lectores y `403 team_required` para miembros de un equipo archivado. Conserva el `404 not_found` de las rutas de equipo cuando falta el equipo o la membresía y devuelve `401 unauthorized` para una sesión ausente, vencida o revocada. La ruta comparte el límite sensible de 15 solicitudes por minuto y red.

Genera un par por entorno con `node apps/cloud/scripts/generate-agent-keys.mjs`. El script crea `private.pem` y `public.pem` en un directorio nuevo bajo tu carpeta de usuario e imprime solo el directorio. Carga el contenido de `private.pem`, con sus saltos de línea, como `ORBIT_AGENT_JWT_PRIVATE_KEY` en Vercel. Guarda la copia privada en tu gestor de secretos. Copia `public.pem` al servidor de `agentd` y configura:

```toml
[auth]
alg = "RS256"
issuer = "orbit"
audience = "agentd"
public_key_file = "/etc/orbit/jwt-public.pem"
```

Esta versión de `agentd` carga una sola clave pública al arrancar. Para rotar, coordina el cambio de la variable en Cloud, el archivo público y el reinicio de `agentd` en una ventana de mantenimiento. La app deberá solicitar un token firmado con la clave nueva si `agentd` rechaza el anterior. `kid` identifica la clave del emisor.

### Medición del modelo

El servicio de modelo llama `POST /v1/internal/usage/reserve` antes de contactar al proveedor. Envía el bearer de la cuenta, `X-Orbit-Service-Key` y `{ requestId, maxTokens, teamId? }`. Genera un UUID por llamada prevista y calcula un límite superior de tokens de entrada y salida. Si recibe `replayed: true`, la reserva ya existe y el servicio debe recuperar su operación previa. Solo inicia el proveedor con una reserva nueva. El desktop no recibe la clave interna.

Tras conocer el consumo, llama `POST /v1/internal/usage/settle` con la misma clave interna y `{ reservationId, actualTokens }`. Si el proveedor confirma que no hubo consumo, liquida con cero. Si la ejecución quedó incierta, la reserva mantiene el máximo para proteger el cupo. Contador diario por cuenta de 100.000 tokens en planes de pago, compartido entre contexto personal y equipos. Los equipos tienen además 300.000 tokens diarios compartidos. El día empieza a las 00:00 UTC. Ante `429 quota_exhausted`, muestra el mensaje y `resetsAt` y termina la operación del modelo.

El servicio de modelo es backend de confianza y recibe el bearer de usuario para esta operación. Rota la clave interna actualizando el servicio y Vercel en la misma ventana operativa. Las reservas en curso se pueden liquidar con la clave nueva y el `reservationId` existente.

### Stripe de prueba y modo manual

Sin clave Stripe, `billingMode: "manual"`. El operador aplica mejoras de inmediato y programa degradaciones a siete días. Cada cambio queda en auditoría. Repetir una degradación pendiente conserva su fecha. Checkout y portal indican modo manual.

En Stripe, crea dos precios recurrentes de prueba y configura un portal de prueba con ambos precios, cambio de plan, cantidades fijas y cancelación al cierre del periodo. Registra `POST https://<dominio-cloud>/v1/billing/stripe/webhook` como endpoint de eventos snapshot con API `2026-11-18.endive` y selecciona `customer.subscription.created`, `customer.subscription.updated` y `customer.subscription.deleted`. Usa datos ficticios de Stripe. El endpoint valida la firma sobre el cuerpo original, aplica una ventana de cinco minutos y guarda cada ID procesado de forma atómica. La suscripción consultada en Stripe decide el plan, incluso si un evento llega fuera de orden.

Si Stripe reporta impago, conserva el plan hasta siete días desde el primer evento conciliado, acotado por cancelación. Cancelación al fin del periodo programa el paso a Gratis. Una cancelación efectiva quita el plan de inmediato. Los cambios Pro/Equipos se aplican cuando Stripe cambia el precio activo. Si una solicitud de Checkout queda en estado incierto y vence la ventana local de idempotencia, concilia esa sesión en Stripe antes de intervenir en la fila pendiente.

[Portal de clientes](https://docs.stripe.com/customer-management/configure-portal) · [Firmas y reintentos de webhooks](https://docs.stripe.com/events/manage-webhook-endpoints)

## Verificación y mantenimiento

```sh
pnpm --filter @orbit/cloud typecheck
pnpm --filter @orbit/cloud test
bash scripts/check.sh
```

La suite aplica las mismas migraciones y consultas sobre SQLite en memoria. Para correr los mismos casos en PostgreSQL, prepara una base local con TLS llamada `orbit_cloud_test` y configura `ORBIT_TEST_DATABASE_URL`. Cada caso crea su propio esquema temporal. Las pruebas Stripe usan eventos firmados y un transporte sintético. El smoke test de Stripe real requiere una cuenta y claves de prueba.

Para probar el contrato contra el verificador de `agentd`, ejecuta desde la raíz:

```bash
cargo build --locked -p agentd
ORBIT_TEST_AGENTD_BIN="$(pwd)/target/debug/agentd" pnpm --filter @orbit/cloud test:agentd-contract
```

En Windows usa la ruta absoluta a `agentd.exe` en `ORBIT_TEST_AGENTD_BIN`. La prueba arranca el binario en loopback, firma con un par efímero y cubre aceptación, caducidad, vida máxima y algoritmo. No requiere claves de proveedor.

Vercel ejecuta la limpieza a diario mediante `GET /v1/internal/prune` con el bearer `CRON_SECRET`. Para correr la misma limpieza manualmente, usa `pnpm --filter @orbit/cloud run prune` con el rol de aplicación. Elimina sesiones e invitaciones vencidas, rate limits con más de un día y recibos, contadores y deduplicación Stripe con más de 35 días. Conserva las cuentas, equipos y su auditoría.
