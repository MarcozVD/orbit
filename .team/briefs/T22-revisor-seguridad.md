# T22 — Revisión de seguridad P2 → revisor-seguridad (solo lectura)

**Timebox:** 25 min · **PR:** #22 (`feat/t22-desktop-notices`, worktree `C:/Users/mvale/Documents/orbit-wt/t5-assistant`) · **Handoff:** `.team/handoffs/T22-builder-conexiones.md` · **Brief:** `.team/briefs/T22-builder-conexiones.md`

## Qué revisar (L4)
- `tauri-plugin-notification`: permisos en `capabilities` mínimos (solo notificar; nada de shell, fs ni http nuevos).
- Texto de la notificación: sin datos de clientes más allá de lo que ya muestra la app (L4.10); nada de tokens en logs.
- Respuesta Sí/No/Otra → `POST /api/notices/:id/respond`: token, idempotencia (varios clics no duplican bloques), id válido.
- `schedule_reminder` del asistente: validación de fecha/hora y de entrada (zod), sin ejecutar texto del modelo.
- Restos de T9: que no quede código ni configuración de Telegram/Hermes, ni el id de chat, en el diff.

## Entrega
`.team/handoffs/T22-seguridad.md` con hallazgos (`ruta:línea`, severidad, regla) y veredicto `APROBADO` / `RECHAZADO`.
