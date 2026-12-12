# P2 — T55 (agentes locales) · revisor-seguridad
Rama `feat/t55-agentes-locales` @ 2bf8415 (worktree t55-agentes). Contra L4 y L3.4. `cargo test -p agentd -p llm`: 94+45+17 ok, 0 fallos.

crates/agentd/src/local.rs:162 · L4.4 · MENOR · Host/Origin correcto: Host debe ser igual a `127.0.0.1:<puerto>` del listener (anti DNS-rebinding), Host/Origin duplicados rechazados, Origin solo `tauri.localhost`/`tauri://localhost` (+`localhost:1420` solo en debug), preflight probado. Sin Origin se acepta (no-navegador) pero exige bearer: aceptable. Sin arreglo; anotado como OK.
crates/agentd/src/local.rs:45-53 · L4.2 · MENOR · Token HS256 de 120 s, iss/aud propios (`orbit-local`/`agentd-local`) distintos de producción (test lo prueba), alg fijado a HS256 en `Validation`, bind solo 127.0.0.1 IPv4. Sin `jti`: repetición posible dentro de 120 s por el mismo proceso local. Arreglo opcional: añadir `jti`; riesgo bajo (mismo usuario).
apps/desktop/src-tauri/src/agents.rs:30 · L4.2 · MENOR · Secreto local = 2×UUIDv4 (≈244 bits) en `app_local_data_dir/agentd.token`; `agent_session` solo para ventana `main`. En Windows `restrict_file` no restringe ACL (solo chmod 600 en Unix, crates/api/src/token.rs:66); depende de la herencia del perfil de usuario. Documentar el límite (ya declarado "mismo usuario"); arreglo: ACL explícita en Windows.
crates/llm/src/secrets.rs:74 · L4.1 · MENOR · `agentd.env` se lee sin verificar permisos (Unix/Windows). Parser estricto (3 nombres, sin comillas/espacios/control, ≤512, sin duplicados) y errores sin valores (test). Arreglo: avisar/rechazar si el archivo es legible por otros en Unix.
crates/agentd/src/local.rs:92-107 · L4.1/L4.12 · MENOR · Aislamiento de claves OK: cada `key_env` solo se envía a su endpoint exacto (se valida DESPUÉS de `fill_default_levels`, así la sustitución de nivel no escapa); clave desconocida rechazada; reqwest sin redirecciones (llm/provider.rs:250); `Secrets` Debug sin valores; el error de servicio local no imprime detalle. Keychain del asistente solo se copia si su base_url es exactamente tokenharbor/tokenrouter. OK.
crates/agentd/src/main.rs:54 · L4.2 · MENOR · HS256 sin `--local` rechazado: no se debilita producción RS256. `Verifier::hs256` pasó de `cfg(test)` a `pub(crate)`; solo lo usa `local::prepare`. OK. En modo `--local` independiente el secreto viene de `AGENTD_LOCAL_SECRET` (mín. 32 B, validado); no queda en archivo.
apps/desktop/src-tauri/tauri.conf.json:29 · L4.4 · MENOR · `csp: null` (preexistente, no introducido por T55). El renderer puede hacer fetch a cualquier origen. Arreglo: CSP con `connect-src 'self' http://127.0.0.1:*` + proveedor; fuera de alcance de esta entrega.
apps/desktop/src/lib/agent-proposals.ts:44-80 · L3.4 · MENOR · Confirmación de propuestas OK: la selección entera se valida antes de la primera escritura (herramienta en lista blanca de 4, `space_id`/`project_id`/`rule_id` deben pertenecer al perfil activo, `source_item_id` prohibido, esquema de la herramienta), se aplican solo desde `confirmAgentActions` con `request_id` coincidente y perfil vigente, un fallo detiene el resto, cambio de perfil/cancelar descarta la propuesta, y "sí/ok" por voz o texto NO confirma (use-assistant-conversation.ts, rama `pendingProposal`). La voz solo dice "Te propuse N acciones" (sin texto del modelo). Aviso de envío al proveedor con `window.confirm` (use-assistant-conversation.ts:136) antes de mandar el documento.
apps/desktop/src/lib/agent-proposals.ts · L3.4 · MENOR · NO VERIFICADO: el botón de confirmar vive en la UI de T56 (views/components), fuera de esta rama; no pude comprobar que `confirm` solo se llame desde un clic explícito. Revisar en el P2 de T56.
crates/agentd/src/orchestrator.rs:289-310 · L4.6 · MENOR · `instruction` pasa por `prepare_input` (≤500) y `wrap_document`; la salida del Conversador se re-envuelve antes de pasar a los demás agentes. Inyección en el documento no puede añadir herramientas: las acciones salen solo de la lista blanca del cliente. OK.

NO VERIFICADO: prueba real en ventana Tauri con claves (no ejecutada por mí); permisos de `agentd.env` en Windows; comportamiento de CSP en build empaquetado.

Sin bloqueantes ni mayores.
APROBADO

---
## Incremental 2bf8415..5cc1cd0 (5cc1cd0)
`cargo test -p agentd -p llm`: 95+45+17 ok, 0 fallos.

CORRECCIÓN mía: crates/api/src/token.rs:72 · L4.2 · el hallazgo previo sobre Windows era erróneo; existe `restrict_file` para Windows (icacls `/grant:r *SID:(F) /inheritance:r`, rutas absolutas de System32, SID validado, `CREATE_NO_WINDOW`). Retirado. Coincide con la comprobación de nucleo.
crates/llm/src/lib.rs:271 · L4.1/L4.12 · OK · La clave de `agentd.env` ya no entra en `load_key` general; `provider_for` solo la usa si el proveedor es Groq y el base_url es exactamente el oficial. Cierra el riesgo de enviar esa clave a un endpoint configurado distinto.
crates/agentd/src/orchestrator.rs:351-384 · L4.6 · OK · Con `instruction`, `respuesta` se construye en el servidor (resumen + estado real "Preparé N propuesta(s)"); el texto libre del modelo ("Ya creé la tarea") ya no llega al usuario. Test lo prueba (http.rs:535).
apps/desktop/src/lib/conversation.ts:90 · L4.6 · OK · Turnos de documento (`document: true`) se excluyen del contexto del chat normal: el contenido del documento no se reenvía al modelo en otros turnos.
apps/desktop/src/lib/use-assistant-conversation.ts:202 · L3.4 · OK · `cancel()` ahora llama `discard()`, y como el cambio de perfil y `clearHistory` pasan por `cancel`, la propuesta pendiente se retira en los tres casos.
crates/agentd/src/orchestrator.rs:836 · L4.5 · MENOR · `load_rules` lee `rules_dir/co/lawyer/terms.json` en lugar del `include_str!`; el perfil ya está normalizado y la ruta es fija, sin escape. Límite 32 KiB. Sin arreglo.
crates/agentd/src/local.rs:27 · L4.2 · OK · La config local por defecto se construye en código (mismos valores que la plantilla; test de igualdad) sin debilitar nada.

NO VERIFICADO: sin cambios respecto al veredicto anterior (confirmar solo con clic explícito en UI de T56; prueba real en Tauri).

Sin bloqueantes ni mayores.
APROBADO (incremental)

## Incremental 5cc1cd0..27d362a · APROBADO (2026-12-11 ~23:25)
Solo cambia código `crates/agentd/src/local.rs`; resto: `agentd.local.toml` (nuevo, sin credenciales, solo nombres de variable), README y handoff. Sin BLOQUEANTES ni MAYORES. `local_models()` pone `deepseek/deepseek-v4.1-flash-1017-free` como modelo del respaldo en rápido/medio/largo (cambia el nombre del modelo, no `base_url` ni `key_env`); principal Tokenharbor de pago; fuerte Groq `openai/gpt-oss-120b` con respaldo Tokenharbor. Aislamiento de claves (`local.rs:109-124`) sin cambios: cada `key_env` solo a su host exacto. Modo local, loopback, Host/Origin y HS256 sin cambios. Sin logs ni límites nuevos. No se leyó `agentd.env`.
