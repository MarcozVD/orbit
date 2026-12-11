# T13 — qa-demo — APROBADO

**Tiempo usado:** ~45 min de 40 · **Rama / commit:** `feat/t13-notices` @ `1526692` (PR #12).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree único `orbit-wt/qa` (detached, D30), build fresco, target propio (C10).

## Qué se hizo

`check.sh` sobre el commit exacto, y un arnés de humo propio que arranca la **app real** (`orbit demo --ui`, DB temporal, API en 49711) y ejerce el motor de avisos y el plan del día por HTTP y por WebSocket. Revisión de seguridad del diff (L4.4) y de contratos §11/§2.

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **57 pruebas Rust, 0 fallos** (43 core + 7 rules + 2 notify + 2 api `notices` + 2 api `http` + 1 store + 1 rules fixtures), clippy `-D warnings` limpio, tipos TS al día, `pnpm typecheck`/`lint` OK, `pnpm test` **12/12** (shared 3 + desktop 9). CI de #12 `check` = **pass** (1m32s).
- Arnés `qa-t13-check.mjs` + runner (Node) → **52/52 PASS**:
  - **Semilla/reglas:** `item:auto-perez` existe con `due_date` **2026-12-10** (el `rules::compute` del seed), `calculation_id` presente.
  - **Plan del día (brief 2):** con un evento ocupado 09:00–10:00 el `?date=2026-12-09`, el plan devuelve 1 bloque para el vencimiento en **08:00–09:00** (evita el evento), dentro de 08:00–18:00, de exactamente 1 h. Sin `?date` usa hoy (200); `?date=` vacío → 400 limpio; campo de query desconocido → 400.
  - **Disparo manual (brief 3):** `tick` a `2026-12-09T07:30-05:00` → **un** `deadline_soon` con el texto de §11 (`[Orbit] Mañana vence el término del proceso Pérez vs. Gómez (2026-12-10).\n¿Te reservo una hora el 2026-12-09 a las 08:00?\nResponde: SÍ …· NO …· OTRA …`) y la carga mínima `{item_id,title,due_date,calculation_id}`; `notice.sent` por **WS**. El mismo tick otra vez → **0** (idempotente por `dedupe_key`). A las **23:00 → 0** (horas de silencio 22:00–07:00).
  - **Cupo y resumen:** 7 vencimientos para 2026-09-11 y `tick` a las 07:30 → **5** `deadline_soon` (el cupo reserva una plaza al resumen); `tick` a las 08:00 → **1** `daily_digest` con los 7 en `due_soon`; el día queda con **6** avisos en total.
  - **Respuesta (brief 4):** `respond no` → atendido, sin ítem; repetir → **409**. `respond other` → **3** franjas libres de 1 h. `respond yes` sin `block_id` → **400**; con `block_id` ajeno → **400**; con el correcto → ítem `kind:time_block`, `source:assistant`, `starts_at` = franja propuesta; **`block.scheduled`** por WS con `source_item_id` y actor **person**; **`item.created`** por WS; el ítem se lee de la store; responder otra vez → **409**.
  - **Seguridad (brief 5):** `GET /api/day-plan`, `GET /api/notices`, `POST /api/notices/tick`, `POST /api/notices/:id/respond` sin token → **401**; mal token → **401**; `kind` desconocido → 400; `/api/notices?kind=deadline_soon&answered=true` filtra bien.
- **Gate demo/debug (brief 5):** `POST /api/notices/tick` se monta solo bajo `demo || cfg!(debug_assertions)` (`crates/api/src/lib.rs:123`) y el CLI usa `bind_demo`. Reproducido el test del builder en **release**: `cargo test --release --target-dir target/t13-release --config profile.release.opt-level=0 -p api --test notices manual_tick_is_unavailable_in_regular_release_mode` → **1 passed** (la ruta da 404 en release regular con token válido).

## Criterio de aceptación

- [x] `check.sh` verde — exit 0, 57 Rust + 12 JS, 0 fallos.
- [x] Plan del día con el seed: bloque antes del vencimiento sin choques — 08:00–09:00 el 2026-12-09.
- [x] `tick` 07:30 → `deadline_soon` una vez con texto de §11; 23:00 → nada; >6 → resumen.
- [x] `respond yes` → bloque + `block.scheduled` por WS con actor y `source_item_id`; `other` → 3 franjas; `no` → atendido.
- [x] `tick` solo en demo/debug y con token; rutas nuevas sin token → 401.

## Ruta de demo

- Pasos **3 y 4**: el núcleo (plan → aviso → respuesta → bloque) está verde por API/WS. Los pasos siguen **🔴** porque falta la vista (T18/T14), el asistente que dispara la cadena (T5), Telegram (T9) y calendario (T7). Actualizo la nota de `DEMO.md`.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno | El builder declaró "Ninguno"; no encontré atajos sin marcar ni `HUECO:` pendientes | — |

## Hallazgos

- **Sin BLOQUEANTE.**
- **SUGERENCIA (§11).** `crates/notify/src/lib.rs` solo implementa `deadline_soon` y `daily_digest`; `NoticeKind` declara además `calendar_clash`, `block_lost`, `pending_question`, `pending_approval` (§11) que aún no emite nadie (T7/T9/T14 los llenarán). Coherente con "los avisos viven en core", pero conviene que el contrato lo diga.
- **Nota de integración (no del código).** `#14` (T5) y `#12` (T13) tocan ambos `crates/api/src/lib.rs` y `Cargo.lock`; el merge de uno obliga a reconciliar el otro (igual que pasó con #8/#9). Orden sugerido: integrar uno, `check.sh`, y luego el otro.
- **Nota de entorno.** El motor periódico arranca con el reloj real; en mi corrida el reloj de la máquina cae fuera de la ventana de mis días de prueba, así que no interfirió. No es fallo.

## Preguntas abiertas

- Ninguna bloqueante.

## Limpieza

- Procesos de la demo (API/vite/esbuild) detenidos; `apps/desktop/.env.local` retirado; DB temporal en `%TEMP%/orbit-qa-t13`. Arnés **fuera del repo** (`%TEMP%/qa-t13`), no en `.team/` ni en el árbol del worktree (evita el `pnpm lint`). `git status` del worktree limpio.

---

## Re-QA del tejido con T8 — APROBADO (2026-12-10)

**Pedido del líder (canal):** sobre `b71df17` (tejido de T13 con T8) — `check.sh`; las preguntas siguen dando **409** en conflicto; **puente y avisos arrancan juntos** con `demo --ui` y ambos responden; un **tick de avisos** sigue funcionando.
**Rama / commit:** `feat/t13-notices` @ `b71df17` (merge de `main` con el puente de T8 dentro). Build fresco en `orbit-wt/qa`, target propio (C10).

### Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **62 pruebas Rust, 0 fallos**, clippy `-D warnings` limpio, tipos TS al día, `pnpm typecheck`/`lint` OK, `pnpm test` **12/12** (shared 3 + desktop 9). _(Baja frente a T18 en JS porque el tejido parte de una `main` anterior a T18.)_
- Arnés de humo sobre la **app real** (`orbit demo --ui`, DB temporal, API en 49714, puente apuntado a una **carpeta temporal** con `ORBIT_BRIDGE_DIR`) → **61/61 PASS**. Además de toda la batería de T13 (plan del día, tick, digest, `respond yes/no/other`, 401/400/409), cubre el tejido:
  - `GET /api/runs` y `GET /api/questions` (puente) junto a `GET /api/day-plan` y `GET /api/notices` (avisos) responden **200 en la misma instancia** → arrancan juntos.
  - `POST /api/questions` desde un agente → **201**; responder → **200** `state=answered`; **responder otra vez → 409**; desde una persona → **400**.
  - `POST /api/notices/tick` sigue respondiendo y emitiendo avisos tras el tejido.
  - El puente escribe la respuesta en la carpeta configurada (`respuestas.md`), **no en la real**: el `.team/respuestas.md` del repo quedó intacto (su último commit sigue siendo el de setup).

### Hallazgos

- **Sin BLOQUEANTE.** El tejido no introdujo regresiones sobre lo ya aprobado en T13.

### Limpieza

- Demo (API/vite/esbuild) detenidos; `apps/desktop/.env.local` retirado; DB y carpeta temporal del puente en `%TEMP%/orbit-qa-t13b`; `.team/respuestas.md` sin tocar; `git status` del worktree limpio.
