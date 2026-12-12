# T48 — builder-nucleo — EN PAUSA

**Tiempo usado:** ~35 de 300 min · **Rama / commit:** `feat/t48-cloud` @ `204cf8a` · [PR #48 en borrador](https://github.com/MarcozVD/orbit/pull/48).

## Pausa

T48 queda en pausa por orden de la persona. El trabajo disponible está guardado en el commit local `204cf8a` de `feat/t48-cloud`. Ese commit ya estaba publicado en el PR #48 en borrador antes de la orden de pausa. Al recibir la orden, se actualizó este handoff como punto de reanudación.

Al reanudar, retomar desde ese commit. La implementación, sus decisiones y la evidencia están abajo. Quedan por hacer el despliegue Vercel por la persona, el smoke test Stripe alojado y la repetición de PostgreSQL que pidió P2 para la fusión. El líder avisará cuando la persona pase al frontend de la landing.

## Qué se hizo

- `apps/cloud` contiene la función serverless TypeScript para Node 22 y su configuración Vercel. El lockfile contiene el nuevo proyecto. `pg@8.23.1` y `@types/pg@8.23.1` fueron aprobados por el usuario.
- Registro con UUID de cuenta compartible y UUID de acceso privado. Contraseña derivada con scrypt, tokens opacos almacenados por su digest, hasta diez sesiones de 30 días y recuperación sin correo mediante código de un solo uso que revoca las sesiones.
- Catálogo único Gratis, Pro y Equipos. Derechos por cuenta y contexto de equipo en `GET /v1/entitlements`. Mejoras manuales inmediatas y degradaciones a siete días. La gracia por impago en Stripe dura hasta siete días y respeta la cancelación programada.
- Un equipo por cuenta propietaria y cinco asientos, incluido el propietario. Roles, invitaciones dirigidas a cuenta con 72 h de vigencia, alta al aceptar, revocación, salida y auditoría atómica. Degradar un equipo deja accesible su histórico.
- Reserva de tokens antes de llamar al modelo y liquidación posterior mediante recibo, con idempotencia y rollback de los dos contadores. Cupo de 100.000 por cuenta de pago y 300.000 por equipo por día UTC. Un límite agotado devuelve `429 quota_exhausted` con hora de reinicio.
- Stripe de prueba mediante Checkout y portal. Webhook con HMAC de cuerpo original, ventana de cinco minutos, deduplicación y reconciliación contra la suscripción actual de Stripe. Modo declarado `manual` sin clave Stripe.
- Validación estricta, CORS exacto, cabeceras seguras, rate limit por red IPv4/IPv6 e identificador privado de acceso, límite de scrypt por instancia y limpieza diaria autenticada. Rol PostgreSQL restringido documentado para auditorías append-only.
- Contrato TypeScript exportado en `@orbit/cloud/contract`, `apps/cloud/.env.example` y `apps/cloud/README.md`. Datos de trabajo locales. Integración de desktop, landing y servicio de modelo queda para sus tareas.

## Evidencia

- `bash scripts/check.sh` con Git Bash → verde. Su puerta recursiva ejecutó typecheck y las 13 pruebas cloud más los checks existentes.
- `pnpm --filter @orbit/cloud test` con `ORBIT_TEST_DATABASE_URL` de un PostgreSQL 18.3 temporal con TLS → 13/13. Pruebas de carrera de recuperación, último asiento y cuota, roles, aislamiento de cuentas/equipos, reenvíos y firma Stripe, rotación de IP y retención.
- `pnpm --filter @orbit/cloud migrate`, dos veces sobre base nueva → ambas correctas. `pnpm --filter @orbit/cloud run prune` ejecutado en base temporal. Smoke del entrypoint Vercel → registro, login, derechos, plan manual, equipo y limpieza con rol restringido. El rol de aplicación no pudo borrar la auditoría.
- Compilación local con `@vercel/node@39.0.1` → función `nodejs22.x`. Transformación con `@vercel/routing-utils@6.6.2` → una sola captura de ruta y query sin parámetro extra.
- `git diff --check` → limpio. Diff limitado a `apps/cloud` y `pnpm-lock.yaml`.

## Criterio de aceptación

- [x] API de registro, login, recuperación, catálogo, planes, equipos y auditoría.
- [x] Contadores diarios y límites atómicos con aislamiento por cuenta y equipo.
- [x] Postgres, SQLite en memoria y migración repetible.
- [x] Adaptador Stripe test con firma, deduplicación y modo manual verificados con transporte de prueba.
- [x] Configuración Vercel, guía y PR #48.
- [ ] NO EJECUTADO · Stripe con sandbox alojado y despliegue Vercel. El usuario conserva ambos entornos.
- [x] P2 · segunda ronda APROBADA sin hallazgos bloqueantes ni mayores abiertos. Quien fusione debe repetir la suite PostgreSQL y adjuntar la salida. Esta entrega anexa la ejecución del builder.

## Despliegue

Proyecto Vercel `orbit-cloud`, Root Directory `apps/cloud`, Node.js 22. Preparar PostgreSQL dedicado y ejecutar `pnpm --filter @orbit/cloud migrate` desde la raíz del monorepo. Con las variables cargadas por el usuario, ejecutar `vercel link --project orbit-cloud` y `vercel deploy --prod` desde la raíz. Comprobar `GET /v1/plans` en el dominio desplegado.

Obligatorias: `DATABASE_URL`, `ORBIT_ALLOWED_ORIGINS`, `ORBIT_RATE_KEY`, `ORBIT_SERVICE_KEY`, `ORBIT_OPERATOR_KEY`, `CRON_SECRET`. Con Stripe test: `STRIPE_TEST_SECRET_KEY`, `STRIPE_TEST_WEBHOOK_SECRET`, `STRIPE_TEST_PRO_PRICE_ID`, `STRIPE_TEST_TEAM_PRICE_ID`, `STRIPE_TEST_PORTAL_CONFIG_ID`, `ORBIT_BILLING_RETURN_URL`.

## Ruta de demo

T48 no añade pasos al guion actual. NO EJECUTADO el recorrido nativo de desktop. Regresión cubierta por la puerta del repositorio y smoke del servicio con Postgres temporal.

## Atajos tomados

Ninguno. Stripe sintético es fixture de pruebas. Los importes comerciales se dejan abiertos porque no están definidos en IDEA §23.

## Preguntas abiertas

- Integración futura del proveedor de modelo y clientes con el contrato de T48. Configurar precios y portal de prueba en el entorno del usuario.
- El caso excepcional de Checkout sin respuesta confirmada durante más de 23 h requiere conciliación operativa en Stripe antes de liberar el intento.

## Revisión P2

Claude Sonnet, revisor de seguridad de solo lectura, emitió **APROBADO** en ronda 2 sobre el diff de `204cf8a`. Cerró los tres hallazgos mayores con ID privado y límite de credenciales, agrupación IPv6 y límites de recursos, cron autenticado, y reintentos serializables con jitter. Confirmó el código y reportó que no reprodujo por su cuenta ni Postgres ni Vercel. El builder verificó ambos localmente y adjunta el TAP de PostgreSQL. La condición del revisor para quien fusione es repetir la misma suite PostgreSQL y adjuntar su salida.

Seguimiento menor: ventana fija de intentos, conciliación excepcional de Checkout pendiente, RLS y script automatizado de roles, alcance del bearer del servicio de modelo, gestión de credenciales y borrado de cuenta, y separar los límites de las rutas internas cuando crezca el tráfico. El smoke de permisos del builder verificó el rol de aplicación con auditoría sin UPDATE ni DELETE.

## Salida cruda · suite PostgreSQL 18.3 con TLS

Comando: `pnpm --filter @orbit/cloud test` con `ORBIT_TEST_DATABASE_URL` de la base local temporal.

```text

> @orbit/cloud@0.1.0 test C:\Users\mvale\Documents\orbit-wt\t48-cloud\apps\cloud
> node --disable-warning=ExperimentalWarning --experimental-strip-types --test test/*.test.ts

TAP version 13
# Subtest: catalog and deterministic plan transitions at the grace boundary
ok 1 - catalog and deterministic plan transitions at the grace boundary
  ---
  duration_ms: 848.8768
  type: 'test'
  ...
# Subtest: manual billing reports mode, denies self-upgrade and downgrades without touching account data
ok 2 - manual billing reports mode, denies self-upgrade and downgrades without touching account data
  ---
  duration_ms: 1824.1938
  type: 'test'
  ...
# Subtest: registration issues unique identifiers, login and recovery protect credentials and revoke sessions
ok 3 - registration issues unique identifiers, login and recovery protect credentials and revoke sessions
  ---
  duration_ms: 12279.583
  type: 'test'
  ...
# Subtest: CORS, malformed inputs, body limits and IP rate limits fail closed
ok 4 - CORS, malformed inputs, body limits and IP rate limits fail closed
  ---
  duration_ms: 1337.0771
  type: 'test'
  ...
# Subtest: authentication rate limits survive IP rotation and combine IPv6 addresses from the same network
ok 5 - authentication rate limits survive IP rotation and combine IPv6 addresses from the same network
  ---
  duration_ms: 13086.7039
  type: 'test'
  ...
# Subtest: login keeps at most ten sessions and the scheduled cleanup requires its own key
ok 6 - login keeps at most ten sessions and the scheduled cleanup requires its own key
  ---
  duration_ms: 21499.3035
  type: 'test'
  ...
# Subtest: Stripe test adapter rejects live and malformed configuration
ok 7 - Stripe test adapter rejects live and malformed configuration
  ---
  duration_ms: 2.453
  type: 'test'
  ...
# Subtest: signed webhook binds Checkout to one account, retries failures and reconciles against current Stripe state
ok 8 - signed webhook binds Checkout to one account, retries failures and reconciles against current Stripe state
  ---
  duration_ms: 3647.2279
  type: 'test'
  ...
# Subtest: expired Checkout can be replaced, but completed Checkout waits for reconciliation
ok 9 - expired Checkout can be replaced, but completed Checkout waits for reconciliation
  ---
  duration_ms: 3244.5897
  type: 'test'
  ...
# Subtest: invitations are user-bound, single-use, expiring and scoped to the team
ok 10 - invitations are user-bound, single-use, expiring and scoped to the team
  ---
  duration_ms: 6092.9297
  type: 'test'
  ...
# Subtest: team roles protect owners, admins and audit trail
ok 11 - team roles protect owners, admins and audit trail
  ---
  duration_ms: 8995.2808
  type: 'test'
  ...
# Subtest: competing invite accepts never overbook the last seat
ok 12 - competing invite accepts never overbook the last seat
  ---
  duration_ms: 11336.7328
  type: 'test'
  ...
# Subtest: meter is account- and team-scoped, atomic, idempotent and resets at UTC midnight
ok 13 - meter is account- and team-scoped, atomic, idempotent and resets at UTC midnight
  ---
  duration_ms: 22650.6389
  type: 'test'
  ...
1..13
# tests 13
# suites 0
# pass 13
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 51886.6349
```

## Limpieza

PostgreSQL temporal detenido y worktree limpio. La política de ejecución bloqueó el borrado recursivo de la carpeta de pruebas `%TEMP%/orbit-t48-pg-571b50de-2994-4e95-90fe-f7c8ce89572c`. Quedó fuera del repositorio y contiene solo datos de prueba y artefactos locales. Handoff guardado en el repo principal.
