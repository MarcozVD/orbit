# T48 — Nube de cuentas y planes (Gratis · Pro · Equipos), lista para Vercel → builder-nucleo (intento 1)

**Rama:** `feat/t48-cloud` desde `origin/main` · **Worktree:** `orbit-wt/t48-cloud` · **Timebox:** 300 min (congelamiento hoy 22:00) · **Decisión:** D69
La persona (13:55): "mientras se toca el frontend, pon a Codex a desarrollar las cuentas con gratis, pro y teams: las divisiones, la lógica de los datos y todo eso. Al final debe quedar lista para desplegarse en Vercel, esto se hace hoy."

## Contexto
`docs/IDEA.md` §23 (modelo de negocio): **Gratis** = todo local, 2 perfiles, asistente solo con modelo propio; **Pro** = perfiles ilimitados, modelo de Orbit incluido, voz natural, Google/Outlook en dos vías, sync entre dispositivos, avisos avanzados, paquetes profesionales verificados; **Equipos** = espacios compartidos, roles, auditoría. Orbit es local-first: la nube guarda solo cuenta, plan, equipos, uso y (más adelante) sync cifrado; nunca los datos del trabajo en claro (L4).

## Restricción de carpetas (importante)
Opus 5.5 está rehaciendo el frontend. **No toques `apps/desktop`, `apps/landing` ni `packages/ui`.** Tu trabajo vive en una app nueva `apps/cloud` (y, si hace falta, `packages/shared` solo para tipos nuevos). La integración con la app de escritorio la haremos después, leyendo tu API de derechos; déjala documentada.

## Hacer (tú decides diseño y librerías; lo siguiente es el resultado esperado)
1. **App desplegable en Vercel** (`apps/cloud`): funciones serverless en TypeScript, `vercel.json`, `.env.example`, `README` con los pasos de despliegue. **No despliegues tú** (la cuenta de Vercel es de la persona): deja el comando exacto y la lista de variables.
2. **Cuentas:** registro e inicio de sesión, sesiones seguras, recuperación; contraseñas con hash fuerte o enlace mágico (elige y justifica). Sin claves ni secretos en el repo.
3. **Planes y derechos (entitlements):** tabla única de planes `free` / `pro` / `team` con límites y funciones (perfiles máximos, modelo incluido, sync, voz natural, paquetes, asientos). Una función pura `entitlementsFor(account)` que la app consulta (`GET /v1/entitlements`). Cambio de plan, degradación y periodo de gracia definidos y probados.
4. **Equipos:** organizaciones, asientos, roles (propietario, admin, miembro, solo lectura), invitaciones, quitar miembros, registro de auditoría (quién hizo qué y cuándo).
5. **Uso y límites:** medición de uso del modelo incluido (tokens/día por cuenta y por equipo) con respuesta clara al agotarse (como T47: mensaje honesto, sin reintentos).
6. **Facturación:** una interfaz `BillingProvider` con adaptador de **modo prueba** (Stripe test) y webhooks verificados por firma; sin claves reales y sin cobrar nada. Si falta la clave, el plan queda en manual y lo dice.
7. **Datos:** esquema y migraciones (Postgres serverless, p. ej. Neon/Vercel Postgres) con una implementación en memoria o SQLite para pruebas; separación por cuenta/equipo imposible de cruzar (pruebas de aislamiento).
8. **Seguridad (L4, servicio público):** validación de toda entrada, límite de peticiones, CORS cerrado al origen de Orbit, sin enumeración de usuarios, cabeceras seguras, registros sin datos personales.
9. **Contrato:** OpenAPI o tipos exportados de la API para que la app de escritorio y la landing (precios) lean los planes de una sola fuente.

## Entrega
Pruebas por lógica (planes, límites, equipos, aislamiento, webhooks), `bash scripts/check.sh` verde (agrega tus scripts a la puerta sin romper las demás), PR + `.team/handoffs/T48-builder-nucleo.md` con: decisiones de diseño, variables de entorno, pasos de Vercel, lo que falta. **Requiere P2 (revisor-seguridad) antes de fusionar.** No hagas push a main ni despliegues.
Dudas de producto que no puedas resolver con §23: elige lo más simple, anótalo en el handoff y sigue; no pares.
