# T54 — builder-nucleo — HECHO

**Tiempo usado:** ≈16 min de 90 · **Rama:** `feat/t54-agent-token` · **Implementación:** `f6425f4` · **Base:** `4f05179` (#51 fusionado) · **PR:** [#52](https://github.com/MarcozVD/orbit/pull/52)

## Qué se hizo

- `POST /v1/agent-token` canjea el bearer de sesión por un JWT RS256 de diez minutos. `sub` usa el ID opaco de cuenta. El JWT lleva `iss`, `aud`, `plan`, `iat`, `exp`, `jti` y `kid`. `teamId` se incluye cuando la cuenta tiene derecho en el equipo solicitado.
- Se compartió la autorización con la reserva de uso de Cloud. Pro y Equipos pueden emitir para su cuenta. Gratis sin derecho vía equipo devuelve `403 model_unavailable`. Las peticiones comparten el límite de 15 por minuto y red de las rutas sensibles.
- La función de Vercel exige `ORBIT_AGENT_JWT_PRIVATE_KEY` desde su inicialización. Se documentó la generación local del par, la configuración de la clave pública por `auth.public_key_file` y la rotación coordinada con un solo verificador. El logout bloquea la renovación y los JWT emitidos vencen con la tolerancia de reloj de `agentd`.

## Evidencia

- `pnpm --filter @orbit/cloud typecheck` y `pnpm --filter @orbit/cloud test` verdes. 19 pruebas, incluidas sesión revocada, cuenta eliminada, degradaciones, lector de equipo, validación, rate limit y llaves inválidas.
- `pnpm --filter @orbit/cloud test:agentd-contract` verde con `ORBIT_TEST_AGENTD_BIN` apuntando a `target/debug/agentd.exe` de este worktree. El extractor de `agentd` aceptó el token emitido por Cloud y rechazó el caducado, HS256 y una vida de 3.601 segundos.
- Humo de `apps/cloud/api/orbit.ts` con PEM ausente devuelve 503 genérico. El generador produjo un par RSA de 3.072 bits en archivos fuera del worktree. Se verificó la correspondencia de las claves y se retiraron los archivos de prueba.
- `bash scripts/check.sh` verde en Git Bash. 88 pruebas de `agentd`, 19 de Cloud y 251 de escritorio pasan. CI `check` verde en `f6425f4`.

## Criterio de aceptación

- [x] Emisión y autorización verificadas para planes y equipos.
- [x] PEM privada validada, `kid` derivado de la clave pública y flujo documentado.
- [x] Contrato contra el binario de #51 fusionado.
- [x] Check del workspace verde.
- [x] Rama publicada y PR listo para revisión.
- [ ] P2 solicitado a revisor-seguridad en el canal del equipo. Pendiente antes de fusionar.

## Ruta de demo

- NO EJECUTADO para los pasos de escritorio 3 y 5. La integración de la app con Cloud y `agentd` corresponde a otra entrega. Se verificó el contrato HTTP con el binario real en loopback.

## Atajos tomados

Ninguno.

## Preguntas abiertas

- P2 pendiente.

## Limpieza

- Procesos de prueba de `agentd` detenidos. Archivos PEM y configuraciones temporales retirados. Solo `apps/cloud` y este handoff forman parte del cambio de T54.
- El commit de implementación se publicó sin el trailer `Co-Authored-By`. El PR y el commit del handoff registran la atribución a Codex.
