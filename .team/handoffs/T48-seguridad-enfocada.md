# Revisión enfocada de seguridad · apps/cloud (main) · APROBADO para desplegar (2026-12-11 ~22:00)

Sin BLOQUEANTES ni MAYORES. Lectura de código, sin ejecutar pruebas.

## Menores (aceptables para la demo)
- `crypto.ts:~63`: atacante distribuido puede ocupar las 2 plazas scrypt de una instancia (503 `service_busy` a logins legítimos). Si molesta: cola corta con espera.
- `http.ts:~85`: rate limit de ventana fija crea una fila por cubo; rotar IPv6 /64 infla `rate_limits` hasta el `prune` de 24 h. Si crece: retención de 2 h en `retention.ts`.

## Verificado
Autenticación (scrypt N=2^16 r=8 p=2, tiempo constante, trabajo igual con cuenta inexistente, `loginId` secreto, límites por IP y por `loginId`, tokens de 256 bits guardados como SHA-256, recover revoca sesiones); autorización de equipos (404 a no miembros, `requireManager`, invitaciones atadas a la cuenta destinataria); claves internas distintas y de 43 caracteres base64url, falla cerrada con 503 si faltan, comparación en tiempo constante, `X-Orbit-Service-Key` fuera de CORS; uso (reserva atómica SERIALIZABLE, idempotencia, `CHECK tokens >= 0`); webhook Stripe (HMAC sobre cuerpo crudo, 300 s, dedupe, solo claves de prueba); SQL parametrizado; CORS exacto sin credenciales; cuerpo ≤ 8 KB; errores genéricos; sin secretos en el repo.

## Necesita validación (en el despliegue real)
1. Rol de la base en Neon: sin DDL y solo SELECT/INSERT en `team_audit` y `manual_plan_audit` (`\dp` tras migrar; no hay GRANT/REVOKE automatizados).
2. `x-vercel-forwarded-for` en Vercel real (si falta, todos comparten el cubo `unknown`).
3. `GET /v1/entitlements` y `/audit` desplegados tras el rewrite `/v1/:__orbit_path*`.
4. El cron de Vercel envía `Authorization: Bearer $CRON_SECRET` y `CRON_SECRET` mide 43 caracteres base64url.
5. Pooler de Neon en modo transacción con `BEGIN ISOLATION LEVEL SERIALIZABLE` y `SET LOCAL`; suite PostgreSQL y smoke de Stripe alojado pendientes.
6. Quién llama a `/v1/internal/usage/*`: con pocas IP, el límite de 180/min por IP puede cortar a todos (disponibilidad).
