# T24b — builder-conexiones — HECHO

**Tiempo usado:** ~55 de 60 min · **Rama / commit:** `fix/t24b-workflow-confirm` @ `1384289` (desde `origin/main` `7841e6e`; PR #31).

## Qué se hizo

- **MAYOR (confirmación de `run_workflow`):** ahora es del código.
  - `run_workflow` **no ejecuta nunca**: se eliminó `confirm` de su esquema y de los parámetros; devuelve una propuesta (`requires_confirmation`, flujo, pasos con etiqueta, variables y valores propuestos).
  - El modelo no puede ordenar la ejecución: si manda `confirm:true`, el `strictObject` lo rechaza y no pasa nada (prueba).
  - La única vía de ejecución es el botón **Ejecutar** de la tarjeta `WorkflowOffers` (nueva, en `NoticeHost` junto a la de avisos): llama a `executeWorkflow` con `ToolContext.confirmed = true` puesto por la app, no por el modelo.
  - `executeWorkflow` **rechaza pasos que crean o mueven** (`create_item`, `schedule_block`, `schedule_reminder`) si `confirmed !== true`, y responde «La persona tiene que pulsar «Ejecutar» en la tarjeta del flujo».
  - El módulo Flujos ejecuta con `confirmed: true` porque el clic en su botón es la confirmación real.
  - Se quitó el aviso `confirmed` del prompt y la regex sobre el texto del modelo.
- **MENOR (privacidad de voz):** el aviso de `messages.ts` dice que el audio de la voz se envía a Groq para transcribirlo y que no se guarda en disco ni en registros.
- **MENOR (aprendizaje sin literales):** `learn.ts` convierte en variables los ids (`space_id`, `project_id`, `item_id`, `calculation_id`) y el texto libre (`description` → `{{description}}`, etc.); solo quedan literales estructurales (`rule_id`, `kind`, `unit`, `calendar`, `priority`, `status`). Un nombre de cliente en `description` ya no se guarda.

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (Rust, clippy `-D warnings`, tipos, lint, **87/87 JS**).
- `workflows.test.mjs`: `run_workflow` solo propone y no toca la API; `runWorkflowArgs` rechaza `confirm`; `executeWorkflow` bloquea mutaciones sin `confirmed` y ejecuta con él; el loop convierte la llamada en propuesta y no hay `create_item`; el modelo con `confirm:true` recibe error de esquema; el aprendizaje convierte ids y descripciones y no guarda «Pérez».
- `pending.test.mjs`: una propuesta reemplaza a la anterior y se descarta de forma idempotente.

## Criterio de aceptación

- [x] El modelo manda `confirm:true` sin clic → no se ejecuta nada (esquema + guard + prueba).
- [x] La ejecución real requiere el botón «Ejecutar» de la tarjeta.
- [x] Aviso de privacidad de voz actualizado.
- [x] Aprendizaje sin literales sensibles.
- [x] `check.sh` verde.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `WorkflowOffers` | La tarjeta vive en `NoticeHost`, no dentro del chat | Es el host de notificaciones ya montado para las tarjetas de avisos (T22) | Moverla al chat si T23 quiere el flujo dentro del hilo |
| Verificación | Sin prueba con el modelo real del clic en «Ejecutar» tras el cambio | La lógica es determinista y está cubierta por pruebas; el clic se probó en T24 antes del cambio de control | Repetir el recorrido con el modelo en la prueba de escritorio de la persona |

## Preguntas abiertas

- Si el flujo no tiene pasos que crean/mueven (solo consultas), se ejecuta sin tarjeta? Hoy también pasa por la tarjeta; se puede relajar si molesta.

## Limpieza

- Worktree limpio, sin procesos ni temporales. PR #31 y handoff.
