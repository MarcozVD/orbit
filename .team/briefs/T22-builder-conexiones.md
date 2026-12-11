# T22 — Avisos de Orbit en el escritorio (sin Telegram) → builder-conexiones (intento 1)

**Timebox:** 120 min
**Rama:** feat/t22-desktop-notices (desde `origin/main`) · **Worktree:** el tuyo (`orbit-wt/t5-assistant`), rama nueva (P1)
**Objetivo:** Orbit "te habla primero" en el escritorio: el aviso llega como notificación de Windows y se responde dentro de la app.
**Paso de demo que habilita:** 3, 4 y 6 (D43)

## Contexto
- D43: Telegram NO es parte de Orbit. Solo es el canal del equipo de agentes para avisar a la persona (Hermes, `avisar.sh`). #18 no se mergea.
- Núcleo de avisos en main (T13): `Notice`, `GET /api/notices`, `POST /api/notices/:id/respond`, canal in-app (trait), `POST /api/notices/tick` (demo). Toaster Sileo en main (T18). Contratos: `.team/CONTRATOS.md` §1, §11.

## Hacer
0. **Deshacer lo de T9 fuera del repo:** desinstala el gancho del perfil `equipo` de Hermes con tu script (`uninstall`), borra `%LOCALAPPDATA%\orbit\hermes-hook.json` y confirma que `hermes` queda como estaba. No toques el `.env` de Hermes.
1. **Notificación nativa:** `tauri-plugin-notification` (oficial de Tauri, aprobado en D43). Cuando llega un aviso nuevo (bus `notice.*` o sondeo de `/api/notices`) y la ventana no tiene el foco o está minimizada: notificación de Windows con el mensaje del aviso ("Mañana vence el recurso del proceso Pérez. ¿Te reservo 9–11?"). Clic: trae Orbit al frente y abre el aviso. Permiso en `capabilities` solo para lo necesario.
2. **Responder dentro de la app:** con la ventana al frente, el aviso con propuesta se muestra con Sileo (`sileo.action`) o una tarjeta con **Sí / No / Otra hora**; responder llama a `/api/notices/:id/respond` y el bloque aparece en Hoy y Plan del día sin recargar. Sin duplicar el Toaster ni las reglas de T18 (vista actual, posiciones por ancho).
3. **Recordatorios:** trae de #18 solo lo que no es Telegram: `NoticeKind::reminder` (CONTRATOS §1/§11) y la herramienta `schedule_reminder` del asistente apuntando al canal de escritorio. Nada de `hermes-hook`, `telegram.rs` ni ids de chat.
4. **Preguntas de agentes (paso 6):** una pregunta nueva del puente (`question.created`) también dispara la notificación nativa; el clic abre el módulo Agentes en esa pregunta.
5. Atajo de demo documentado: `orbit demo` + `POST /api/notices/tick` para forzar el aviso del paso 4.

## NO hacer
- Telegram, Hermes, ntfy o cualquier canal fuera del equipo. Tocar el Toaster/estilo de T21 (lo hace builder-app). Cambiar CONTRATOS (si hace falta, ESCALA).

## Criterio de aceptación
- [ ] Con Orbit minimizada, `tick` produce una notificación de Windows real; clic la trae al frente con el aviso abierto.
- [ ] "Sí" crea o confirma el bloque y aparece en Hoy; "No" lo descarta; sin duplicados con varios clics.
- [ ] Recordatorio pedido al asistente ("recuérdame mañana a las 9…") llega por el mismo camino.
- [ ] Pregunta de agente → notificación → módulo Agentes.
- [ ] Gancho de Hermes desinstalado y archivo de token borrado. `bash scripts/check.sh` verde.
- [ ] Capturas `.team/capturas/T22-*.png` (notificación de Windows y respuesta en la app).

## Entrega
PR + `.team/handoffs/T22-builder-conexiones.md`. P2 por revisor-seguridad (permisos de Tauri, respond).
