# T36 seguridad (P2) — feat/t36-study-plan @ f72a278, diff a66f418...f72a278
apps/desktop/src/assistant/schemas.ts:116-142 (due_date vía dateOnly) · L4 entrada · MAYOR · dateOnly solo valida el patrón, sin rango ni fecha real: "9999-12-31" hace que planWork recorra ~2,9 M de días (bucle en planning.ts, con filter sobre blocks y Date por iteración) y congele la app; "2026-02-31" se desborda a marzo sin error. Además se crea el pendiente deadline con esa fecha antes de planear · acotar due_date en planBlocksArgs (fecha real y p. ej. entre hoy-1 y hoy+365) y limitar `days` en planWork.
apps/desktop/src/assistant/tools.ts:572-603 · L4 ids · MENOR · space_id y project_id del modelo no se comprueban contra listSpaces/listProjects (se lee listSpaces pero solo para el espacio por defecto); item_id sí se valida. Mismo patrón que schedule_block existente; depende de la FK del backend (no verificado) · validar space_id en spaces y project_id en el espacio antes de crear.
apps/desktop/src/assistant/tools.ts:566-603,633-665 · L4 estado · MENOR · los pendientes (created:true) se crean antes de planear y los bloques uno a uno; si falla a mitad queda estado parcial. El mensaje final no menciona los pendientes creados (solo van en `commitments`) · anotar en message cuáles se crearon y, si falla un createItem, reportar cuántos bloques ya quedaron.
apps/desktop/src/assistant/schemas.ts:131-133 · L4 límites · MENOR · 6 compromisos x 24 h permiten hasta ~72 createItem en una llamada (cada compromiso máx 12 bloques de 2 h; el tope diario no limita el total) · bajar hours a p. ej. 12 o poner tope total de bloques (~20).

Verificado sin hallazgo: mutates:true y schema strictObject (1–6 compromisos, hours 1–24, daily 1–8, start/end acotadas y start<end); title max 200; escribe solo vía context.api.createItem con source "assistant"; seed nuevo (crates/cli/src/seed.rs) son clases/estudio ficticios sin datos de personas; AssistantHost.tsx recarga vistas tras error si hubo pasos ok y no oculta run.error (el error sigue mostrándose). No ejecuté pruebas ni el backend (FK de space_id sin verificar).

RECHAZADO (1 MAYOR: due_date sin rango → bloqueo por bucle; corregir y re-revisar)

# Ronda 2 — 1b065d5, diff 3c2d257...1b065d5 (solo T36)
Corregido y verificado en código:
- schemas.ts calendarDate (rechaza 2026-02-31) + tools.ts plan_blocks: rango ayer..+365 días comprobado antes de cualquier IO ("No creé nada").
- planning.ts MAX_HORIZON_DAYS=366 acota el bucle de días.
- planning.ts: cap = min(dailyMaxMinutes, 240) impuesto en código; schema daily_max_hours máx 4.
- tools.ts: space_id (contra listSpaces) y project_id (contra listProjects) e item_id validados antes de escribir; navigate también valida ids.
- Plan calculado (planWork) antes de cualquier createItem; errores a mitad informan qué se creó.
- MAX_BLOCKS=24 por llamada, el resto sale en unscheduled.
- Duplicados (título normalizado + fecha) se planean una vez; `ignored_duplicates` se informa.
- Pruebas: planning.test.mjs cubre tope 4 h, 24 bloques, fechas imposibles, fecha lejana sin tocar el store, ids desconocidos sin crear nada, duplicados, fecha absurda, fallo parcial. Ejecutadas sobre un export de 1b065d5: 20/20 pasan.
MENOR (no bloquea): fecha de ayer permitida crea el pendiente sin bloques posibles (lo dice el mensaje "ya pasó"); `created` en el resultado se calcula por título, no por id.
No verificado: FK del backend ni ejecución en la app Tauri.

APROBADO ronda 2
