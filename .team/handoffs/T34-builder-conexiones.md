# T34 — builder-conexiones — HECHO

**Tiempo usado:** ~70 de 240 min · **Rama / commit:** `feat/t34-home-agent` @ `a66f418` (desde `origin/main` `358b349`; PR #39).

## Qué se hizo

1. **Inicio (primera vista).** `views/HomeView.tsx` + `views/home.ts` (lógica pura): miga con ícono, saludo por hora con el nombre local, contexto real del store («Ayer se trabajó en X», «Mañana vence Y», vencidos), tres tarjetas de cifras y 2–3 acciones de un clic. Composer con micrófono y texto; pasos y respuesta a la vista. La vista anterior queda como **Tu día**. Estética D59: sólido, borde 1 px, radios 8/6, jerarquía por tamaño/gris, sin sombras ni brillos; claro y oscuro.
2. **`navigate` (`mutates:false`).** Zod estricto (`navigateArgs`): `inicio | calendario | bandeja | agentes | espacio | proyecto | configuracion`, con `space_id`/`project_id` obligatorios según el caso, `item_id` opcional y frase `spoken`. Publica en `assistant/navigation.ts` (bus sin React); `App` cambia la vista, y al pintar busca `[data-item-id]`, hace scroll y revela con GSAP (`fromTo`, 0.42 s, `power2.out`, `clearProps`) con `prefers-reduced-motion`. `ItemCard` y los eventos de FullCalendar llevan `data-item-id`.
3. **Línea de tiempo minimizada.** `AssistantActivity` (junto al orbe, fuera de Inicio): últimas tres acciones con etiquetas llanas; el loop usa `spoken` del resultado («Abrí tu calendario», «Aparté un bloque en tu calendario», «Creé «X»»).
4. **Voz en vivo.** `assistant/voiceLive.ts`: PCM continuo → WAV mono 16-bit por trozos de ~1,5 s → `POST /api/assistant/transcribe`; `useVoiceInput` muestra el parcial (`partial`) mientras se habla y el final reemplaza y envía. Se mantiene el aviso de privacidad. Sin Web Speech API.
5. **Sin jerga (D56-11).** Etiquetas, frases y mensajes en español llano; los nombres de herramientas no salen en pantalla.

## Skills de diseño (D58)

- **impeccable** (principal): `node …/impeccable/scripts/context.mjs --target apps/desktop/src/views/HomeView.tsx`; dirección desde los tokens/`@orbit/ui` existentes (extensión, no rediseño); jerarquía, densidad, estados y contraste; auditoría mecánica final `detect.mjs --json` sobre HomeView/home/App/index.css → **0 hallazgos**.
- **gsap** (obligatoria): revelado del ítem con `gsap.fromTo` (transform+opacity, 420 ms, `power2.out`, `clearProps`) y corte por reduced-motion.
- **genjutsu** (`cast`, obligatoria): principios de movimiento aplicados — microinteracciones 100–150 ms, entrada ease-out, nada de animar layout, reduced-motion obligatorio. El gate de preview de `cast` se sustituye por el brief + D59 (sesión sin usuario); queda anotado.

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (Rust, clippy `-D warnings`, tipos sin drift, lint, landing; `apps/desktop` **118/118** JS).
- Recorrido real con API local (8875, base temporal) y Vite en `127.0.0.1:1420`: Inicio real («Buenos días, Ana», vencimiento de mañana, cifras 1/0/0, dos acciones); `requestNavigation("calendar", <bloque>)` → Calendario, bloque presente con `.orbit-arrived`; modo oscuro; **sin errores de consola**.
- Capturas: `.team/capturas/T34-inicio.png`, `T34-inicio-oscuro.png`, `T34-calendario.png`.
- Pruebas nuevas: `test/home.test.mjs` (saludo, contexto de ayer/mañana, vencidos, store vacío), `src/assistant/navigate.test.mjs` (secciones, spoken, highlight, validación estricta, último destino), `voice.test.mjs` (WAV: RIFF/WAVE/data, tamaño, merge).

## Criterio de aceptación

- [x] Inicio como primera vista con saludo contextual y 2–3 acciones; hablar o escribir.
- [x] `navigate` cambia de vista y resalta el ítem; orbe con la línea de tiempo llana fuera de Inicio.
- [x] Voz en vivo por trozos con parcial y final; aviso de privacidad.
- [x] Pruebas de `navigate` y del saludo; `check.sh` verde.
- [~] La secuencia «pedir por voz → Calendario → bloque» se verificó por piezas reales (bus + API + animación), **no** con el modelo encadenando (sin clave).

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Cadena del video | Navegación probada llamando al bus desde el navegador, no con el modelo | No hay clave de Groq en esta sesión (`connected:false`) | Grabar con clave real: «aparta el jueves 9–11 para el recurso Pérez» y capturar el orbe con la línea de tiempo |
| Micrófono | Sin prueba con audio real | Headless no tiene micrófono; Tauri en puertos ocupados | Probar en ventana Tauri con micrófono |
| `apps/desktop/package.json` | `gsap` exacto **3.15.1** | D58 lo exige; versión fijada (L3.5) | P2 revisó la dependencia: **GreenSock Standard "No Charge" License** (no MIT), créditos en `apps/desktop/CREDITS.md` |

## P2 (ronda 1)

- **gsap**: versión exacta `3.15.1` y créditos con la licencia real (GreenSock Standard "No Charge", no MIT; D60).
- **`navigate`**: `space_id`, `project_id` e `item_id` se validan contra el store; si no existen, vuelve a **Inicio** en vez de abrir una vista vacía, con su prueba.
| Armazón | Inicio usa el `AppShell`/`PageViews` actuales | T32/T33 aún no están en `main` | Ajustar cabecera/miga al armazón nuevo sin tocar la lógica |

## Preguntas abiertas

- ¿Se quiere que el asistente navegue también a **Flujos** como vista propia? Hoy los flujos viven en el tablero del espacio, y `navigate` lleva ahí con `space_id`; cuando T33 cree la vista, basta añadir una `view`.
- ¿La vista antigua «Tu día» se conserva o desaparece cuando T33 rediseñe las vistas? La dejé accesible para no perder los módulos de T26 mientras convive el rediseño.

## Limpieza

- API temporal, Vite, `.env.local`, ejemplo temporal y base/token en `%TEMP%` detenidos y borrados. `git status` limpio. Capturas conservadas. Disco > 15 GB.

## QA (ronda 1) — #39

- **BLOQUEANTE «Inicio no pinta»**: reproducido en navegador contra la API real. No hay bucle: `HomeView` renderiza 4 veces y no muta nada (medido con contador y `MutationObserver`). El bloqueo era la **primera carga de Vite**: la optimización de dependencias retenía el grafo de módulos detrás de `gsap` (import estático en `App`), con `DOMContentLoaded` a ~20 s; QA lo vio como página congelada (`#root` vacío) e inyección con timeout de 5 s.
- **Arreglo:** `gsap` se carga bajo demanda solo cuando hay que revelar un ítem; la primera carga baja a ~0,7–6,8 s (según caché de Vite) y pinta con el API conectado. `scripts/smoke-home.mjs` falla si Inicio no pinta o el renderer no responde; ejecutado contra el API real: **OK**.
- **Voz:** un trozo que falla ya no se descarta en silencio: `voiceLive` avisa (`onChunkError`) y la UI muestra «Se perdió un trozo de lo que dictabas…».
- **429 de Groq:** reintento corto (respeta `Retry-After`; si no, 0,7 s y 1,8 s; hasta 2 reintentos) para chat y transcripción. **Cuota medida** con las cabeceras del proveedor (`openai/gpt-oss-120b`): **1.000 solicitudes** y **8.000 tokens por minuto**; quedaban 989 solicitudes y 7.927 tokens, con reinicio de tokens < 1 s. Los 429 venían de agotar la ventana de 8k tokens/min (el prompt del sistema + herramientas pesa).
