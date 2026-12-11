# T31 — builder-conexiones — HECHO

**Tiempo usado:** ~85 de 90 min · **Rama / commit:** `feat/t31-quiet-hours` @ `668887d` (rebasado sobre `origin/main` `e47bb31`, que ya incluye #33 y #34; PR #35).

## Qué se hizo

1. **Ajuste único persistido.** `QuietHours { enabled, start_hour, end_hour }` en `orbit-core` (`crates/core/src/settings.rs`), exportado a `packages/shared/types/QuietHours.ts` y al barril de `@orbit/shared`. Se guarda como documento JSON en la tabla `settings` (`crates/store/migrations/0014_settings.sql`), con lecturas y escrituras en `crates/store/src/settings.rs`. Por defecto `{true, 22, 7}`. Validación: horas `0..=23` y `start != end`; el resto → `422`.
2. **Rutas aditivas** en `CONTRATOS.md` §3: `GET /api/settings/quiet-hours` y `PUT /api/settings/quiet-hours`; tipo en §1 e Historial actualizado. Implementadas en `crates/api/src/routes/settings.rs` tras el guard de token/origen.
3. **El motor Rust ya no tiene constantes.** `crates/notify` lee `store.quiet_hours()` en cada tick y usa `in_quiet_hours` (inicio incluido, fin excluido) con soporte de rangos que cruzan medianoche y del mismo día; desactivado nunca silencia. Sigue gobernando digest, vencimientos y recordatorios.
4. **La UI lee el mismo ajuste.** `notify/quiet.ts` usa `QuietHours` con el default documentado; `notify/quietSettings.ts` mantiene la copia observable (lectura al arrancar y guardado); `NoticeBridge` usa el ajuste para decidir toasts nativos y para soltar las preguntas diferidas.
5. **Configuración → Avisos.** Componente propio `notify/QuietHoursSettings.tsx` (interruptor Activadas/Desactivadas + selectores Desde/Hasta, resumen «22:00 – 07:00 · cruza la medianoche», guardado al cambiar con reversión y toast de error); en `PageViews.tsx` solo la línea que lo monta. Textos nuevos en `i18n.ts`.

## Pruebas

- **Rust:** `in_quiet_hours` normal (22–7), cruzado y desactivado; store: default, guardar/leer y rechazo de horas iguales/imposibles; motor: 02:30 silenciado con el default y entregado al guardar 13–15, y entrega nocturna con el ajuste desactivado; API: default, PUT + GET, `422` con horas iguales y `401` sin token.
- **JS:** `isQuietHour` con el default, un rango del mismo día, un rango temprano y desactivado; el resto de `quiet.test.mjs` sigue verde.

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (build Rust, tests, clippy `-D warnings`, `gen-types` sin drift, typecheck, lint, landing; `apps/desktop` 91/91 JS y `packages/shared` 3/3).
- Recorrido real: API local (`crates/api`, base temporal, puerto 8875) + UI en navegador (Vite en `127.0.0.1:1420`, el origen que la API permite; sin `--disable-web-security`). Configuración mostró **22 / 07**; al cambiar a **23 / 06** el `PUT` pasó el preflight CORS real y el `GET` devolvió `{enabled:true,start_hour:23,end_hour:6}`, tras **recargar** seguía 23/06; se restauró 22/07. Sin errores de consola ni peticiones fallidas.
- Capturas: `.team/capturas/T31-settings.png`, `T31-quiet-hours.png`, `T31-quiet-hours-cruzado.png`.
- **NO EJECUTADO:** ventana Tauri nativa. Los puertos 1420 (IPv6) y 8765 están ocupados por otra instancia de Orbit; el navegador se fijó a `127.0.0.1:1420` (donde corre este worktree) con resolución IPv4 forzada. El plugin de notificación nativa no se ejerció (T22 ya lo cubre); el ajuste sí llega al camino de decisión del toast.

## Criterio de aceptación

- [x] Un ajuste persistido (inicio, fin, activado; 22–07 por defecto) con rutas de lectura y guardado; cambio aditivo en `CONTRATOS.md`.
- [x] Motor Rust y `quiet.ts` leen el ajuste; sin constantes fijas; rangos cruzados y del mismo día.
- [x] Bloque «Avisos» en Configuración (interruptor + dos selectores), componente nuevo y solo una línea en `PageViews.tsx`; textos en `i18n.ts`.
- [x] Pruebas Rust (normal, cruzado, desactivado) y JS.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/views/PageViews.tsx` | El bloque vive en `QuietHoursSettings.tsx` y se monta con una línea | T27 estaba editando ese archivo (brief) | Nada: el componente es definitivo |
| Verificación | Navegador (Vite en 127.0.0.1:1420 + API 8875), no ventana Tauri | Puertos 1420 (IPv6)/8765 ocupados por otro Orbit | Abrir la app Tauri en una sesión libre y comprobar el bloque y el toast real |

## P2 (ronda 1)

- **MAYOR — preflight CORS:** `security.rs` no aceptaba `PUT` ni en `OPTIONS` ni en `Allow-Methods`; guardar desde la app real fallaba con 403. Ahora ambos listan `PUT` y hay prueba de preflight con `Origin: http://localhost:1420` que comprueba `204`, el origen y la lista de métodos.
- **MENOR — ajuste corrupto:** `quiet_hours()` valida el documento; si es JSON inválido o queda fuera de rango, registra un aviso y devuelve el default (22–07) en vez de fallar en cada tick. Pruebas unitarias con documentos corrupto y fuera de rango.
- Verificado **sin** `--disable-web-security`: el `PUT` real desde el navegador (origen permitido) guarda y sobrevive a la recarga.

## Preguntas abiertas

- ¿Se quiere un evento de bus (`settings.updated`) para este ajuste? Hoy se guarda como preferencia local, igual que el tema o el nombre; no emití evento para no tocar el catálogo de §2 sin pedirlo.

## Limpieza

- API temporal (8875), Vite (1421), `.env.local`, ejemplo temporal y base/token en `%TEMP%` borrados. `git status` limpio. Capturas conservadas.
