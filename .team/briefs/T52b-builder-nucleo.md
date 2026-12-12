# T52b — Corregir `agentd` según P2 (PR #51) → builder-nucleo (Codex)

**Rama:** `feat/t52-agentd` (ya existe, PR #51 abierto) · **Worktree:** `orbit-wt/t52-agentd` · **Timebox:** 120 min · **Decisión:** D83
La persona pidió que Codex construya/corrija `agentd` (antes lo hacía builder-conexiones, que se detuvo con un commit local). El PR #51 fue **RECHAZADO** por P2.

## Lee
`.team/handoffs/T52-seguridad.md` (hallazgos con archivo y línea), `.team/handoffs/T52-builder-conexiones.md` (qué se hizo), `.team/briefs/T52-builder-conexiones.md` (qué debe ser), `.team/briefs/T51-agentes-servidor-y-oficios.md`, `.team/DECISIONES.md` D77–D82.

## Hacer, en este orden
1. **Bloqueantes 1–4:** tope global de gasto efectivo (precios > 0 obligatorios o tope en tokens independiente de precios); reserva atómica de cuota + límite de concurrencia por `sub` + semáforo global; plazo total, cancelación al desconectar, `TimeoutLayer`, canal acotado; contenedor: `bind` correcto en Docker (`0.0.0.0` solo dentro del contenedor y publicado en loopback), variables de clave vacías = ausentes (no abortar), `keyring`/libdbus en la imagen o desactivar esa característica en el servidor, `.dockerignore`.
2. **Mayores 5–7:** `/healthz` público solo `{"status":"ok"}`; Caddyfile de ejemplo (TLS, timeouts, `max_size`, `/metrics` no público, rate limit por IP) y límites de recursos y `healthcheck` en compose; cuotas en memoria aceptables solo con el tope global efectivo.
3. **Menores 8, 9, 12, 13 (baratos) y 14 si es simple:** `iss`/`aud` obligatorios y `exp - iat` ≤ 1 h, `sub` en la huella de caché, token de métricas ≥ 32 caracteres, `.dockerignore` y versiones fijadas.
4. Pruebas por cada corrección (carrera de cuota, timeout, desconexión, healthz mínimo, caché aislada por cuenta, JWT sin iss/aud). `cargo test -p agentd`, clippy, fmt, `bash scripts/check.sh` verde. Este PC no tiene Docker: la prueba real de la imagen se hace en el servidor cuando el líder lo autorice (T53); deja los comandos exactos y un `docker build` que no dependa de nada del PC.
5. Actualiza `.team/handoffs/T52-builder-conexiones.md` (o crea `T52b-builder-nucleo.md`) con lo corregido y lo que falta. El líder repite P2.

## No hagas
No toques `apps/desktop`, `apps/landing`, `packages/ui`, `apps/cloud`. No entres al servidor ni despliegues. No pongas claves, IP ni datos de acceso en el repo. No hagas push a `main`; empuja a `feat/t52-agentd` y deja el PR #51 listo.
