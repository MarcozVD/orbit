# T12 — Servidor MCP de Orbit → builder-nucleo (intento 1)

**Timebox:** 180 min · **Rama:** feat/t12-mcp (desde `origin/main`) · **Worktree:** `orbit-wt/t2-core`
**Objetivo:** que cualquier agente (Claude Desktop, Claude Code, Codex…) use Orbit por MCP: "hablas con un agente y hace cosas con Orbit".
**Paso de demo:** 6 y 6b (D51)

## Hacer
1. `crates/mcp`: servidor MCP por stdio con las herramientas de CONTRATOS §4 que ya tienen backend: `leer_tablero`, `crear_item`, `mover_item`, `preguntar_usuario` (pregunta al puente de T8 / módulo Agentes), más `calcular_vencimiento` (motor, D40) y `listar_hoy`. `reportar_progreso`/`pedir_aprobacion` solo si salen baratas; `buscar_api`/`ejecutar` (Code Mode) NO. Si una herramienta nueva cambia §4, ESCALA al integrador.
2. Habla con la API local (`127.0.0.1`, `X-Orbit-Token` leído del archivo de token de la sesión, nunca por argumento ni en logs).
3. Comando `orbit mcp` en la CLI. README "Usar Orbit desde tu agente" con la configuración para Claude Desktop y `claude mcp add`.
4. Prueba real con un cliente MCP (por ejemplo `claude mcp add orbit -- <ruta>/orbit mcp` y pedirle "¿qué vence esta semana?"), con captura o transcripción en el handoff.

## NO hacer
- Exponer la API fuera de localhost. Code Mode. Tocar `apps/desktop`.

## Criterio de aceptación
- [ ] Un cliente MCP real lista las herramientas y crea un ítem que aparece en la app.
- [ ] Pruebas por herramienta; `bash scripts/check.sh` verde.

## Entrega
PR + `.team/handoffs/T12-builder-nucleo.md`.
