# T24b — Arreglos de seguridad P2 de Flujos y Voz → builder-conexiones (intento 1)

**Timebox:** 60 min · **Rama:** fix/t24b-workflow-confirm (desde origin/main c3604c5+) · **Worktree:** `orbit-wt/t5-assistant`
**Fuente:** `.team/handoffs/T24-T25-revisor-seguridad.md` (RECHAZADO a posteriori: 1 MAYOR, 2 MENOR).

## Hacer
1. **MAYOR:** la confirmación de `run_workflow` debe ser del código, no del prompt. Pasa `confirmed` en `ToolContext`; `executeWorkflow` no ejecuta pasos que crean o mueven si no hay confirmación real de la persona: botón "Ejecutar" en la UI (tarjeta del flujo propuesto), no una regex sobre su texto ni `confirm:true` del modelo. Prueba: el modelo manda `confirm:true` sin clic → no se ejecuta nada.
2. **MENOR:** el aviso de privacidad (`messages.ts`) dice que el audio de voz se envía a Groq para transcribirlo.
3. **MENOR:** `learn.ts` no guarda literales de args sensibles; convierte en variables o descarta los que no sean fecha, título o consulta.
4. `bash scripts/check.sh` verde.

## Entrega
PR + handoff. Re-revisión P2 (revisor-seguridad) y prueba de la persona en escritorio antes de fusionar.
