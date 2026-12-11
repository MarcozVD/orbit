# T30 seguridad (L4, L3.4) — fe0a37b
apps/desktop/src/assistant/tools.ts:45 · L4 · MENOR · compute_deadline marcada mutates:true aunque solo calcula (guarda en artifacts); es conservador y seguro, solo exige clic en flujos que la usen · sin cambio necesario; documentar si es intencional
apps/desktop/src/assistant/tools.ts:508 · L3.4 · MENOR · dos líneas en blanco sobrantes al final · quitarlas

Verificado:
- `mutates: boolean` obligatorio en AssistantTool, sin default; las 9 herramientas lo declaran (escritoras create_item, compute_deadline, schedule_block, schedule_reminder = true; find_project, list_spaces, run_workflow, list_today = false).
- execute.ts:48 bloquea con `tool.mutates && context.confirmed !== true`; ya no hay lista de nombres. Una herramienta nueva sin declarar no compila.
- Únicas vías de executeWorkflow: useAssistantRun.ts (onExecute del botón Ejecutar) y WorkflowsModule.tsx (botón); ambas con confirmed:true. loop.ts (modelo) no fija confirmed; run_workflow solo propone y se rechaza como paso.
- Protecciones de #31 intactas: schemas strictObject sin `confirm`.
- Test nuevo cubre herramienta mutadora desconocida (bloqueada sin clic, corre con clic). No ejecuté las pruebas (no verificado).
- Limitación: tool.run directo en loop.ts no consulta `mutates` (herramientas sueltas del chat escriben sin clic, por diseño previo, fuera de alcance de T30).

APROBADO
