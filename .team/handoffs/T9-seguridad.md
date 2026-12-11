# T9 — revisión de seguridad P2 (L4, L6.2)

PR #18, `feat/t9-telegram` @ `b4e62c6`, worktree `orbit-wt/t5-assistant`. Solo lectura. No abrí ni imprimí ningún token.

crates/notify/hermes-hook/__pycache__/handler.cpython-314.pyc y tests/__pycache__/test_handler.cpython-314.pyc · L6.2 · MENOR · Dos `.pyc` compilados están versionados (`git ls-files`). Son artefactos de build, y el `.gitignore` no cubre `__pycache__`. · `git rm --cached` de ambos y añadir `__pycache__/` y `*.pyc` al `.gitignore`.
crates/notify/hermes-hook/README.md, install.ps1:5, tests/test_handler.py:~21 y docs · L4.1/L4.7 · MENOR · El id de chat real de Telegram de la persona (`<chat_id>`) está en README, comentario de `install.ps1` y constante de tests (se ve en el diff). No es un secreto, pero sí un identificador personal en un repo que puede ser público. · Sustituir por `<chat_id>` / un valor ficticio en docs y tests.
crates/notify/hermes-hook/install.ps1:17,26 · L4.12 · MENOR · El token entra por parámetro `-Token`, así que queda en el historial de PowerShell y en la lista de procesos mientras corre. El fichero final sí queda con ACL solo del usuario. · Aceptar `-Token` como `SecureString`, leerlo con `Read-Host -AsSecureString` o desde `ORBIT_API_TOKEN`.
crates/notify/hermes-hook/handler.py:171-189 · L4.6 · MENOR · Solo se filtra por `chat_id`, no por remitente. Si el chat permitido fuera un grupo, cualquier miembro podría responder SÍ/NO. Con un chat privado (el caso de la demo) no hay riesgo. · Documentar que `chat_ids` debe ser un chat privado, o exigir también el `user_id` si Hermes lo entrega en el contexto.
crates/notify/src/messages.rs:27-29 · L4.10/L4.7 · MENOR · Con nombres desactivados, un aviso con proyecto no lleva nombre, pero uno sin proyecto manda el título del ítem tal cual a Telegram, y ese título puede nombrar a un cliente. Es lo que el handoff declara. · Documentarlo en el aviso de privacidad de Ajustes o redactar también el título cuando `ORBIT_NOTICE_NAMES` no esté activo.
crates/api/src/lib.rs (`/api/notices/tick`) · L4.4 · MENOR · La ruta de tick manual con hora arbitraria se monta si `demo || cfg!(debug_assertions)`. En release queda fuera. Sigue detrás del token. · Mantener así; confirmar que el build del video no es de debug.

## Verificado sin hallazgos
- **L4.5 salida:** `telegram.rs` ejecuta `hermes` con `Command::new(program).args(...)`, sin shell. El mensaje va como un único argumento tras `--`; perfil y destino se validan con una lista de caracteres permitidos. stdin, stdout y stderr van a `null`, con timeout de 45 s y `kill`. El único `Command::new("cmd")` del diff (`crates/cli/src/main.rs:144`) lleva argumentos fijos para resolver el shim de pnpm; no mezcla datos de entrada.
- **L4.12 logs:** el fallo del transporte registra solo `id`, `target` y el motivo. No registra el cuerpo del mensaje ni tokens. `handler.py` no escribe nada por stdout; sus logs (`LOGGER.info`) solo llevan el código HTTP, la ruta sin query y el tipo de excepción.
- **Gancho, qué ejecuta y qué acepta:** solo `agent:start`, `platform == telegram`, `chat_id` en la lista, y texto con la gramática exacta `^(si|sí|no|otra)\s+[0-9A-Za-z:._-]{8,96}$` (máx. 500 caracteres). Cualquier otro texto se ignora sin llamar a la API. Antes de responder busca un aviso sin atender con ese `proposed_block.id`. Solo hace `GET /api/notices?answered=false` y `POST /api/notices/:id/respond`. El id se codifica con `quote(safe="")`.
- **Config fail-closed:** token de 64 hex, API solo `http://127.0.0.1|localhost|::1`, sin userinfo, query ni ruta, de 1 a 10 chats; cualquier fallo desactiva el gancho. Sin redirecciones (`_NoRedirect`) y sin proxy. Timeout de 3 s. Si la API no corre, `URLError` se registra y no pasa nada más (sin reintentos).
- **Token en disco (solo metadatos):** `%LOCALAPPDATA%\orbit\hermes-hook.json` existe (195 bytes, compatible con el JSON esperado). Su ACL (`icacls`) es solo `<usuario>:(F)`, con herencia retirada. No está en `git ls-files` ni en el diff (busqué 64 hex y patrones de token: sin coincidencias; el gancho del repo no lleva token). El `handler.py` instalado en `profiles/equipo/hooks/orbit-telegram` es idéntico al del repo. No abrí el JSON.
- **`install.ps1` / `uninstall.ps1`:** validan token, API local, nombre de perfil y chats antes de escribir. Copian solo `HOOK.yaml` y `handler.py`. `uninstall.ps1` borra el directorio del gancho y, salvo `-KeepConfig`, la config privada. Rutas construidas con `Join-Path` y perfiles validados por regex, así que no hay traversal.
- **`POST /api/notices/:id/respond`:** pasa por `security::check` (Host, Origin y token con `same_token` en tiempo constante, con `black_box`). El cuerpo usa `deny_unknown_fields`. `respond_to_notice` hace la comprobación «ya atendido» (409) y el alta del bloque dentro de **la misma transacción** (`begin_write`), y comprueba que `block_id` coincida con el `proposed_block` del aviso. Un segundo SÍ recibe 409 y no duplica el bloque; el gancho no reintenta.
- **D12:** sin polling propio. No hay `getUpdates`, `api.telegram.org` ni token de bot en el diff; el bot lo sirve el gateway de Hermes.
- **L3.4:** sin `unwrap`/`expect`/`panic!` en las rutas de producción de `crates/notify` (`unwrap` solo en tests).

## No verificado
- Que Hermes entregue al gancho el campo `chat_id` con ese nombre y valor (lo asumen el handoff y los tests con payload simulado; el handoff reconoce el último tramo como NO EJECUTADO en real).
- El valor del token, su forma exacta (64 hex) y que coincida con el de la API: no abrí el JSON, como se pidió.
- No ejecuté `cargo test -p notify`, los tests de Python ni `check.sh`.
- Que el agente del perfil `equipo` conteste además al «SÍ …» con su LLM (atajo declarado): no es una fuga del gancho, pero ese perfil recibe el texto del chat; sus herramientas están fuera de este PR.

## Veredicto
APROBADO — sin BLOQUEANTE ni MAYOR. Antes de fusionar, conviene quitar los `.pyc` del índice (L6.2) y sustituir el id de chat real en docs y tests; el resto de MENOR no bloquea.

---

# Ronda 2 — head final `cba3a83` (solo lectura)

Revisé `git diff b4e62c6 cba3a83` en `crates/notify`, `crates/llm`, `crates/api` y `apps/desktop/src/assistant`.

- **`.pyc` versionados (L6.2) — CERRADO.** `git ls-files` ya no lista `__pycache__`; `crates/notify/hermes-hook/.gitignore` ignora `__pycache__/` y `*.pyc`.
- **Gancho y canal sin cambios:** `hermes-hook/` (handler, scripts, HOOK.yaml) y `telegram.rs` son idénticos a `b4e62c6`; mis verificaciones de la ronda 1 siguen valiendo.
- **`NoticeKind::Reminder` (`messages.rs`):** reemplaza el `deadline_soon` provisional y la carga ya no lleva `due_date` ni `calculation_id` (menos datos hacia Telegram). Sin hallazgos.
- **Merge de main (`crates/api/src/lib.rs`, `bridge`, `/api/questions`, `/api/runs`):** son rutas de otra tarea y no las revisé; solo comprobé que el merge no tocó el guard ni el montaje del asistente: `bind` sigue en `Ipv4Addr::LOCALHOST`, `LlmState::for_token(config.token)`, `.merge(llm::router(...))` (línea 163) va antes de `security::check` (167), y sigue el test `mounts_the_assistant_routes_with_the_same_token`. Esto cierra la condición pendiente de T5 (montaje tras el merge).

## MENOR que siguen abiertos (no bloquean)
- Id de chat real de Telegram en README, `install.ps1` y tests (L4.1/L4.7).
- `-Token` por parámetro en `install.ps1` (L4.12).
- Filtro por chat sin remitente (L4.6), título sin redactar en avisos sin proyecto (L4.10) y `tick` solo en debug/demo.

## No verificado
- No ejecuté tests ni `check.sh` en `cba3a83`.
- Las rutas nuevas de main (`questions`, `runs`, `bridge`) no están cubiertas por esta revisión.

## Veredicto final (head `cba3a83`)
APROBADO
