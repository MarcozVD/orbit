# T25 — builder-conexiones — HECHO

**Tiempo usado:** ~90 de 90 min · **Rama / commit:** `feat/t25-voice` @ `48c25e3` (merge de T24+T23; el micrófono va en el chat compartido de `AssistantProvider`, orbe y caja) (desde `feat/t24-workflows` `71d605d`; PR #29 contra `main`, apilado sobre #28).

## Qué se hizo

- **Micrófono en el chat** (`packages/ui/src/assistant/animated-ai-chat.tsx`): botón activo con estado de grabación (rojo), **medidor de nivel** y «Escuchando… clic para enviar»; el texto de ayuda pasa a «Adjuntos: próximamente» (la voz ya funciona). Al terminar, el texto transcrito se pone en la entrada y se envía solo.
- **Grabación** (`apps/desktop/src/assistant/voice.ts` + `useVoiceInput.ts`): `MediaRecorder` + analizador de nivel RMS; para con clic o **1,6 s de silencio** tras hablar (tope 30 s); `stop` → `POST /api/assistant/transcribe` (Whisper de Groq, ruta existente) → texto recortado. Máquina de estados `idle → recording → transcribing` y errores claros en español (permiso, sin micrófono, ocupado, red). El audio vive en memoria: nada en disco ni en logs (L4.1/L4.12).
- **El pedido hablado se ejecuta**: el prompt incluye los espacios del perfil y hay una herramienta `list_spaces`, de modo que el asistente elige el `space_id` en vez de preguntarlo (esto también mejora el asistente y los flujos de T24).

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (Rust, clippy `-D warnings`, tipos, lint, **77/77 JS**).
- `voice.test.mjs`: transiciones del grabador; mapeo de errores (`NotAllowed`, `NotFound`, `TrackStart`); regla de silencio; nivel 0–100; transcripción recortada y audio vacío rechazado; sin micrófono en el runtime.
- **Punta a punta con voz y modelos reales**: WAV generado con la voz española del sistema («crea una entrega de Cálculo para el viernes»), reproducido por el **micrófono falso de Chromium** (`--use-file-for-fake-audio-capture`); el audio fue a **Whisper real** (Groq), el asistente llamó `list_spaces` y `create_item`, y se creó `Entrega de cálculo` (2026-12-13, espacio `space:entregas`, `source: assistant`) — verificado por API.
- Capturas: `.team/capturas/T25-grabando.png` (grabación con nivel) y `T25-transcrito.png` (línea de tiempo «Buscando el espacio / Creando la actuación / Listo» y respuesta).

- **Tras el merge de T23** la voz vive en el chat compartido (AssistantProvider): orbe y caja comparten la misma grabación y el mismo hilo. El componente y el hook son los mismos de la prueba punta a punta; no se repitió la captura después del merge (check y pruebas sí).

## Criterio de aceptación

- [x] Decir «crea una entrega de Cálculo para el viernes» crea el ítem — verificado con voz sintetizada por la voz del sistema y el micrófono falso, Whisper y modelo reales; **NO EJECUTADO con micrófono físico** (el arnés no tiene uno).
- [x] Pruebas del estado del grabador y errores; `check.sh` verde.
- [x] Captura `T25-*` (grabando y transcrito).

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Verificación | Micrófono **falso de Chromium** reproduciendo un WAV de la voz del sistema; no hay micrófono físico en el arnés | Grabar la frase a mano no es automatizable aquí; la ruta de audio/Whisper/modelo sí es real | Probar con el micrófono de la persona en la ventana Tauri |
| `animated-ai-chat.tsx` | La transcripción **se envía sola** (no se queda para editar) | El brief lo permite («se envía o se edita antes»); un solo gesto para el vídeo | Un ajuste «revisar antes de enviar» o parar el auto-envío |
| Tauri/WebView2 | Permiso de micrófono no verificado en la ventana empaquetada | En escritorio no hay permiso de Tauri; lo gestiona Windows/WebView2 | Primera prueba física: aceptar el permiso de Windows |
| Rama | Encima de T24 (#28) | El brief lo pide (`desde feat/t24-workflows`) | Merge de `main` cuando entre #28 |

## Preguntas abiertas

- ¿El vídeo usa el micrófono real? Probar la primera vez en la ventana Tauri y aceptar el permiso de Windows (Privacidad → Micrófono).
- ¿La transcripción debe dejar el texto en la caja para editarlo? Hoy se envía sola.

## Limpieza

- App, Vite (1442), API (8878), WAV, perfil de Playwright, DB/token temporales y `.env.local` de prueba borrados. `git status` limpio. Capturas `T25-*` conservadas.


