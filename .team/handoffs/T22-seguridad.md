# T22 — revisión de seguridad P2 (L4), PR #22 @ `587ec68`

Solo lectura, revisión parcial (se cortó por cuota; ver «No verificado»).

apps/desktop/src/assistant/tools.ts:7-8,315 · L4.10 · MENOR · La descripción de `schedule_reminder` (la ve el modelo) y el comentario dicen que el recordatorio llega «al celular por Telegram». T22 quitó el canal, así que es falso y el modelo se lo dirá a la persona. · Cambiar a «aviso de escritorio de Orbit».
apps/desktop/src-tauri/capabilities/default.json · L4 · MENOR · `notification:default` incluye más permisos que notificar (canales, listar/cancelar, registrar acciones). No hay shell, fs ni http nuevos. · Aceptable; si se quiere mínimo, listar `notification:allow-notify`, `allow-is-permission-granted`, `allow-request-permission` y `allow-register-listener`.
apps/desktop/src/board/NoticeBridge.tsx:365-371 · L4.10 · MENOR · El toast de Windows lleva `question.text` completo (texto escrito por un agente), visible en la pantalla de bloqueo o en el centro de notificaciones. Los avisos (`notice.message`) sí salen sin nombre de cliente por defecto. · Truncar o usar texto genérico («Un agente te pregunta») salvo opción activada.

## Verificado sin hallazgos
- Capacidades: solo ventana (`show`, `unminimize`, `set-focus`, `is-*`) y `notification:default`; sin shell, fs ni http (`git diff` de `src-tauri`).
- Respuesta Sí/No/Otra: `respondNotice` codifica el id con `encodeURIComponent` y usa el cliente con token local. El botón se bloquea con `busy`. Un doble clic llega al servidor, que ya resuelve «ya atendido» con 409 en la misma transacción (revisado en T9); la tarjeta retira el aviso con 409. El texto del aviso se pinta como texto de React, sin HTML.
- `schedule_reminder`: `z.strictObject` con `title` ≤ 200, `at` con validador de timestamp, `in_minutes` 1–1440, exactamente uno de los dos; además rechaza horas pasadas (< 30 s) o a más de 31 días. Crea un `Item` con la API; no ejecuta texto del modelo.
- Restos de T9: no hay `hermes-hook`, `telegram.rs` ni código/configuración de Hermes en el árbol de `587ec68` (`git grep`). Solo menciones en `IDEA.md` y el `description` de `.opencode/agents/builder-conexiones.md`.
- Sin tokens en logs en `desktop.ts`, `AnswerCards.tsx`, `pending.ts`, `NoticeBridge.tsx`.

## No verificado
- Que el id de chat de Telegram no aparezca en ningún sitio: mi `git grep` mostró solo 10 líneas (sin coincidencia de ese id) y puede haber más.
- El validador `timestamp` de `schemas.ts` (solo vi su uso).
- `crates/notify` (entrega de recordatorios) y `mapping.ts`.
- No ejecuté tests ni `check.sh`.

## Veredicto
APROBADO — sin BLOQUEANTE ni MAYOR. Pendiente rápido: corregir el texto de Telegram en `tools.ts` y repetir `git grep -n 5246211784` sin límite antes de fusionar.

## Cierre de pendientes (segunda pasada)
- `git grep -n 5246211784 587ec68`: sin coincidencias. Id de chat de Telegram ausente del PR.
- `.team/scripts/*` (`avisar.sh`, `telegram-chat.py`): sin id de chat ni patrón de token de bot. Son del equipo y no forman parte del diff.
- `timestamp` (`schemas.ts:18`): regex ISO 8601 con zona obligatoria (`Z` o `±hh:mm`). Suficiente; el rango lo limita `schedule_reminder` (≥ 30 s, ≤ 31 días).
- Sigue sin verificar: `crates/notify`, `mapping.ts`, tests y `check.sh`.

Veredicto final: APROBADO (sin cambios). Queda solo corregir el texto de Telegram en `tools.ts:7-8,315`.

---

# Ronda 2 — head `43256b6` (diff desde `587ec68`)

Solo lectura. Revisé `git show 43256b6` (único commit propio de T22 desde `587ec68`), `git diff 587ec68 43256b6 -- apps/desktop/src-tauri` y un `git grep` de Telegram/Hermes/id de chat. El merge `a77c9ae` (main: T20 agentes, onboarding, bridge, CLI) no lo revisé.

apps/desktop/src/assistant/tools.ts:8,315,374 · L4.10 · MENOR (**sigue abierto**) · El head `43256b6` **no incluye** el cambio de textos: la descripción para el modelo (315) y el comentario (8) siguen diciendo «Telegram», y la respuesta al usuario (374) dice «Te aviso a las HH:MM **por Telegram**», que es falso porque el canal ya no existe. · Cambiar los tres textos a «aviso de escritorio de Orbit» (y el test que compare esa cadena, si lo hay).
apps/desktop/src/board/AgentsModule.tsx (efecto `scrollIntoView`) · L4.2 · MENOR (nuevo) · `document.querySelector(\`[data-question-id="${questionId}"]\`)` interpola `questionId`, que viene del destino `agents:<id>` armado desde el payload del evento. Un id con `"` o `]` produce un selector inválido y lanza `DOMException` dentro de `useEffect` (rompe el módulo hasta el error boundary). No ejecuta código ni inyecta HTML. · Usar `CSS.escape(questionId)` o buscar con `Array.from(document.querySelectorAll("[data-question-id]")).find(el => el.dataset.questionId === questionId)`.

## Verificado sin hallazgos
- `src-tauri`: sin cambios de capabilities ni de plugins desde `587ec68`.
- `moduleForTarget` (`layouts.ts`): lista cerrada de destinos (`space:`, `agents:`, `inbox`, resto → plan); el id solo viaja como parámetro del panel y se usa como `key`/comparación y como texto de React.
- `answerQuestion` usa `encodeURIComponent` y el cliente con token local; la tarjeta pinta el texto de la pregunta como texto de React.
- Id de chat (`5246211784`): ausente en `apps`, `crates` y `packages` del head (`git grep`). Sin código ni configuración de Hermes/Telegram; solo menciones en `tools.ts` (arriba), en un test con el agente «Hermes» como nombre de ejemplo y en un comentario de `crates/core/src/actor.rs`.
- Los MENOR de la ronda 1 (`notification:default` más amplio que notificar; toast con el texto de la pregunta de un agente) siguen igual y no bloquean.

## No verificado
- El merge de main (`a77c9ae`), `crates/notify`, `mapping.ts` completo, tests y `check.sh`.

## Veredicto sobre `43256b6`
APROBADO — sin BLOQUEANTE ni MAYOR. Recomendado antes de fusionar: corregir los tres textos de «Telegram» en `tools.ts` (afirmación falsa al usuario) y el selector con `CSS.escape`.

---

# Ronda 3 — head final `aa1bab2` (diff desde `43256b6`)

`git diff 43256b6 aa1bab2`: un solo archivo, `apps/desktop/src/assistant/tools.ts`, 3 líneas de texto (comentario, descripción de `schedule_reminder` para el modelo y respuesta al usuario). Sin cambios de lógica, esquemas ni permisos.

- **`tools.ts:8,315,374` (Telegram) — CERRADO.** Ahora dicen «aviso de escritorio de Orbit». `git grep "por Telegram"` en `apps/` ya no devuelve coincidencias, así que ningún test depende del texto viejo.
- **`AgentsModule.tsx:113` (selector sin escapar) — SIGUE ABIERTO, MENOR.** Sin cambios en este commit: `querySelector(\`[data-question-id="${questionId}"]\`)`. Un id con `"` lanza `DOMException`; no ejecuta código. Arreglo: `CSS.escape(questionId)`. No bloquea.
- Id de chat de Telegram: sigue ausente de `apps/`.
- No ejecuté tests ni `check.sh`.

## Veredicto sobre `aa1bab2`
APROBADO

---

# Ronda 4 — `c26a357` (diff desde `aa1bab2`)

`git diff aa1bab2 c26a357`: `NoticeBridge.tsx`, `AgentsModule.tsx`, `AnswerCards.tsx`, nuevo `notify/quiet.ts` y `quiet.test.mjs`. Sin cambios en `src-tauri`, capabilities, API ni dependencias. No ejecuté tests.

- **`AgentsModule.tsx` (selector sin escapar) — CERRADO.** Ahora busca con `querySelectorAll("[data-question-id]")` y compara `dataset.questionId === questionId`; ya no interpola el id en un selector.
- **Horas de silencio (L4.10) — OK.** `isQuietHour` (22:00–07:00 local) y `desktopAction` en un solo sitio: en silencio, los avisos no generan toast (el motor ya los silencia) y las preguntas de agentes se difieren; fuera de silencio, toast solo si la ventana no está delante. Tests de límites (21:59, 22:00, 06:59, 07:00), dedupe por clave y entrega única.
- **`cardMessage` — OK.** Solo corta la línea «Responde: SÍ … block:<id>» para no mostrar el id interno en la tarjeta; se pinta como texto de React. La regex `\n\s*Responde:` es lineal en la práctica para mensajes de ≤ 3 500 caracteres.
- Respuesta de la tarjeta: sin cambios (mismo `respondNotice`, 409 retira la tarjeta).

## MENOR nuevos (no bloquean)
apps/desktop/src/notify/quiet.ts (`createDeferredNotices`) · L4.10 · MENOR · La cola de preguntas diferidas está solo en memoria y sin tope (dedupe por clave, pero un agente que genere muchas preguntas en silencio la hace crecer; se pierde al cerrar la app). · Poner un tope (p. ej. 50) y descartar o resumir el exceso.
apps/desktop/src/board/NoticeBridge.tsx (catch-up cada 30 s) · L4.10 · MENOR · Al terminar el silencio, el toast diferido se muestra aunque la ventana esté delante (no repite la comprobación `inFront`). Es ruido, no fuga. · Aplicar `shouldNotifyDesktop(await windowState())` antes de cada toast diferido.

## Abiertos de rondas anteriores
`notification:default` más amplio que notificar; toast con el texto de la pregunta de un agente (ahora se difiere en silencio, pero sigue visible en pantalla de bloqueo fuera de él). Sin cambios, no bloquean.

## Veredicto sobre `c26a357`
APROBADO
