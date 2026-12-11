# T9 — Telegram vía Hermes: avisos al celular y respuestas → builder-conexiones (intento 1)

**Timebox:** 150 min
**Rama:** feat/t9-telegram · **Worktree:** el tuyo, `C:/Users/mvale/Documents/orbit-wt/t5-assistant`: `git fetch && git switch -c feat/t9-telegram origin/feat/t13-notices` (T13, PR #12, ya trae main y el canal de avisos). Cuando #12 entre, `git merge origin/main`. Si la revisión P2 o QA piden cambios en T5 (#14), los haces en `feat/t5-assistant`.
**Objetivo:** los avisos de Orbit (T13) y los recordatorios del asistente llegan al celular por Telegram a través de Hermes (D12), y responder «SÍ <id>» desde el celular crea el bloque.
**Paso de demo que habilita:** 3 (recordatorio por Telegram) y 4 (aviso → sí → bloque)

## ENTRADAS
- `.team/CONTRATOS.md` §9 (aprobaciones remotas, token L4.6), §11 (avisos, formato SÍ/NO/OTRA), §2 (`notice.sent`, `block.scheduled`) · D7, D12 · `LINEAMIENTOS.md` L4.5, L4.6, L4.10, L4.12
- Hermes: `hermes --help`, `hermes gateway --help`. La terminal hc `orbit-hermes` corre `hermes gateway run` (perfil `equipo`). Mira cómo lo usan `.team/scripts/avisar.sh` y `.team/scripts/telegram-chat.py`. Nunca abras ni imprimas el `.env` de Hermes.

## Hacer
1. Canal Telegram que implementa el canal de avisos de T13 y envía con Hermes como proceso hijo con argumentos (nunca un shell con texto interpolado, L4.5). Perfil y destino configurables por entorno, con los de la demo por defecto.
2. Respuestas: averigua cómo Hermes entrega los mensajes entrantes (hook, webhook local, archivo o CLI) y conéctalo a `POST /api/notices/:id/respond` (`SÍ`/`NO`/`OTRA <id>`). Solo se aceptan respuestas del chat configurado, con id de aviso válido y no atendido. **Sin polling propio del bot** (choca con el gateway de Hermes, HTTP 409): si Hermes no permite recibir sin chocar, `ESCALA` con lo que encontraste.
3. La herramienta `schedule_reminder` del asistente deja de responder "no disponible": crea un aviso programado (API de T13) que sale por este canal.
4. Sin nombres de clientes en el texto salvo que la persona lo active (L4.10). Ningún token en logs (L4.12).

## NO hacer
- Bot propio, `getUpdates`, UI.

## Criterio de aceptación
- [ ] `tick` de T13 a las 07:30 del día anterior a un vencimiento → mensaje real en el Telegram de la persona con el formato de §11.
- [ ] Responder «SÍ <id>» desde el celular → bloque creado y `block.scheduled` por WS.
- [ ] Recordatorio pedido al asistente para dentro de 2 minutos → llega a su hora.
- [ ] Pruebas del parser de respuestas y del canal con Hermes simulado; `bash scripts/check.sh` verde.

## Entrega
PR contra main (ya puedes hacer push: permisos D23 en main) + `.team/handoffs/T9-builder-conexiones.md`. Después, revisión de seguridad P2.
