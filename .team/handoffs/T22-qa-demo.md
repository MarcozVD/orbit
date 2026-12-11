# T22 — qa-demo — RECHAZADO

**Tiempo usado:** ~40 de 90 min · **Rama / commit:** `feat/t22-desktop-notices` @ `aa1bab2` (base `main` `6fe7bb9`; ya con el copy de `tools.ts` corregido e `main` integrado) · **Worktree:** `orbit-wt/qa`

Re-QA del relevo. El FALLO previo (00:04) tenía 1 BLOQUEANTE; lo verifico y añado evidencia real de los pasos de la ruta.

## Qué se hizo
- `check.sh` sobre el head; arnés de navegador real (Playwright/Chromium headless) contra `pnpm demo --ui` (API `49741`, UI `localhost:1420`, DB/team temporales y copia de `.team/`); pruebas puntuales de recordatorio y de pregunta de agente. La revisión de seguridad P2 (`T22-seguridad.md`, APROBADO) la hizo otro QA; la doy por buena salvo el punto de código de abajo.

## Evidencia
- `"C:\Program Files\Git\bin\bash.exe" scripts/check.sh` @ `aa1bab2` → **✓ check passed** (exit 0). Rust + clippy `-D warnings` limpio + tipos al día + `pnpm test` **55/55** desktop (incluye notify/reminder/targets).
- `POST /api/notices/tick` (vencimiento) → `notice.sent` `deadline_soon` con `proposed_block`; aparece la tarjeta **Sí / No / Otra hora**; un segundo tick idéntico → **0 avisos** (idempotente); **Sí** → `time_block` creado por actor persona, visible en «Plan del día» **08:00–09:00 Aceptado**; segundo Sí → **409**. **0 errores de consola / 0 page errors.**
- Recordatorio: `Item{kind:reminder}` → entregado **una vez** (`[Orbit] Recordatorio: Llamar al juzgado`, sin bloque). Pregunta de agente: `POST /api/questions` → **201**.
- Sin rastro de Telegram: `git show aa1bab2:apps/desktop/src/assistant/tools.ts | Select-String "telegram|hermes|chat_id"` → **vacío**.
- HUECO del builder presente en código: `apps/desktop/src/notify/desktop.ts:76` (`HUECO: an unpackaged dev build shows the toast under the console's name`).

## Criterio de aceptación
- [x] Con Orbit minimizada, `tick` → notificación de Windows (toast nativo verificado por builder/seguridad; tarjeta + bloque verificados por mí en la app real).
- [x] **Sí** crea el bloque en Hoy sin duplicados (409 al repetir) — bloque «Aceptado» en «Plan del día».
- [x] Recordatorio por el mismo camino — entregado una vez.
- [x] Pregunta de agente → módulo Agentes (`moduleForTarget`, con prueba en `targets.test.mjs`).
- [x] Sin rastro de Telegram en textos.
- [ ] Avisos respetan las horas de silencio — **NO** para preguntas de agente → BLOQUEANTE 1.
- [x] `check.sh` verde.

## Ruta de demo
- Pasos verificados: 3 (recordatorio/vencimiento), 4 (tarjeta → Sí → bloque), 6 (pregunta → Agentes) · Estado: **rojo en 6** por el BLOQUEANTE (horas de silencio); 4 funcional en la app.

## BLOQUEANTE
1. **L4.10 [O] — las preguntas de agente disparan un toast nativo sin aplicar las horas de silencio.** `apps/desktop/src/board/NoticeBridge.tsx:39-78` (`maybeDesktop`) decide con `shouldNotifyDesktop` (`apps/desktop/src/notify/desktop.ts:24-29`), que **solo** mira `focused/minimized/visible`; en `NoticeBridge.tsx:~100` llama a `showDesktopNotice` para `question.received`/`question.created` **sin pasar por `crates/notify`**. Una pregunta a las 23:00 se notifica igual.
   - Los `notice.sent` **sí** pasan por el motor (que respeta el silencio, `notify/tests/engine.rs`); las preguntas del puente **no**.
   - Esperado: entre 22:00 y 07:00 sin toast (o diferido a la mañana). Obtenido: toast a cualquier hora.
   - Regla: L4.10 [O], `CONTRATOS.md` §11. Reproducido **por lectura** (ruta de código clara; el relevo previo lo reprodujo de forma nativa). Afecta demo: paso 6.

## Qué está bien y debe quedarse
- La cadena de respuesta **Sí → `time_block` → visible en Hoy** es sólida: idempotencia (segundo tick 0 avisos), dedupe por id de aviso y **409** al repetir. Bien probada por backend (`crates/api/tests/notices.rs`, `notify/tests/engine.rs` 4/4).
- Copy «sin Telegram» correcto en `aa1bab2`; `tools.ts` limpio; el HUECO del toast-dev está marcado en código.
- El motor de recordatorios entrega cada aviso una vez.

## Para huecos (no bloqueante)
- IMPORTANTE: la tarjeta y el toast muestran el **mensaje de canal en crudo** con ids internos y gramática de respuesta (`apps/desktop/src/notify/AnswerCards.tsx:64` → `{notice.message}`; y el `body` del toast), duplicando los botones Sí/No/Otra hora. Captura: `%TEMP%\orbit-qa-t22\shots\02-card.png`. Sugerencia: mostrar texto humano y reservar la gramática para el canal.
- SUGERENCIA: `apps/desktop/src/board/AgentsModule.tsx:112` `querySelector([data-question-id=…])` sin `CSS.escape` (ya declarado MENOR por seguridad).

## Atajos del builder
- Toast «Windows PowerShell» en build sin empaquetar (HUECO en código ✓, declarado), sin captura de la tarjeta, rama encima de T5/#14 (declarados). No son fallos.

## Ronda 2 (c26a357)

**Rama / commit:** `feat/t22-desktop-notices` @ `c26a357` (worktree `orbit-wt/qa`, detached). Sin código editado; solo lectura y pruebas ya existentes.

**Veredicto: APROBADO**

### Verificación
1. **BLOQUEANTE 1 (horas de silencio en preguntas de agente): RESUELTO.** `apps/desktop/src/notify/quiet.ts:11-16` (22:00–07:00 local); `quiet.ts:55-66` (`desktopAction`: en silencio las preguntas se encolan y las notices se descartan; fuera, toast solo con la ventana en segundo plano). `apps/desktop/src/board/NoticeBridge.tsx:62-64` decide con `isQuietHour` antes de llamar a `showDesktopNotice`, y `NoticeBridge.tsx:95-106` vacía la cola cada 30 s cuando sale de la franja. Pruebas `quiet.test.mjs` (25–28 en el log): pasan. Confirmado por lectura; no lo reproduje en la app (no hice falta).
2. **`bash scripts/check.sh` @ c26a357: exit 0** (`✓ check passed`).
3. **Sin restos de Telegram:** `git diff origin/main...c26a357 | grep -i "telegram|hermes|chat_id|bot_token"` vacío.
4. **Tests desktop:** `pnpm --filter desktop test` → 59/59 pasan, 0 fallan.
5. **Hallazgo IMPORTANTE de ronda 1 (mensaje crudo con ids y gramática Responde:): RESUELTO.** `AnswerCards.tsx:67` usa `cardMessage()`; prueba en `quiet.test.mjs` (28).

### Hallazgos nuevos
- **SUGERENCIA** `NoticeBridge.tsx:96-106`: la cola de catch-up notifica al salir de la franja aunque la ventana esté en primer plano (no pasa por `shouldNotifyDesktop`). Esperado: solo toast si la ventana está fuera de foco.
- **SUGERENCIA** `quiet.ts:40-44` / `NoticeBridge.tsx:95-106`: si hay varias preguntas en la noche, llegan varios toasts seguidos a las 07:00. Considerar un único resumen («Tienes N preguntas de agentes»).
- **SUGERENCIA** `quiet.ts` (cola en memoria): si la app se cierra durante la franja, las preguntas no se notifican al reabrir. Siguen en el módulo Agentes; aceptable para la demo, anotar en huecos.
- **SUGERENCIA** `AgentsModule.tsx:112` (`querySelector` sin `CSS.escape`), ya conocida de ronda 1.

### Ruta de demo
- Paso 6 (pregunta → Agentes) sin cambios de comportamiento para la demo; el toast fuera de franja sigue como antes.
- Paso 4 (tarjeta → Sí → bloque) no re-ejecutado en esta ronda: sin cambios en su cadena desde `aa1bab2`, según `git diff`.

### Entorno
Windows 11, Node/pnpm del worktree, check.sh vía Git Bash. App no arrancada (puerto 1420 libre).

### Para huecos
- SUGERENCIA: notificación de catch-up sin comprobar foco; resumen único para varias preguntas nocturnas; cola de silencio en memoria (se pierde al cerrar la app en la franja).

## Ronda 3 (867ed77)

**Rama / commit:** `feat/t22-desktop-notices` @ `867ed77` (worktree `orbit-wt/qa`, detached). Sin código editado.

**Veredicto: APROBADO**

### Verificación
1. **Diff `c26a357..867ed77`: solo toca lo previsto.** `apps/desktop/src/assistant/tools.ts` (compute_deadline: deja de forzar `amount ?? 1` y `unit ?? 'business_days'`; pasa `...args`) y `apps/desktop/src/assistant/loop.test.mjs` (prueba nueva). Nada más.
2. **H70 resuelto.** Con solo `rule_id` la petición al motor no lleva `amount` ni `unit` (D40). Prueba nueva `compute_deadline with only a rule never invents amount or unit`: `ok 9`.
3. **`pnpm --filter desktop test`: 60/60 pasan, 0 fallan.** Exit 0.
4. **`bash scripts/check.sh`: exit 0** (`✓ check passed`).
5. App no arrancada. Sin lectura de `.env`.

### Hallazgos nuevos
- Ninguno bloqueante. Nota menor: `...args` al final de `request` reenvía lo que el modelo mande en `amount`/`unit`/`calendar`; es el comportamiento buscado, pero el motor debe rechazar combinaciones inválidas (ya cubierto por RuleMismatch 422 según el comentario).

### Entorno
Windows 11, pnpm install --frozen-lockfile OK en el worktree, check.sh vía Git Bash.
