# T12 — builder-nucleo — HECHO

**Tiempo usado:** ~30 min de 180 · **Rama / commit:** `feat/t12-mcp` / `24e1fc2` · **PR:** [#26](https://github.com/MarcozVD/orbit/pull/26).

## Qué se hizo

- `orbit mcp` sirve por stdio las seis herramientas de CONTRATOS §4 aprobado. El cliente HTTP usa `127.0.0.1`, puerto de Orbit y `X-Orbit-Token` leído de `api.token` privado. Sin proxies ni redirecciones. `demo --ui` usa el archivo adyacente a su base, igual que la sesión de escritorio.
- `preguntar_usuario` crea la pregunta con `agent:mcp` y `source: api`. `wait: true` observa la respuesta hasta 25 s. La pregunta queda en la bandeja si la llamada devuelve `pending`.
- README con Claude Desktop, `claude mcp add`, rutas y configuración de sesión.

## Evidencia

- `cargo test -p cli --test mcp_stdio` → exit 0. Cliente del SDK oficial sobre el binario `orbit mcp` y una API real aislada: lista las seis herramientas y llama cada una. Verifica columnas, creación y movimiento, Hoy, rechazo D40 con 422 y la respuesta «Adelante» a una pregunta en espera.
- `bash scripts/check.sh` → exit 0. Build, tests Rust y JS, Clippy, tipos, typecheck y lint.
- Transcripción de humo por stdio con datos ficticios. Para la semana del 7 al 13 de diciembre, `leer_tablero` devolvió «Recurso de reposición — Pérez vs. Gómez» con fecha `2026-12-10`. `crear_item` creó «MCP T12 · Revisar memorial de prueba». Verificado en «Vence pronto» y «Procesos» de la UI real de Orbit en Edge, con SQLite temporal y un proxy local de prueba para la vista. Captura `.team/capturas/T12-mcp-item.png`.
- `claude mcp add` registró Orbit en un perfil temporal de Claude Code. Su comprobación quedó en `Not checked (folder not trusted)`. Las llamadas de arriba se ejecutaron por stdio con clientes de prueba, sin un turno de modelo en Claude.

## Criterio de aceptación

- [x] Un cliente MCP real lista herramientas y crea un ítem visible en la app.
- [x] Pruebas de las seis herramientas y `check.sh` verde.
- [x] PR y configuración Claude documentados.

## Ruta de demo

- Verificado el tramo de Orbit por MCP del paso 6. La prueba de Orbit Lite dentro de Deska sigue en T17.

## Atajos tomados

Ninguno.

## Limpieza

- API y navegador de prueba detenidos. Base y configuración de la prueba exitosa retiradas. La revisión automática bloqueó borrar un directorio de una prueba fallida anterior en `%TEMP%/orbit-t12-smoke-thko8R`; contiene datos de ejemplo y un token de prueba ya inactivo. El ZIP de T17 sigue local.
