# P2 · T52 (#51 @ dc6f66e) · revisor-seguridad · RECHAZADO

Rutas relativas a `crates/agentd/`. Revisión de lectura; no se ejecutaron pruebas ni Docker.

## Bloqueantes (corregir antes de desplegar)
1. `src/config.rs:23-31`, `src/limits.rs:106` · L4.2 · el tope global de gasto nunca corta: precios por defecto 0.0 → `cost_usd` siempre 0, y `validate()` lo permite. Arreglo: `validate()` rechaza precio 0, o un tope global diario en **tokens** independiente de precios.
2. `src/orchestrator.rs:455,516`, `src/limits.rs:95-140` · L4.2 · condición de carrera en la cuota: `check()` y `record()` separados; N peticiones en paralelo pasan con `used=0`. Sin semáforo de concurrencia ni límite por cuenta/tasa. Arreglo: reservar de forma atómica en `check` (sumar el estimado y ajustar a lo real en `record`), límite de peticiones simultáneas por `sub` (p. ej. 2) y `Semaphore` global.
3. `src/orchestrator.rs:176-179,473-489`, `src/main.rs:51`, `crates/llm/src/provider.rs:245,365` · L4.2 · sin plazo total ni cancelación por desconexión; hasta 8 llamadas × 120 s × reintentos; sin timeout de cabeceras/cuerpo (slowloris); canal sin tope. Arreglo: `tokio::time::timeout` (120–180 s) en `run_chain`/`run_chat`, cortar el bucle cuando `events.is_closed()`, `TimeoutLayer` en rutas no-SSE, y en Caddy `read_header_timeout`, `read_timeout`, `max_header_size`.
4. `Dockerfile`, `docker-compose.yml`, `README.md` · L4.1 · la imagen nunca se construyó ni ejecutó con `read_only`. Riesgos: la imagen final solo instala `ca-certificates libssl3` pero `crates/llm` usa `keyring` (¿libdbus dinámico?); `agentd.example.toml:7` `bind=127.0.0.1:8787` es inalcanzable dentro del contenedor (usar `0.0.0.0:8787`, seguro porque compose publica solo en loopback); `.env.example` con `KEY=` vacío aborta el arranque (`Secrets::from_env`, rama `Empty`) y contradice el "missing → 503". Arreglo: `docker build` + `docker run` con `read_only`/`cap_drop`/`no-new-privileges`, comprobar `/healthz`; ajustar `bind` y variables vacías.

## Mayores
5. `src/http.rs:99-127` · `/healthz` público filtra nombres de variables, `missing_keys`, modelos, versiones de prompt, gasto del día y tope. Arreglo: público solo `{"status":"ok"}`; detalle bajo `X-Metrics-Token`.
6. compose/repo · no hay Caddyfile ni guía de TLS; faltan `mem_limit`, `cpus`, `pids_limit`, `healthcheck`. Arreglo: Caddyfile de ejemplo con TLS, timeouts, `request_body max_size`, `/metrics` no expuesto a Internet (o allowlist) y rate limit por IP; límites de recursos.
7. `src/limits.rs:9`, `orchestrator.rs:433` · cuotas en memoria se pierden al reiniciar: aceptable solo si el tope global efectivo (punto 1b) existe.

## Menores
8. `auth.rs:144-149`, `config.rs:299-302`: `issuer`/`audience` opcionales → exigirlos en `validate()`; tope a `exp - iat` (≤ 1 h); HS256 solo con flag explícito de prueba.
9. `cache.rs:1-6`, `orchestrator.rs:427-432`: se guarda la salida del Lector (hechos/citas) 600 s y la huella no incluye `sub` (otra cuenta recibe `cached:true` y salta su cuota). Añadir `sub` a `fingerprint`; corregir el README ("sin el texto de entrada").
10. `guards.rs:155-180`: enmascarado heurístico (no cédulas de 8 dígitos sin prefijo, teléfonos, nombres, direcciones; no enmascara la salida entre pasos). Documentar alcance real.
11. `orchestrator.rs:260-293`, `tools.rs:138-176`: inyección de segundo orden solo produce acciones propuestas validadas; `space_id` no se valida; la app debe confirmar y pintar texto como texto (no verificado en `apps/desktop`).
12. `http.rs:129-158`: `/metrics` exigir token ≥ 32 caracteres; limitar por IP en Caddy.
13. `Dockerfile:13`: `COPY . .` sin `.dockerignore` (copia `.env`, `node_modules`, `target` a capas de caché); fijar `rust` y `debian` por digest.
14. `router.rs:274`, `llm/provider.rs:400`: `max_tokens` no se envía y la respuesta se lee entera sin tope.

## Verificado y correcto
JWT (algoritmo fijado, exp/sub obligatorios, plan desconocido 403, sin motivo de firma en errores); claves solo por nombre de variable (`deny_unknown_fields`, `Debug` sin material); SSRF (`base_url` solo de TOML, https obligatorio, IP privadas/metadatos rechazadas, `redirect(Policy::none())`; residual: ventana de rebinding); guardias (entrada 12 000 caracteres, 8 llamadas, un reintento, validación JSON y de acciones ≤ 4, delimitador neutralizado, cuerpo ≤ 1 MiB); Docker con usuario 10001, `read_only`, `cap_drop: ALL`, `no-new-privileges`, loopback.

## Huecos del builder que bloquean exponerlo
Precios 0.0: SÍ. Cuotas en memoria: no por sí solas (con la carrera, sí). Equipos por cuenta: no. `max_tokens` ausente: no.

**Mínimo antes de desplegar: 1, 2, 3 y 4; resolver también 5 y 6 antes de abrir el 443. Luego repetir P2.**
