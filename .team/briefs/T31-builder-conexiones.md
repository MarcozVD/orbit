# T31 — Horas de silencio configurables en Configuración → builder-conexiones (intento 1)

**Rama:** `feat/t31-quiet-hours` desde `origin/main` · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 90 min · **Paso de demo:** 4, 6
**Hoy:** las horas de silencio están fijas 22:00–07:00 en dos sitios: `apps/desktop/src/notify/quiet.ts` (QUIET_START_HOUR/END) y `crates/notify/src/lib.rs:126` (`(7..22)`). Configuración no las muestra.

## Hacer
1. Un solo ajuste persistido (inicio, fin, activado; por defecto 22:00–07:00, activado) en el store/API del núcleo, con ruta para leer y guardar. Cambio aditivo en `CONTRATOS.md` (avísalo al integrador).
2. El motor Rust (`crates/notify`) y `quiet.ts` leen ese ajuste; nada queda fijo. Soportar rangos que cruzan medianoche y rangos del mismo día.
3. En Configuración (sección `section.settings`, `apps/desktop/src/views/PageViews.tsx`): bloque "Avisos" con interruptor y dos selectores de hora; textos en `i18n.ts`. **builder-app está editando `PageViews.tsx` en T27:** pon el bloque en un componente nuevo (`apps/desktop/src/notify/QuietHoursSettings.tsx`) y deja en `PageViews.tsx` solo la línea que lo monta.
4. Pruebas: Rust (rango normal, cruzado y desactivado) y JS (`isQuietHour` con ajuste).

## Entrega
PR + `.team/handoffs/T31-builder-conexiones.md` con capturas `.team/capturas/T31-*.png`, `bash scripts/check.sh` verde. Luego QA (Haiku) y P2.
