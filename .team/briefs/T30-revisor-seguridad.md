# T30 — P2 de PR #34 → revisor-seguridad (intento 1)
**Commit:** `fix/t30-tool-mutates` @ `fe0a37b` (`git diff origin/main...fe0a37b`), solo lectura. Origen: H-sec-1 de tu P2 ronda 2 de #31.
## Revisar
- `mutates` obligatorio en el tipo (no opcional, sin valor por defecto que lo apague).
- Cada herramienta que escribe está en `true`; el bloqueo en `executeWorkflow` usa `tool.mutates` y no hay otra vía de ejecución de flujos sin `context.confirmed`.
- Las protecciones de #31 (sin `confirm` del modelo, `strictObject`) siguen intactas.
## Entrega
`.team/handoffs/T30-revisor-seguridad.md` APROBADO / RECHAZADO (MAYOR / MENOR) y una línea en `.team/canal.md`.
