# T54 — Emisor del token JWT para `agentd` en `apps/cloud` → builder-nucleo (Codex)

**Rama:** `feat/t54-agent-token` desde `origin/main` (con #48 y #51 ya fusionados) · **Worktree:** `orbit-wt/t54-agent-token` · **Timebox:** 90 min · **Decisión:** D85
**Problema (P2, `.team/handoffs/T52b-seguridad.md`):** `apps/cloud` entrega solo tokens de sesión opacos; `agentd` exige un **JWT RS256** con `iss="orbit"`, `aud="agentd"`, `sub`, `plan` (`free|pro|team`), `iat`, `exp` y `exp - iat ≤ 3600` (contrato en `.team/handoffs/T52-builder-conexiones.md` y `crates/agentd`). Sin emisor, todo token válido da 401.
## Hacer
1. Endpoint `POST /v1/agent-token` en `apps/cloud` (con la sesión Bearer de la cuenta): emite el JWT RS256 con `sub` = id de cuenta **opaco** (no el `loginId` privado), `plan` = plan efectivo de `entitlementsFor` (y `teamId` solo si se pide y es miembro con derecho), `exp` corto (≤ 15 min recomendado), `jti`. Rate limit y errores como el resto de la API; 401/403 coherentes; Gratis/Pro/Equipos según la tabla de planes.
2. Clave **privada** solo por variable de entorno de Vercel (`ORBIT_AGENT_JWT_PRIVATE_KEY`, PEM), validada al arrancar (falla cerrada con 503 si falta o es débil, como las otras claves); la **pública** se publica como configuración para `agentd` (`auth.public_key_file`/`public_key_env`) y se documenta cómo generarla (script local que escribe en un archivo fuera del repo, sin imprimir la privada). `kid` para rotación.
3. Contrato compartido: un test de contrato que firme con el emisor y verifique con la misma regla que `agentd` (mismas claims, mismo algoritmo, `exp-iat`), idealmente reutilizando tipos/constantes documentadas. Pruebas: cuenta inexistente, sesión revocada, plan degradado, miembro sin derecho en equipo, token expirado, `alg` distinto.
4. Documenta en `apps/cloud/README.md` la variable nueva y el flujo app → cloud → token → `agentd`. `bash scripts/check.sh` verde.
## No hagas
No toques `crates/agentd` (ya aprobado), `apps/desktop`, `apps/landing`, `packages/ui`. Sin claves reales en el repo. No despliegues. Push a tu rama y PR; requiere P2 (revisor-seguridad).
