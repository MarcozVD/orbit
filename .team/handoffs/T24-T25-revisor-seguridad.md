# T24+T25 — Revisión P2 a posteriori (revisor-seguridad)

Alcance: `git diff 9c60e8e..c3604c5 -- apps/desktop/src/assistant packages/ui/src/assistant`. Solo lectura de código; no se ejecutaron pruebas ni se probó el micrófono en escritorio.

apps/desktop/src/assistant/tools.ts:442 (run_workflow) y loop.ts:103 · L4.5/L4.2 · MAYOR · La confirmación de `run_workflow` solo se aplica por prompt. El modelo pasa `confirm:true` en los args y `executeWorkflow` corre de inmediato, sin comprobar `options.confirmed`. `confirmed` solo cambia el texto del system prompt (prompts.ts:58) y se calcula con una regex sobre el texto de la persona (useAssistantRun.ts:187). Un modelo desviado, o una inyección en datos que lea una herramienta, puede crear o mover ítems sin permiso. · Pasar `confirmed` en `ToolContext` y en `run_workflow` ignorar `confirm:true` (devolver `requires_confirmation`) si `context.confirmed !== true`. Mejor aún, una confirmación por botón de UI en vez de la regex.

apps/desktop/src/assistant/messages.ts:7 · L4.7 · MENOR · El aviso de privacidad dice que a Groq van el pedido y los datos consultados. No menciona que la voz envía el audio a Groq (Whisper) con `/api/assistant/transcribe`. · Añadir "y el audio si dictas" al aviso o a un aviso junto al botón del micrófono.

apps/desktop/src/assistant/workflows/learn.ts:60 · L4.7 · MENOR · `draftFromChain` guarda en localStorage los valores literales de los args que no son fecha, `title` ni `query` (por ejemplo descripciones, notas, nombres de cliente en otros campos). localStorage no cifra y no distingue datos de clientes. · Variabilizar o descartar los strings libres, o avisar a la persona del contenido antes de guardar. Ya se pide confirmación antes de guardar, así que el riesgo es bajo.

## Verificado sin hallazgos
- Texto del modelo no se ejecuta: `plan.ts` y `parseDraft` (model.ts:200) validan con zod strict, límite de 12 pasos y nombres de herramienta contra el registro. `run_workflow` no puede anidarse (model.ts:183, execute.ts:44).
- Cada paso se revalida con el `schema` de su herramienta justo antes de correr (execute.ts:57), y el flujo se detiene en el primer error. Las variables solo sustituyen texto.
- localStorage (store.ts, `orbit.workflows.*`, `orbit.chains.*`) guarda flujos y contadores, sin claves ni tokens. Se revalida con zod al leer.
- Voz: audio en memoria (`Blob`, `chunks`), sin disco, sin `console`/logs. Pistas y `AudioContext` se liberan en `stop` y `cancel`. Errores de permiso de micrófono mapeados. Máximo 30 s en cliente.
- Clave de Groq: el frontend solo llama a `/api/assistant/transcribe` en el núcleo. El crate `llm` mantiene la clave en memoria. Ruta con tope de 25 MB y nombre de archivo saneado (routes.rs:184).

## No verificado
- Autenticación con token local y chequeo de Host/Origin (L4.4) en la ruta de transcripción: no se revisó el middleware.
- Si la clave de Groq vive en el llavero del sistema (L4.12): fuera del alcance del diff.
- Que `create_item` y otras herramientas fuera de flujos pidan confirmación: preexistente, fuera del diff.

RECHAZADO (por el MAYOR: la confirmación de ejecutar flujos debe aplicarse en código, no solo en el prompt). Los MENOR no bloquean.

---

## Ronda 2 (PR #31, origin/fix/t24b-workflow-confirm 1384289)

Alcance: `git diff origin/main...origin/fix/t24b-workflow-confirm`, solo lectura de código; no se ejecutaron pruebas ni la UI.

Cerrado:
- MAYOR (run_workflow sin confirmación en código): cerrado. `run_workflow` ya no importa ni llama a `executeWorkflow` (tools.ts:436); solo devuelve `requires_confirmation` y el campo `confirm` salió del schema zod strict (schemas.ts), así que un `confirm:true` del modelo se rechaza. `confirmed` solo se pone en `true` en dos sitios de UI: el `onExecute` de la tarjeta (useAssistantRun.ts:211, disparado por el botón «Ejecutar» de WorkflowOffers.tsx) y el botón de WorkflowsModule.tsx:42. El contexto del bucle del modelo nunca lo trae (git grep). Además `executeWorkflow` bloquea create_item, schedule_block y schedule_reminder si `context.confirmed !== true` (execute.ts:51), defensa en profundidad; esas son todas las herramientas que escriben. Se eliminó la regex de "sí/dale" y el texto de prompt sobre `confirmed`.
- MENOR L4.7 (aviso de audio): cerrado en messages.ts:8, menciona audio a Groq y que no se guarda.
- MENOR L4.7 (literales en localStorage): cerrado en learn.ts: solo se conservan literales de `SAFE_LITERAL_KEYS` (rule_id, kind, unit, calendar, priority, status); ids y texto libre pasan a `{{variable}}`.

Nada nuevo abierto:
- La tarjeta pasa los valores editables por la persona a `executeWorkflow`, que sigue revalidando cada paso con el schema de su herramienta; las variables solo sustituyen texto.
- `onWorkflowProposal` busca el flujo en el store por id; si no existe, ignora. Una propuesta nueva reemplaza a la anterior (una sola tarjeta).

Observaciones sin gravedad (no bloquean):
- execute.ts:25 · MENOR · `MUTATING` es una lista fija: una herramienta de escritura futura quedaría sin bloqueo hasta añadirla. Mejor marcar `mutates: true` en la definición de la herramienta.
- No verificado: ejecución de pruebas (`workflows.test.mjs`, `pending.test.mjs`) y comportamiento visual de la tarjeta; autenticación de la ruta de transcripción sigue sin revisarse (como en ronda 1).

APROBADO
