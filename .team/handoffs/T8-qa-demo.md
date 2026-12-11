# T8 — qa-demo — APROBADO (con condición de merge)

**Tiempo usado:** ~50 min de 40 · **Rama / commit:** `feat/t8-bridge` @ `98cc51c` (PR #10).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · rustc/cargo del repo · worktree único de QA `orbit-wt/qa` (detached, D30).

## Qué se hizo

Pasada completa de T8 sobre un build fresco (worktree único, `git clean -fdx -e target -e node_modules`), `check.sh`, y un arnés de humo end-to-end propio que arranca la app real (`orbit demo --ui`) con `ORBIT_BRIDGE_DIR` apuntando a **una copia temporal** de `.team/` (nunca la real) y comprueba el puente por HTTP y por WebSocket. Revisión de seguridad del diff (L4.4, L4.8, L4.9) y de contratos §6/§12.

## Evidencia

- `bash scripts/check.sh` → **exit 0**: `cargo build` (workspace, todos los targets), `cargo test` **50 pruebas, 0 fallos**, `cargo clippy -D warnings` limpio, regeneración de tipos TS sin cambios (L2.3/L3.7), `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint` y `pnpm test` **3/3**. `✓ check passed`.
- Arnés `qa-t8-run.sh` + `qa-t8-check.mjs` (Node) → **25/25 PASS**, 0 fallos:
  - **Item 2 (proyecto `project:orbit-team` con tareas reales):** 21 ítems; todos con estado; todos con etiqueta `task:<id>`; 20/21 con agente (la fila sin agente es la que PLAN.md deja en `<…>`). **T2** verificado byte a byte contra PLAN.md: título `T2 · Store + eventos + API local + arranque en Tauri`, estado `done`, agente `builder-nucleo`.
  - **Item 3 (edición → ítem < 2 s + `item.moved` por WS):** 3 ediciones consecutivas del estado en la copia; el evento `item.moved` llega por **WebSocket** (`/ws`, token en el handshake) en **345 ms, 438 ms y 328 ms** (< 2 s cada una); el estado se lee por HTTP al instante.
  - **Item 4 (PREGUNTA → `/api/questions` → respuesta solo en la copia):** una línea `PREGUNTA … → @usuario` en la copia aparece en `GET /api/questions?state=pending` con `source: "bridge"` y `from.kind: "agent"`; `POST /api/questions/:id/answer` → 200 y `answered`; segundo intento → **409**; la respuesta se añade **una sola vez** a `respuestas.md` de la copia y la `.team/` **real queda intacta**; `question.received` y `question.answered` en `/api/events` (§2/§12).
  - **Item 5 (seguridad):** sin token → **401**; token inválido → **401**; `Host: evil.example` → **403**; `POST /api/questions` con `from.kind=person` → **400**; con `state` → **400**. Arranque con `ORBIT_BRIDGE_DIR` con `..` → rechazado (`Ruta no permitida en la carpeta del puente`); como **junction** (punto de reanálisis) → rechazado; inexistente → rechazado. Responsable: `crates/bridge/src/folder.rs` (rechaza `..`, enlaces/reparse, hard links `links != 1`, topes de tamaño) y **solo** abre `respuestas.md` en modo agregar (L4.9).
  - **Item 6 (sin datos falsos):** los ítems del puente son las tareas reales de `PLAN.md` (título/estado/agente verificados contra el archivo) y los agentes simulados se marcan `simulated` (H3). No hay datos inventados en la ruta del puente.

## Criterio de aceptación

- [x] `check.sh` verde — exit 0, 53 pruebas (50 Rust + 3 JS), 0 fallos, clippy limpio.
- [x] La demo sirve las tareas reales del PLAN con estado y agente — 21 ítems, T2 verificado contra PLAN.md.
- [x] Editar la copia actualiza el ítem < 2 s y emite `item.moved` — 345/438/328 ms por WS.
- [x] La pregunta se detecta, se lista, se responde por API y se agrega solo a la copia — 409 al repetir; `.team/` real intacta.
- [x] Rutas peligrosas rechazadas (L4.8) y rutas nuevas con token (L4.4).
- [ ] Item 6 "en la app (H3/H4)": **parcial** — la rama de T8 está basada en `feat/t2-core` y **no trae la app real** (T4b); la comprobación se hizo a nivel de datos/API. La vista de agentes es T8b/T14.

## Ruta de demo

- Paso **6**: del subconjunto del puente están verificados **tablero (ítems/runs), actores, pregunta y respuesta por API**. El paso sigue **rojo** porque la bandeja "Preguntas" en la app (T14/T8b) y el envío por Telegram (T9) no existen todavía. No lo pongo verde.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno | El builder declaró "Ninguno" y no encontré atajos sin marcar; sin `HUECO:` pendientes | — |

## Hallazgos

- **IMPORTANTE (coordinación, no del código).** **PR #10 no es fusionable y CI nunca corrió sobre él.** `gh pr view 10` → `mergeable: CONFLICTING`, `mergeStateStatus: DIRTY`; `gh run list --branch feat/t8-bridge` está vacío (familias `pull_request` de otros PRs sí corrieron). La historia tiene **varias bases de fusión** y 26 archivos tocados por ambos lados (`.gitignore`, `Cargo.lock`, `crates/api/src/**`, `crates/store/**`, `crates/cli/**`, `apps/desktop/src-tauri/**`…). **Condición de merge:** el builder/integrador debe integrar `origin/main` en `feat/t8-bridge`, dejar CI verde y **volver a correr este arnés** si el conflicto toca `crates/bridge`, `crates/store` o `crates/api`. Mi veredicto es sobre `98cc51c`; el resultado fusionado no está verificado.
- **SUGERENCIA (§6).** `crates/store/src/runs.rs:97` (`sync_log`) emite solo `run.*` para las líneas de `log.md`; §6 (`CONTRATOS.md:316`) dice que esas líneas generan "`item.moved` / `run.progress`". El estado del ítem viene de `PLAN.md` (correcto para la demo), así que es una discrepancia de redacción del contrato. Alinear §6 con la implementación o emitir también `item.moved`.
- **SUGERENCIA (§12).** La cabecera que escribe el puente en `respuestas.md` usa `now()` = `Utc::now().to_rfc3339_opts(Nanos, true)` (`crates/store/src/lib.rs:204`), p. ej. `…T21:55:00.123456789Z`; el ejemplo de §12 (`CONTRATOS.md:596`) muestra el offset local (`…-05:00`) con segundos. Cosmético, en un archivo que ve la persona.
- **Nota de entorno (no es fallo del PR).** El servidor vite de otro worktree (`orbit-wt/t4b-app`) ocupaba el puerto 1420 (strictPort) y `demo --ui` aborta si vite falla. Para probar T8 (que no usa el navegador) el arnés añadió `--port 1431` al script `dev` mediante un shim de `pnpm` en un directorio temporal — **sin tocar el repo**. No afecta al producto; sí conviene saberlo si dos sesiones comparten el árbol.

## Preguntas abiertas

- ¿Quién integra `origin/main` en `feat/t8-bridge` (builder o integrador) y con qué orden respecto a #9/#7/#6? El handoff del builder dejó esto abierto ("cuando PR #8 entre"); #8 entró pero la rama quedó atrás.

## Limpieza

- Procesos de la demo (API, vite, esbuild) detenidos; `apps/desktop/.env.local` de la demo retirado. Copias temporales de `.team/` y SQLite en `%TEMP%/orbit-qa-t8` (de prueba). `git status` del worktree de QA: solo los dos archivos del arnés sin seguimiento (`qa-t8-check.mjs`, `qa-t8-run.sh`). No se escribió ni una línea en la `.team/` real.

---

# Anexo · QA rápida de #19 (`fix/t8-answers-local-time` @ `d6b281c`) — APROBADO

**Tiempo usado:** ~15 min · **Entorno:** igual que arriba · worktree único `orbit-wt/qa` (detached `d6b281c`, D30).

## Qué se hizo

`check.sh` sobre el commit exacto y un **arnés de humo propio** que arranca la app real (`orbit demo --ui`, API 49717, DB y `ORBIT_BRIDGE_DIR` temporales) y responde **una pregunta real de un agente**; después lee el `respuestas.md` que escribe el puente. Cierra la **SUGERENCIA §12** que anoté en la re-QA de T8 (cabecera en UTC `Z` en vez de hora local con offset).

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **63 pruebas Rust, 0 fallos** (62 + la nueva `preserves_a_legacy_answer_written_before_recovery` de H18), clippy `-D warnings` limpio, tipos TS al día, `pnpm test` **3/3 shared + 16/16 desktop**. CI `check` de #19 = **pass**.
- **Arnés `qa-t8n-check.mjs` sobre la app real → 14/14 PASS** (máquina en `-05:00`):
  - `POST /api/questions` de agente → **201**; responder → **200** `state=answered`.
  - La cabecera escrita es **`### 2026-12-10T18:41:48-05:00 · <id>`**: RFC3339 **con offset numérico** (`-05:00`, el de la máquina), **sin `Z`**; el instante coincide con el momento de la respuesta; el id es el correcto.
  - Responder otra vez → **409** y **no** añade un segundo bloque (`before=1 after=1`).
  - Responder sin token → **401** (L4.4).
- **La `.team/respuestas.md` real quedó intacta**: solo la cabecera; `mtime` 14:23 (anterior a la corrida de 18:41). El puente escribió en la carpeta temporal.

## Contratos y seguridad

- **§12 / H18:** ahora cumple — hora **local con offset** y precisión de segundos. La deduplicación pasó de comparar el bloque completo (que incluía la cabecera UTC) a comparar el **instante** de la cabecera: una respuesta legada escrita antes de una recuperación no se duplica (cubierto por prueba unitaria y `snapshot.rs`). `at` sigue siendo RFC3339 (`store::now()` → UTC con nanos) y `append` lo convierte con `chrono::Local`; si llegara un `at` no-RFC3339, devuelve `io::Error` (no pánico).
- **L4.9:** el puente sigue abriendo **solo** `respuestas.md` en modo agregar; sin cambios de superficie.

## Hallazgos

- **Sin `BLOQUEANTE`**, sin `IMPORTANTE`. Ninguno nuevo; el PR **corrige** la SUGERENCIA §12 previa.
- **Nota (no hallazgo).** La deduplicación compara el instante **al segundo**; con respuestas distintas al mismo segundo no colisiona porque el `body` (id + respuesta) también debe coincidir.

## Limpieza

- `demo --ui`, vite, esbuild y API detenidos; puertos libres; `apps/desktop/.env.local` retirado; DB y carpeta del puente en `%TEMP%/orbit-qa-t8n`; arneses fuera del repo. `git status` del worktree de QA limpio además de los arneses.
