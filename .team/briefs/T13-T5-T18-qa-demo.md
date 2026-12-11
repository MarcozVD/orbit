# QA de PR #12 (T13), #14 (T5) y #13 (T18) → qa-demo

**Orden:** #12 ya · #14 cuando `.team/handoffs/T5-seguridad.md` diga `APROBADO` (revisión rápida en curso) · #13 al final.
**Copia:** tu worktree único `C:/Users/mvale/Documents/orbit-wt/qa` (D30): `git checkout --detach <sha> && git clean -fdx -e target -e node_modules`, luego `pnpm install --frozen-lockfile`. Si un flujo escribe en `.team/`, usa una copia temporal, nunca la real.

## #12 — T13 avisos y plan del día
Brief `.team/briefs/T13-builder-nucleo.md` · handoff `.team/handoffs/T13-builder-nucleo.md`
- `bash scripts/check.sh` verde.
- Con el seed: `GET /api/day-plan?date=` devuelve un bloque antes del vencimiento más cercano, sin chocar con eventos.
- `POST /api/notices/tick` a las 07:30 del día anterior a un vencimiento → `deadline_soon` una sola vez, texto de §11; a las 23:00 → nada (silencio); más de 6 en un día → al resumen.
- `respond yes` → bloque creado y `block.scheduled` por WS con actor y `source_item_id`; `other` → 3 franjas libres; `no` → atendido.
- `tick` solo en modo demo/debug y con token (L4.4); rutas nuevas sin token → 401.

## #14 — T5 asistente
Brief `.team/briefs/T5-builder-conexiones.md` · handoffs `T5-builder-conexiones.md` y `T5-seguridad.md`
- `check.sh` verde. Con la clave real (no abras ni imprimas `.env`, L4.12): `POST /api/assistant/test` → conectado, por la API montada en `crates/api` con su token; token vacío o ausente → 401.
- Cadena del paso 3 contra la API real: `find_project → create_item → compute_deadline → schedule_block` deja ítem, cálculo y bloque reales en la store.
- Argumento inválido del modelo → rechazado sin ejecutar. Audio de prueba en español → texto.
- Sin clave: la app sigue funcionando y dice "sin conectar".

## #13 — T18 ventana + Sileo
Brief `.team/briefs/T18-builder-app.md` · handoff `.team/handoffs/T18-builder-app.md`
- `pnpm --filter desktop tauri dev` en Windows: la ventana aparece pintada (sin marco blanco); se arrastra, minimiza, maximiza y cierra. Mide el tiempo hasta Hoy.
- Error de JS forzado → pantalla de error. Evento de otro actor estando en otra vista → aviso Sileo arriba a la derecha a 1440 px y abajo a la derecha a 1100 px; en la misma vista → no. Claro y oscuro; `aria-live` presente.

## Entrega
Un handoff por PR: `.team/handoffs/T13-qa-demo.md`, `T5-qa-demo.md`, `T18-qa-demo.md`, con `APROBADO`/`RECHAZADO` y evidencia.
