# T18 — builder-app — HECHO

**Tiempo usado:** ~110 de 150 min · **Rama / commit:** feat/t18-notify (`git log -1`)

## Qué se hizo
- **Ventana nunca en blanco:** `visible:false` + `backgroundColor`; `main.tsx` la muestra tras 2 `requestAnimationFrame` del primer render; respaldo en Rust (`lib.rs`) que la muestra a los 5 s. `ErrorBoundary` raíz con pantalla de error y botón «Volver a cargar». Barra propia con `data-tauri-drag-region` y minimizar/maximizar/cerrar; permisos `allow-show/minimize/toggle-maximize/close/start-dragging`.
- **Arranque real:** `pnpm --filter desktop tauri dev` ejecutado en Windows. En frío (compila todo) la API escuchó a los 73 s; en caliente la ventana aparece a ~16 s del comando. Sin marco blanco.
- **Hallazgo y arreglo en `lib.rs`:** Tauri rechaza nombres de evento con punto (`event delivery failed: only alphanumeric, '-', '/', ':', '_' permitted ... "profile.applied"`), así que el shell de T2 nunca entregaba ningún evento a la UI. Ahora emite todo bajo `orbit:event` con el evento como carga. Nota para builder-nucleo/integrador: tocar solo ese `emit`.
- **Arreglo de arranque en BD vacía:** con una base nueva el perfil existe pero sus espacios no, y la app mostraba «este perfil aún no tiene espacios». `OrbitProvider` aplica el primer perfil si no tiene espacios.
- **Sileo** (`sileo` 0.1.6 + `motion`): `<NoticeHost>` en la raíz; envoltorio `notify.*` (`src/notify/`); tema = modo de Orbit; posición por ancho con `matchMedia` en vivo (≥1280 top-right bajo la barra; 1024–1279 bottom-right sobre el asistente; 640–1023 top-center; <640 bottom-center); máximo 3 en pantalla; región `aria-live="polite"`; `prefers-reduced-motion` sin animación.
- **Qué avisa:** solo actores que no son la persona y solo si no está ya en esa vista. `item.created`/`block.scheduled` → éxito + «Ver»; `deadline.failed` → error; `question.received`/`question.created` → acción persistente + «Responder»; `run.started/finished` → info; `notice.sent` → mapeo listo con la forma de T13 (`Notice {id, kind, sent_at, message, payload, proposed_block, answer}`; D33).
- Eventos: dentro de Tauri por `orbit:event`; en navegador por sondeo de `GET /api/events?since=` porque un WebSocket de navegador no puede enviar `X-Orbit-Token`.
## Evidencia
- `bash scripts/check.sh` → verde. `pnpm --filter desktop test` → 16 pruebas (posición, mapeo, cliente…).
- Ventana real vía WebView2 (CDP): evento de la persona → 0 avisos; evento de agente → aviso; `aria-live` = «Pregunta de Hermes. ¿Uso el tono formal en el memorial?»; posición `top-right` a 1440 y `bottom-right` a 1100; 0 errores de consola.
- Maximizar, restaurar, minimizar y arrastrar probados con clics reales en la ventana (la ventana se movió 200×100 px); cerrar probado por IPC (el proceso sale). Un clic sintético sobre «cerrar» no cerró, probablemente por foco; no lo reproduje con ratón real.
- Error de JS forzado (perfil con `vocabulary: null`) → pantalla «Algo salió mal», no blanco.
- Capturas: `.team/capturas/T18-{ventana-escritorio,avisos-1440-claro,avisos-1440-oscuro,avisos-1100-claro,error-js-forzado}.png`.
## Criterio de aceptación
- [x] tauri dev: ventana pintada, se arrastra, minimiza, maximiza; cerrar por IPC. Tiempo medido.
- [x] Error forzado → pantalla de error
- [x] Aviso según actor y vista, posición por ancho
- [x] Claro/oscuro, aria-live, check.sh verde
- [ ] Aviso con evento real del bus en la ventana — NO EJECUTADO: `POST /api/agent-events` aún no existe (404) y la persona es el único actor que escribe; el evento se emitió desde la propia ventana por el canal `orbit:event`.
## Ruta de demo
- Paso 1 (la app abre) verificado; avisos de 3, 4 y 6 quedan listos para cuando existan emisores.
## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `api/types.ts` `OrbitEvent` | tipo escrito a mano | `Event` y `Notice` no están en los tipos generados | integrador los publica (D33) y se sustituyen |
| `notify/mapping.ts` | `notice.sent` leído de forma defensiva | idem | idem |
| `components/ErrorBoundary.tsx` | solo `console.error`, sin reporte | sin servicio de errores | fuera de alcance |
| navegador | sondeo cada 3 s en vez de WebSocket | el navegador no envía cabecera de token | aceptar token en query/subprotocolo (CONTRATO) |
## Preguntas abiertas
- Sileo muestra un aviso por posición a la vez: un aviso posterior reemplaza al anterior, incluida una pregunta persistente. Si importa, hay que apilarlos con otro componente.
- Aspecto de los avisos (píldora oscura en tema claro) es el de Sileo; no se tocó (D32, T19).
## Limpieza
- `tauri dev`, vite y WebView2 (puerto 9222) detenidos; temporales solo en el scratchpad.
