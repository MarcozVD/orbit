# QA de #21, #22 y #23 → qa-demo (relevo: Antigravity, Gemini)

**Timebox:** 90 min · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/qa` (checkout por commit, `target` propio). Reglas de QA: `agentes/qa-demo.md`.
Orden: **#21 → #22 → #23**. Un veredicto por PR: `APROBADO` / `RECHAZADO` con hallazgos BLOQUEANTE / MAYOR / SUGERENCIA.

## #21 — T21 estilo (feat/t21-style @ 8d5de1c)
Criterios: `.team/briefs/T21-builder-app.md`; handoff `.team/handoffs/T21-builder-app.md`. `bash scripts/check.sh`; app con `pnpm demo --ui`: barra lateral propia (sin código de 21st 14941), botón grafito/azul, orbe que abre el chat y el chat responde (asistente conectado), atajos, claro/oscuro, esquinas 8/6 px. Veredicto: `.team/handoffs/T21-qa-demo.md`.

## #22 — T22 avisos de escritorio (feat/t22-desktop-notices @ 43256b6 o posterior)
Criterios: `.team/briefs/T22-builder-conexiones.md`; handoff `.team/handoffs/T22-builder-conexiones.md`. check.sh; con Orbit minimizada `POST /api/notices/tick` → notificación de Windows; Sí crea el bloque en Hoy sin duplicados; recordatorio; pregunta de agente → Agentes. Sin rastro de Telegram en textos (ojo `apps/desktop/src/assistant/tools.ts`). Veredicto: `.team/handoffs/T22-qa-demo.md`.

## #23 — T17 panel Orbit Lite para Deska (feat/t17-deska @ abc5658) — LO HACE OTRO QA (Claude), sáltalo
Criterios: `.team/briefs/T17-builder-nucleo.md`; handoff `.team/handoffs/T17-builder-nucleo.md`. check.sh; tests del motor TS contra `rules/`; panel estático compila y las acciones responden. La prueba en Deska real NO es tuya (Deska no está instalada). Veredicto: `.team/handoffs/T17-qa-demo.md`.

Al terminar cada uno: una línea en `.team/canal.md` para el integrador.
