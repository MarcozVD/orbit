# P2 · T43 (#45 @ 1608e5f) y T47 (#47 @ 72a6c3b) · revisor-seguridad · APROBADO

Sin BLOQUEANTE ni MAYOR. `cargo test -p llm` 41 lib + 17 router en verde.

Corregido: redirecciones sin reenviar la clave (`redirect::Policy::none()`, test en provider.rs); SSRF por URL base (`parse_safe_base_url`, `ensure_endpoint_allowed` con DNS, loopback solo explícito); `key_hint` con claves cortas; clave separada al cambiar de host.
T47: cuota diaria sin reintentos ni cuerpo del proveedor; cabeceras `x-ratelimit` solo contadores; alias `openai`; `ORBIT_LLM_FALLBACK_MODEL` solo cambia el nombre del modelo; sin claves reales en el diff ni en logs.

MENOR (no bloquean; candidatas post-demo):
1. `crates/llm/src/lib.rs:158-170`: al cambiar de host solo se borra la clave del llavero del tipo anterior; `.env` / variable de entorno no se tocan, y con cambio simultáneo de tipo y host la clave del tipo nuevo ligada a otro host puede reutilizarse. Guardar el host con la clave y exigir coincidencia; corregir el comentario.
2. `lib.rs:158`: sin test del borrado ni de `NoModelProvider` al cambiar de host (abstraer el almacén de secretos).
3. `provider.rs:152`, `110-146`: TOCTOU de DNS (fijar IP con `resolve()`); `::ffff:127.0.0.1` no cuenta como loopback.
