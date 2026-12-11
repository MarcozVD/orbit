# T31 — QA de PR #35 (horas de silencio) — qa-demo (Claude Haiku)

**Veredicto: RECHAZADO por falta de evidencia de UI (no por fallo de código).** Sobre `148ead8` el código pasa; falta el recorrido de UI en navegador que pide el brief (paso 5) y no fue posible completarlo.

## Commit probado
- `feat/t31-quiet-hours` @ `148ead8` (ronda 2 tras `668887d`; el check de `668887d` se interrumpió al llegar el commit nuevo y no cuenta).

## Resultados
1. `bash scripts/check.sh` sobre `148ead8` con `CARGO_TARGET_DIR` propio: **EXIT=0, "✓ check passed"** (build, tests, clippy `-D warnings`, gen-types sin drift, typecheck, lint, landing, `pnpm test`).
2. Pruebas nuevas verificadas en el log: `quiet_hours_come_from_the_stored_setting`, `turning_quiet_hours_off_delivers_at_night`, `in_quiet_hours` (cruzado, mismo día, desactivado), `a_corrupt_document_falls_back_to_the_default`, `an_out_of_range_document_falls_back_to_the_default`, `a_browser_preflight_accepts_put_from_the_ui_origin`. Sin pruebas borradas ni debilitadas (solo se renombró el test de 22–07 a «por defecto»).
3. Migración `0014_settings.sql`: tabla `settings` aditiva (CREATE, sin tocar datos). No probé arranque sobre base con datos de versión anterior.
4. API real (binario `orbit-desktop`, `ORBIT_API_PORT=8877`, base temporal), con `Origin: http://localhost:1420` (origen permitido, sin `--disable-web-security`):
   - Preflight OPTIONS `PUT` → `204`, `allow-methods` incluye PUT.
   - PUT `23→6` → 200; GET devuelve `23/6`. Restaurado a `22/7`.
   - PUT horas iguales `9/9` → 422. PUT hora `25` → 422. PUT sin token → 401. Origen `evil.example` → 403.
   - Documento corrupto escrito en SQLite → GET devuelve el valor por defecto `22/7` (fallback, no 500).
5. Rango cruzado, mismo día y desactivado: cubiertos por las pruebas de Rust y `quiet.test.mjs`. `grep` de `22`, `7`, `(7..22)`: sin horas fijas en el motor; solo quedan los defaults documentados (`DEFAULT_QUIET_HOURS`, `QuietHours::default`).
6. **NO EJECUTADO (bloqueante para la demo):** recorrido en navegador de Configuración > Avisos (guardar, recargar, claro/oscuro). La página `http://localhost:1420` no llegó a `document_idle` en la herramienta de Chrome (timeout de 45 s en dos intentos), así que no hay capturas. No se generó `.team/capturas/T31-qa-*.png`.

## Entorno
- Windows 11, Rust stable (msvc), Node + pnpm; build fresco en worktree temporal.
- Navegador: Chrome vía extensión (no pudo completar la carga).
- Puertos usados: 1420 (Vite, 127.0.0.1 — el `localhost` de otra instancia de Orbit en `[::1]:1420` sigue ocupando IPv6), 8877 (API).

## Limpieza (incompleta)
- `git worktree prune` hecho; el registro del worktree ya no aparece.
- **Pendiente:** la carpeta `C:/Users/mvale/Documents/orbit-wt/qa-t31` y `qa-t31-data/` siguen en disco. Siguen en uso por `vite` (PID 7368, 127.0.0.1:1420) y por `orbit-desktop` (PID 37836, 8877), ambos lanzados por esta sesión. Un intento de matarlos y borrar la carpeta fue bloqueado por el clasificador de permisos; no se reintentó. Hay que cerrar esos dos procesos y borrar la carpeta a mano o aprobar el comando.

---

# Ronda 3 — UI en escritorio — APROBADO (qa-demo, 06:20)

**Commit:** `feat/t31-quiet-hours` @ `148ead8`, checkout por commit en `orbit-wt/qa` (fuera del repo), **ventana Tauri real** (identificador propio `app.orbit.qa.t31b`), Vite 4601, API 8801, CDP 9223, base temporal `target/qa-t31b.sqlite` sembrada con `orbit seed`. Cierra el NO EJECUTADO de la ronda 2.

## Criterio del brief

| # | Paso | Resultado |
|---|---|---|
| 1 | Avisos 22:00–07:00 → **23:00–06:00**, guardar, cerrar y abrir: persiste | 🟢 `cycle` 10/10 + `verify-window` 4/4 |
| 2 | Desactivar y volver a activar: persiste | 🟢 `off`/`verify-off` (4/4 cada uno) y `on`/`verify-on` (4/4 y 5/5) |
| 3 | Claro y oscuro: legible, sin desbordes, capturas | 🟢 AA 5,89 claro / 6,68 oscuro, `scrollWidth == innerWidth`, `T31-qa-ui-claro.png`, `-oscuro.png`, `-desactivadas.png` |

## Evidencia (harness `%TEMP%/opencode/qa-t26/t31b.mjs` sobre CDP)

- Arranque desde el valor por defecto: `22:00 – 07:00 · cruza la medianoche`, botón `Activadas` (`aria-pressed=true`). Al elegir Desde 23 / Hasta 6, el `role=status` pasa a **`23:00 – 06:00 · cruza la medianoche`** y los selectores quedan en `23` y `6`.
- **Cerrar y abrir la app** (`Stop-Process` del binario, relanzar `tauri dev` sobre la misma base): el bloque sigue en `23:00 – 06:00`, `Activadas`, `23`/`6`. **Persiste.**
- **Desactivar:** el botón pasa a `Desactivadas` (`aria-pressed=false`), el estado a **`Sin horas de silencio`** y los dos selectores quedan `disabled`. Tras cerrar y abrir, **sigue desactivado**. Al volver a activar, **restaura 23:00–06:00**; tras otro cierre y apertura, sigue activado con `23`/`6`. Restaurado a 22:00–07:00 al terminar.
- Claro: peor ratio **5,89** (6 textos medidos, 0 fallos AA); oscuro: **6,68**. La sección ocupa 588 px en una ventana de 1280, sin desborde ni scroll lateral en ninguno de los dos temas. `0` errores de consola, `0` respuestas 4xx/5xx de la API, `0` peticiones externas.
- Capturas revisadas a ojo: claro y oscuro muestran «AVISOS», «Desde 23:00 / Hasta 06:00», el estado con «cruza la medianoche» y el hint; en la de desactivadas, `Desactivadas` + «Sin horas de silencio».

## Revisión de diff (por lectura, sobre `148ead8`)

`QuietHoursSettings.tsx` no concatena nada ni ejecuta comandos; `quietSettings.ts` usa el cliente tipado (`/api/settings/quiet-hours`, GET/PUT) y cae al default documentado si la API no responde; `quiet.ts` sanea por horas locales y cubre ventana cruzada, mismo día y desactivado. Sin secretos, sin red nueva, sin src-tauri tocado en esta ronda. El `4xx` de horas iguales (422) y la validación de rango ya los probó la ronda 2 en la API.

## Notas para huecos (no bloqueante)

- Con los avisos **desactivados**, los selectores se ven igual que activados (Playwright confirma `disabled`, pero visualmente no cambia el estilo): un jurado podría intentar cambiarlos y no ver reacción. Sugerencia: opacidad o `disabled` visible.
- El hint sigue diciendo «Entre estas horas… El horario se guarda en este equipo» incluso con los avisos desactivados (ya reportado en la ronda 2 por la redacción «en este equipo»; el valor vive en la tabla `settings` del núcleo).
- Si el usuario elige Desde == Hasta, sale el toast «no pueden ser iguales» y no se guarda: correcto, pero el selector vuelve al valor anterior sin más pista.

## Limpieza

- App de escritorio (identificador propio), Vite 4601 y CDP 9223 detenidos; base y `bridge31b/` propios. Árbol del builder intacto.

## Para huecos
- Sin captura de UI de Configuración > Avisos (ver punto 6). **Resuelto en la ronda 3.**
- `QuietHoursSettings.tsx`: el hint dice «El horario se guarda en este equipo», pero el valor está en la tabla `settings` del núcleo; revisar la redacción.
- Race menor: dos cambios seguidos en los selectores se guardan en paralelo (los selectores están deshabilitados mientras `saving`, lo mitiga).
