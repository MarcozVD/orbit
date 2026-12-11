# T31b — Paso de UI pendiente de #35 (horas de silencio) → qa-demo (intento 1)

**Commit:** `feat/t31-quiet-hours` @ `148ead8` · **Timebox:** 20 min · checkout por commit en `orbit-wt/qa`.
QA Haiku ya verificó código, check.sh, API, CORS y fallback (`.team/handoffs/T31-qa-demo.md`); P2 APROBADO ronda 2. Falta solo esto, **en la ventana de escritorio**:
1. Configuración > Avisos: cambiar 22:00–07:00 → 23:00–06:00, guardar, cerrar y abrir la app: persiste.
2. Desactivar y volver a activar: persiste.
3. Claro y oscuro: legible, sin desbordes. Capturas `.team/capturas/T31-qa-ui-*.png`.
## Entrega
Añade "Ronda 3 — UI en escritorio" con APROBADO / RECHAZADO a `.team/handoffs/T31-qa-demo.md` y una línea en `.team/canal.md`. Orden: tras #32, antes de T29.
