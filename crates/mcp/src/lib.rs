//! `mcp` — the MCP server.
//!
//! Tool list is frozen in `.team/CONTRATOS.md` §4: `leer_tablero`, `crear_item`, `mover_item`,
//! `reportar_progreso`, `pedir_aprobacion`, `preguntar_usuario` plus the Code Mode pair
//! `buscar_api` / `ejecutar`. Placeholder from T1; T12 implements it if time allows.
//!
//! Security (L4.4): `127.0.0.1` only, local token, foreign `Host` / `Origin` rejected.
