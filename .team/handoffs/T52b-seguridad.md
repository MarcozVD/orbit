# P2 repetida · T52b (#51 @ 866c336) · revisor-seguridad · APROBADO

Sin BLOQUEANTES ni MAYORES. `cargo test -p agentd --offline`: 88 pasan, 0 fallan. No se construyó Docker ni se tocó ningún servidor.

Corregido y con prueba: tope de gasto efectivo (`day_tokens_cap > 0`, precios obligatorios si hay tope en USD); reserva atómica de cuota bajo un solo Mutex + semáforo global (16) y por `sub` (2) sin cola; plazo total 1–180 s con cancelación al desconectar, `TimeoutLayer` y canal SSE acotado; `max_tokens` enviado al proveedor; `bind` 0.0.0.0 en contenedor publicado solo en loopback; variables vacías = ausentes (503 honesto); `libdbus-1-3` en la imagen; `/healthz` solo `{"status":"ok"}`; `/metrics` con token ≥ 32 caracteres en tiempo constante; Caddyfile con timeouts, `max_size` 1 MiB, rate limit por IP y solo `/healthz`, `/v1/run`, `/v1/chat`; compose con `read_only`, `cap_drop: ALL`, `no-new-privileges`, límites de recursos, healthcheck; `iss`/`aud`/`exp`/`iat` obligatorios y `exp-iat ≤ 3600`; HS256 solo con flag de prueba; huella de caché con `sub`; `.dockerignore`.

MENOR (no bloquean): reservas no RAII (si se cancela por timeout/desconexión el estimado queda cobrado hasta medianoche UTC: falla cerrado); el fallback tras 5xx reserva dos veces (conservador); `axum::serve` sin `header_read_timeout` propio (depende de Caddy y de escuchar solo en loopback).

## Pendiente de validar en el servidor real
- `docker build`/`run` con `read_only`, `cap_drop`, `no-new-privileges`; que `/healthz` responda al healthcheck con `curl`; arranque con `libdbus`/`keyring`; que exista el digest `rust:1.100.1`.
- Caddy con el módulo `mholt/caddy-ratelimit`; `stream_timeout` válido en la versión instalada; TLS emitido; `/metrics` 404 desde Internet.
- **Contrato de token con `apps/cloud`: no hay emisor** (cloud entrega tokens opacos, agentd exige JWT RS256 con `iss=orbit`, `aud=agentd`, `iat`, `exp`, `exp-iat ≤ 1 h`; sin eso todo token válido recibe 401). → T54.
- Prueba de carga real con peticiones paralelas del mismo `sub` y desconexión de cliente con SSE.
- Rebinding DNS de los `base_url` (riesgo residual conocido).
