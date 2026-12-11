# T30 — H-sec-1: cada herramienta declara si escribe (mutates) → builder-conexiones (intento 1)

**Rama:** `fix/t30-tool-mutates` desde `origin/main` · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 45 min
**Origen:** nota MENOR de P2 ronda 2 (#31): `apps/desktop/src/assistant/workflows/execute.ts:25` bloquea solo las herramientas de una lista fija `MUTATING`. Una herramienta nueva que escriba quedaría sin bloqueo.

## Hacer
1. Añadir `mutates: boolean` **obligatorio** a la definición de cada herramienta del asistente (tipo, no opcional: si falta, no compila).
2. Marcar `true` en toda herramienta que cree, mueva, borre o programe algo (hoy al menos `create_item`, `schedule_block`, `schedule_reminder`; revisar todas, incluidas las de flujos y las de agentes/preguntas).
3. `execute.ts`: bloquear sin `context.confirmed === true` según `tool.mutates`, no la lista. Borrar `MUTATING`.
4. Prueba: una herramienta de prueba con `mutates:true` que no está en ninguna lista queda bloqueada sin clic; con clic ejecuta. Las pruebas de #31 siguen verdes.

## Entrega
PR + `.team/handoffs/T30-builder-conexiones.md`, `bash scripts/check.sh` verde. Luego QA (Haiku) y P2 (revisor-seguridad).
