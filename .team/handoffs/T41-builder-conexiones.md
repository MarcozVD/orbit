# T41 — builder-conexiones — HECHO

**Tiempo usado:** ~145 de 150 min · **Rama / commit:** `feat/t41-dictate-talk` @ `cb4ace6` · **PR #44** (apilado sobre `fix/t37-token-budget-r2`, PR #43: fusionar #43 primero).

**Base:** `origin/main` `a7c5a3a` + los tres commits de T37 (el presupuesto y la cola comparten `budget.ts`). Al fusionar #43, el PR #44 se reduce a T41.

## Qué se hizo

1. **Dictar y Hablar son dos botones** (Inicio y chat flotante, `HomeView.tsx`, `AnimatedAIChat`):
   - **Dictar** (micrófono): el texto aparece en vivo en la caja mientras se habla y **no se envía**; la persona pulsa Enviar. El estado de grabación es cuadrado rojo + «Escuchando…».
   - **Hablar** (destellos): modo conversación. Aparece el **Thinking Orb** en el panel (`AssistantTalkPanel`), con transición de opacidad/escala entre estados `breathing`/`listening`/`working`/`solving`/`searching` según `orbStateFor`. Al parar de hablar, transcribe y **envía**; nunca toca la caja de texto (se limpia al entrar). Se sale con el mismo botón o **Esc** (el launcher y el chat atrapan Esc antes de cerrar la capa).
   - Los dos modos se excluyen: los botones se deshabilitan entre sí; `voice.mode` decide qué hace cada transcript (`voiceDelivery`).
   - Voz por `MediaRecorder` → `/api/assistant/transcribe` (Whisper), audio solo en memoria.
2. **El asistente no se queda parado** (`rateLimit.ts`, `useAssistantRun.ts`):
   - Una sola llamada al modelo a la vez y ritmo por ventana de minuto: `GROQ_FREE_LIMITS` = 1000 req y 8000 tokens/min (los medidos de Groq), tokens frescos descontando el prefijo cacheado.
   - `isRetryable` reintenta 429/5xx con espera 800/1800/4000/8000/12000 ms; la reanudación **continúa la misma cadena** y el bucle no vuelve a ejecutar herramientas (nunca repite una escritura).
   - Mientras espera: `waiting` en llano («El servicio va lento; espero un momento y sigo…») junto al micrófono, en la tarjeta y en el panel de conversación, con punto animado; el orbe pasa a `searching`.
   - Segundo modelo: `ORBIT_LLM_FALLBACK_MODEL` en el puente; si responde, el bucle avisa «Siguiendo con otro modelo» una vez. Sin configurar, se propone abajo cuál.
3. **«Enséñame X» sin modelo** (`localNavigation.ts`): regla determinista (calendario, agenda, bandeja, agentes, flujos, proyectos/tablero, espacio, proyecto con nombre, configuración, cuenta, inicio). Si el pedido es solo navegar, se resuelve y se responde en palabras; si además pide otra cosa, navega ya y el modelo explica el resto.
4. **Transición de vista**: usa `requestNavigation` (el bus de T34/T40 con resalte `orbit-arrived`); no añadí transición propia.

## Evidencia

- `pnpm --filter desktop typecheck` → 0 errores.
- `pnpm --filter desktop test` → **183/183** (182 de T37 + `rateLimit.test.mjs` 6, `localNavigation.test.mjs` 6, `provider.test.mjs` +2, `voice.test.mjs` +1, `loop.test.mjs` +1; neto 16 nuevas).
- `& 'C:\Program Files\Git\bin\bash.exe' scripts/check.sh` → **check passed** (Rust 111, shared 3, deska 10, desktop 183; clippy, tipos, typecheck, lint verdes).
- Demo en Chromium (vite 1420 + API real en 8775, DB temporal, clave real de `.env`, micrófono falso de Chromium):
  - 429 simulado en el webview (2 respuestas) → **3 llamadas**: 2 rechazadas + la real; espera visible y respuesta final (`T41-espera-429.png`, `T41-reanudado.png`). Ninguna acción duplicada.
  - «enséñame mi calendario» con el modelo bloqueado (429 en todas las respuestas) → **0 llamadas** al proveedor, vista Calendario abierta (`T41-navegacion-local.png`).
  - Dictar deja el texto en la caja y no envía (`T41-dictado-en-caja.png`; el micrófono falso es un tono y Whisper transcribe «y»).
  - Hablar abre el panel con el orbe y Esc sale (`T41-hablar.png`, `T41-hablar-escuchando.png`).

## Criterio de aceptación

- [x] Dos botones distintos, sin pisarse — capturas `T41-dictar.png`, `T41-hablar.png`, test `voice.test.mjs`.
- [x] Orbe animado por estado y transición suave — `AssistantTalkPanel`, `orbStateFor`, capturas.
- [x] Cola, espera visible, reintento y reanudación sin repetir escrituras — `rateLimit.test.mjs` («a 429 in the middle of the chain resumes it and never repeats the write», «pacing waits…»), `T41-espera-429.png`.
- [x] «Enséñame X» local con el modelo bloqueado — `localNavigation.test.mjs` + captura con 0 llamadas.
- [x] Fallback de modelo y aviso — `provider.test.mjs`, `loop.test.mjs`; propuesta: `openai/gpt-oss-20b` (misma clave y base URL; 131k contexto y tool calling en Groq, verificado 2026-12).
- [ ] Capturas/GIF en **ventana Tauri** — NO EJECUTADO en Tauri: las capturas son de Chromium sobre el mismo front (vite) para no pelearme con la instancia de QA/C19; el código de UI es el mismo que monta el webview. El estado «bloqueo simulado» está etiquetado en el handoff y en el PR.

## Ruta de demo

- Pasos 3 y 5 dependen de T37/T41 (429): con la cola, el pedido del paso 3 reintenta y termina; verificado en navegador con 2×429 simulados.
- Paso 5: «enséñame mi calendario» ya no espera al modelo.
- Estado: verde en navegador; pendiente la pasada de QA en la ventana Tauri.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Capturas `T41-*` | Chromium (vite) con micrófono falso, no la ventana Tauri | Evitar el conflicto C19 con la app de QA abierta y compilar Tauri (~7 min) | Relanzar la app de escritorio sobre la rama y repetir los 4 estados; el componente es idéntico |
| 429 de `T41-espera-429` | Simulado con `page.route` (2 respuestas 429 y luego la real) | No se puede forzar el límite real de Groq a demanda | El camino de código es el real: `createRateLimitedProvider` recibe 429 de la API y reintenta; solo se sustituye la respuesta del proveedor |
| Micrófono | Dispositivo falso de Chromium (tono 440 Hz) | No hay micrófono en el entorno headless | Probar con voz real en la app de escritorio |
| `crates/llm/src/provider.rs` | Fallback de modelo y `orbit_fallback` (≈117 líneas) | Es la parte del puente que el brief pide («si hay un segundo modelo, falla a él y avisa»), pero `crates/llm` figura a nombre de builder-nucleo | ESCALA en canal: el líder decide si lo asume esta tarea o lo mueve a builder-nucleo |

## Preguntas abiertas

- ¿Se acepta `crates/llm` en el área de builder-conexiones para el fallback (o lo revisa builder-nucleo)?
- P2 (seguridad) pendiente sobre el manejo de clave y audio; el `429` simulado no toca secretos.

## Limpieza

- Demo (API 8775 + vite 1420) detenida; `.env` y `apps/desktop/.env.local` copiados para la prueba y **borrados**; SQLite temporal borrado.
- `git status` limpio salvo `.team/` (fuera del worktree). No toqué ramas ajenas ni el `stash@{0}`.
