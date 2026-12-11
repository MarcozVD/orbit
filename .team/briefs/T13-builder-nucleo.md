# T13 — Motor de avisos proactivos y plan del día (núcleo) → builder-nucleo (intento 1)

**Timebox:** 150 min
**Rama:** feat/t13-notices · **Worktree:** el tuyo, `C:/Users/mvale/Documents/orbit-wt/t2-core` (P1: un worktree por agente; T2 ya está en main). `git fetch && git switch -c feat/t13-notices origin/main`. Si QA pide cambios en PR #10, los haces en `orbit-wt/t8-bridge`.
**Objetivo:** Orbit toma la iniciativa: propone bloques de trabajo antes de cada vencimiento, avisa (vencimiento cercano, resumen diario) y una respuesta «SÍ» crea el bloque. Es el corazón del paso 4 y llena el «Plan del día» de Hoy, hoy vacío.
**Paso de demo que habilita:** 4 (aviso → «sí» → bloque) · 3 (bloque antes del vencimiento en Hoy)

## ENTRADAS
- `.team/CONTRATOS.md` §11 (avisos: tipos, horas de silencio, máximo diario, formato SÍ/NO/OTRA), §2 (`notice.sent`, `block.scheduled`), §1, §3, §10 (mapeo a calendario, solo para dejarlo listo) · `LINEAMIENTOS.md` L2.2, L4.4, L3.4 · D27 (tipos solo en orbit-core)

## Hacer
1. Tipos en `orbit-core` (+ TS generado): `Notice`, `NoticeKind` (los de §11), `NoticeAnswer`, `ProposedBlock { id, item_id, start, end, reason }`. Lo que falte en CONTRATOS: `CONTRATO` al integrador.
2. `crates/notify` (nuevo): planificador de franjas libres antes del vencimiento (horario laboral 08:00–18:00 de America/Bogota, 60 min por defecto, sin fines de semana ni festivos de `rules/`, sin chocar con ítems `event`/`time_block`); motor de avisos con reloj inyectable: `deadline_soon` (1 y 0 días antes), `daily_digest` a la hora elegida, horas de silencio 22:00–07:00, máximo 6 al día, idempotente (no repite un aviso ya enviado). Migración SQLite aditiva para avisos.
3. Canal de envío como trait: hoy solo el canal **en la app** (emite `notice.sent` por el bus, que la UI convertirá en aviso Sileo, T18). Telegram vía Hermes llega en T9 (builder-conexiones) implementando el mismo trait: déjalo documentado.
4. API con token (L4.4): `GET /api/notices`, `GET` del plan del día (bloques propuestos para Hoy; usa la ruta que Hoy ya consulta si existe, si no créala y mándala como `CONTRATO`), `POST /api/notices/:id/respond` (`yes` crea `Item { kind: time_block, source: assistant }` + `block.scheduled` con `source_item_id`; `other` devuelve 3 franjas; `no` lo marca atendido), y un disparo manual del motor con fecha/hora dada para la demo y QA (sin esperar al reloj real).
5. El planificador corre dentro del proceso de la API (CLI y Tauri comparten arranque, como en T8).

## NO hacer
- Nada de Telegram, Google ni UI. No tocar `apps/`. Si builder-conexiones monta `llm::router` en `crates/api` en paralelo (T5), coordina en `canal.md` para no pisaros.

## Criterio de aceptación
- [ ] Con el seed: el plan del día devuelve al menos un bloque antes del vencimiento más cercano, sin chocar con eventos.
- [ ] Disparo manual a las 07:30 del día anterior a un vencimiento → `deadline_soon` emitido una sola vez con el texto de §11; a las 23:00 → no sale (silencio).
- [ ] `respond yes` → bloque creado, `block.scheduled` por WS con actor y `source_item_id`; `other` → 3 franjas libres.
- [ ] Pruebas de silencio, máximo diario, idempotencia y franjas; `bash scripts/check.sh` verde.

## Entrega
PR contra main + `.team/handoffs/T13-builder-nucleo.md` (PROTOCOLO §2).
