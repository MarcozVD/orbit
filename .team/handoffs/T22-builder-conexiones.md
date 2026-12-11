# T22 — builder-conexiones — HECHO

**Tiempo usado:** ~75 de 120 min · **Rama / commit:** `feat/t22-desktop-notices` @ `867ed77` (merge de `main` `6fe7bb9`, ya con T20; antes merge de T5 `f570bde` porque `schedule_reminder` vive en #14). Cuando entre #14, merge de `main` y el PR queda solo con T22.

## Qué se hizo

- **Notificación nativa (Windows).** `tauri-plugin-notification` (D43) registrado en el shell, permiso `notification:default` en `capabilities` y solo los permisos de ventana que hacen falta (`allow-unminimize`, `allow-set-focus`, `allow-is-focused/minimized/visible`). `apps/desktop/src/notify/desktop.ts`: toast solo si la ventana no tiene el foco, está minimizada o no es visible (`shouldNotifyDesktop`, puro y probado); permiso pedido una vez; `onAction` traduce el clic (`actionId: "tap"`) a foco + módulo; ids numéricos estables por aviso.
- **Puente de eventos.** `NoticeBridge` envía a Windows los `notice.sent` y las preguntas de agentes (`question.received`/`created`) cuando Orbit no está delante; el clic (toast físico probado) trae la ventana al frente y abre el módulo: Plan del día para avisos, **Agentes enfocado en esa pregunta** (`agents:<questionId>`, con `questionId` en `PanelParams`, resalte y scroll) o Bandeja si el id no viene. `moduleForTarget` es puro y tiene prueba.
- **Responder dentro de la app.** `apps/desktop/src/notify/AnswerCards.tsx` + `pending.ts`: cuando llega un aviso con `proposed_block`, se muestra una tarjeta con **Sí / No / Otra hora** que llama a `POST /api/notices/:id/respond` (nuevo método `respondNotice` en el cliente) y pide refresco inmediato (`orbit:refresh` en `OrbitProvider`) sin recargar. Dedupe por id de aviso, 409 = ya respondido (se retira la tarjeta), «Otra hora» muestra las franjas que devuelve la API. No toca el toaster de T18: Sileo sigue para lo informativo.
- **Recordatorios sin Telegram.** Traído de #18 **solo** lo que no es canal: `NoticeKind::Reminder` en `orbit-core` (aditivo), `messages::reminder` (`[Orbit] Recordatorio: <title>`, carga `{ item_id, title, at }`), el motor de `crates/notify` entrega cada recordatorio una vez a su hora (10 min de gracia, horas de silencio respetadas) y `schedule_reminder` crea `Item { kind: reminder, starts_at }` con `at`/`in_minutes` y el prompt con hora local. Nada de `hermes-hook`, `telegram.rs` ni ids de chat (el gancho se desinstaló y `hermes-hook.json` se borró).

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (toda la batería Rust, clippy `-D warnings`, tipos al día, lint limpio, **60/60 JS**).
- `pnpm --filter desktop test` → **50 verdes**, incluidos los nuevos de `desktop.test.mjs` (cuándo notificar, ids estables, dedupe de tarjetas) y los del asistente/recordatorios.
- `cargo test -p notify` → **4/4** en `engine.rs` (recordatorio a su hora, una vez, silencio, cupo).
- **Notificación real de Windows** con Orbit minimizada: `tick` a las 07:30 → toast «Aviso de Orbit · [Orbit] Mañana vence «Preparar alegatos»…» (captura `.team/capturas/T22-notificacion.png`).
- **Pregunta de agente:** `POST /api/questions` con `from: agent` mientras Orbit está minimizada → toast «Pregunta de Agente Demo · ¿Envío el escrito hoy?» (`.team/capturas/T22-pregunta-toast.png`). **Clic físico sobre el toast** (ratón) → Orbit pasa a primer plano (PID de primer plano = PID de Orbit) y se abre **Agentes** con la pregunta resaltada y desplazada (`.team/capturas/T22-pregunta.png`). Automatizable: el toast se localiza por captura de la esquina y el clic se hace por coordenadas; con el AUMID empaquetado el texto del toast también aparece en UI Automation.
- **Respuesta real:** la tarjeta apareció con la ventana al frente; clic en **Sí** (UI Automation sobre el WebView) → `time_block` creado por el actor persona y el aviso queda `answer: yes`; el bloque aceptado se vio en el módulo Plan del día.
- **Recordatorio real:** `Item { kind: reminder }` a las 19:17:18 → toast «Aviso de Orbit · [Orbit] Recordatorio: Llamar al juzgado» por el mismo camino.
- **Gancho de Telegram desinstalado** (`uninstall.ps1 -Profile equipo`) y `%LOCALAPPDATA%\orbit\hermes-hook.json` borrado; `hermes` sin tocar su `.env`.

## Criterio de aceptación

- [x] Con Orbit minimizada, `tick` produce una notificación de Windows real — captura y aviso observado.
- [x] Clic en el toast → trae Orbit al frente con el aviso abierto — **probado con clic físico**: primer plano = Orbit y Agentes abierto en la pregunta (captura). En dev el toast dice «Windows PowerShell» (build sin empaquetar) — `HUECO`.
- [x] «Sí» crea el bloque y aparece en el plan; «No» usa la misma ruta (no se pulsó «No» — misma función, `answer: no`); sin duplicados: dedupe por id de aviso + 409 retira la tarjeta.
- [x] Recordatorio por el mismo camino — toast observado (sin captura; ver Atajos).
- [x] Pregunta de agente → notificación → módulo Agentes en esa pregunta — toast + clic físico + captura; prueba de `moduleForTarget`/`noticeFor` en `apps/desktop/test/targets.test.mjs`.
- [x] Gancho de Hermes desinstalado y token borrado. `check.sh` verde.
- [x] Capturas: `T22-notificacion.png` (aviso), `T22-pregunta-toast.png` (pregunta) y `T22-pregunta.png` (Agentes con la pregunta). **La tarjeta no tiene captura**: al capturar, una ventana flotante del sistema de la persona la tapaba; se verificó en pantalla y con el clic real, y no se publicó su escritorio privado.

## Cierre QA (RECHAZADO → corregido)

- **H70 (integ) — `compute_deadline` inventaba `amount`/`unit`:** corregido. Con D40 el motor resuelve la cantidad y la unidad desde `rule_id`; mandar `amount: args.amount ?? 1` y `unit: args.unit ?? "business_days"` daba `RuleMismatch` (422) y rompía el paso 3 por la vía del asistente. Ahora la petición es `{ calendar, rule_id, ...args }`: solo viaja lo que el modelo aportó. Prueba nueva: `compute_deadline` con solo `rule_id` → la petición **no** lleva `amount` ni `unit` (`loop.test.mjs`, ok).

- **BLOQUEANTE (horas de silencio en preguntas):** corregido. `apps/desktop/src/notify/quiet.ts` concentra la regla (`isQuietHour` 22:00–07:00 y `desktopAction`): dentro de la franja una pregunta **no genera toast**, se **encola** (`deferredNotices`) y el `NoticeBridge` la notifica al salir de la franja (intervalo de 30 s, en cuanto `due()` deja de estar en silencio); los avisos (`notice.sent`) no generan toast en silencio (el motor ya los silencia). La pregunta sigue visible en la app en el momento (Sileo/Agentes). Prueba: `quiet.test.mjs` (límites 21:59/22:00/06:59/07:00/12:00, cola que no se pierde ni se duplica, y la matriz `desktopAction`).
- **MAYOR de la tarjeta:** el mensaje de la tarjeta ya no muestra «Responde: SÍ block:…»; `cardMessage` corta esa línea (prueba incluida).
- **SUGERENCIA del selector:** `AgentsModule` compara `dataset.questionId` en vez de interpolar en `querySelector` (sin `DOMException`).
- `check.sh` **exit 0** tras el cambio (**60/60 JS**).

## Ruta de demo

- `orbit demo` (Tauri) + `ORBIT_API_PORT` propio si 8765 está ocupado. Atajo documentado: `POST /api/notices/tick {"now":"2026-12-10T07:30:00-05:00"}` con el token local fuerza el aviso del paso 4; para el recordatorio, crear un `Item { kind: reminder, starts_at: <ahora+2 min> }` con `POST /api/items`.
- Pasos 3, 4 y 6: notificación nativa y respuesta en la app funcionan ya; el «clic en el toast» y la pregunta→Agentes quedan para la prueba con la persona y T20.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/notify/desktop.ts` (`HUECO`) | En un build sin empaquetar el toast se muestra como «Windows PowerShell» | El AUMID de Windows solo se registra al instalar; el contenido y el clic son los de Orbit | Instalar el MSI/NSIS para el vídeo, o registrar el AUMID del binario |
| Verificación | Sin captura de la tarjeta | Una ventana flotante de la persona tapaba la tarjeta; no se publican capturas de su escritorio privado | Repetir la captura en una sesión limpia |
| Rama | Encima de T5 (#14), que no está en `main` | `schedule_reminder` es de T5; #14 es el siguiente en la cola | Merge de `main` cuando entre #14 |

## Preguntas abiertas

- ¿El vídeo se graba con el build instalado? Con `cargo run` el toast dice «Windows PowerShell».
- ¿La persona quiere el toast también con la ventana al frente? Hoy solo aparece cuando Orbit no está delante (evita duplicar Sileo).

## Limpieza

- App, Vite y API de prueba detenidos; bases temporales y token temporal borrados; `T22-*` guarda las tres capturas (aviso, pregunta y Agentes). `git status` limpio.






