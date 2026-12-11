# T9 — Revisión de seguridad P2 → revisor-seguridad (solo lectura)

**Timebox:** 30 min · **PR:** #18 (`feat/t9-telegram` @ b4e62c6, worktree `C:/Users/mvale/Documents/orbit-wt/t5-assistant`) · **Handoff:** `.team/handoffs/T9-builder-conexiones.md` · **Brief:** `.team/briefs/T9-builder-conexiones.md`

## Qué revisar (LINEAMIENTOS L4)
- Canal Telegram: Hermes se invoca como proceso con argumentos, nunca shell con texto interpolado (L4.5); sin nombres de clientes salvo opción (L4.10); ningún token en logs (L4.12).
- **Gancho fuera del repo** en `%LOCALAPPDATA%\hermes\profiles\equipo\hooks\orbit-telegram`: qué ejecuta, que solo acepte el chat configurado y mensajes `SÍ/NO/OTRA <id>`, que no reenvíe otros textos, qué pasa si la API no corre. Script del repo que lo instala y lo quita.
- Token en `%LOCALAPPDATA%\orbit\hermes-hook.json`: comprueba permisos y que no esté en el repo ni en el diff, **sin abrir ni imprimir su valor** (solo existencia y forma).
- `POST /api/notices/:id/respond` desde el gancho: token en tiempo constante, id válido y no atendido, sin reintentos que dupliquen bloques.
- Sin polling propio del bot (D12).

## Entrega
`.team/handoffs/T9-seguridad.md` con hallazgos (`ruta:línea`, severidad, regla) y veredicto `APROBADO` / `RECHAZADO`.
