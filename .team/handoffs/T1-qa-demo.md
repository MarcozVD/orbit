# T1 — qa-demo — APROBADO

**Tiempo usado:** ~25 de 40 min · **Rama / commit:** `feat/t1-base` @ `656409f` (PR #4, 8 commits) · copia limpia `orbit-wt/qa-t1` (detached).
**Entorno:** Windows · cargo 1.100.1 · node 22.19 · pnpm 10.33 · Git Bash (C6 de `CONOCIDOS.md`) · playground/web en `http://localhost:1420`.

## Qué se hizo
Build fresco en worktree fuera del repo: `bash scripts/check.sh` completo, `cargo test --workspace`, `cargo run -p cli -- seed`, `pnpm --filter desktop dev` + GET al dev server, revisión del diff (`git diff origin/main...HEAD`, 100 archivos) y de los puntos del brief (contratos, seguridad Tauri, secretos, `.gitignore`, eventos en inglés D25).

## Evidencia
- `bash scripts/check.sh` → **`✓ check passed`, exit 0**. Contenido: `cargo build --workspace --all-targets` OK · `cargo test --workspace` → **30 passed; 0 failed** · `cargo clippy --workspace --all-targets -- -D warnings` limpio · `gen-types` → `generated types are up to date` · `pnpm install --frozen-lockfile` → `Done in 12.1s` · `pnpm typecheck` → 2/2 OK · `pnpm lint` → `lint: clean` · `pnpm test` → `# pass 3 / # fail 0`.
- `cargo run -p cli -- seed` → exit 0 · `data/seed.json` **13345 bytes**, cabecera `"__sample_data__": true`, 19 marcas `"simulated"`; `git check-ignore data/seed.json` lo confirma ignorado (L7.2, H3).
- `pnpm --filter desktop dev` → `VITE v7.3.8 ready in 2844 ms`; `GET /` → **200** (len 547), `/src/main.tsx` → 200, `/src/App.tsx` → 200, `/packages/shared/types/Item.ts` → 200.
- CI GitHub: `check` de PR #4 → **pass** (9m7s, run 48629697509 sobre `656409f`).
- Contratos: `crates/core/src/event.rs` define **los 22 eventos de `CONTRATOS.md` §2** en inglés (D25: `item.created`, `run.approval_requested`, `question.received`, …), con `as_str()`, `ALL` y test de unicidad/minúsculas/puntos; `EventName.ts` generado es la unión de esos 22 literales. `actor.rs`/`item.rs`/`deadline.rs` coinciden con §1 y §7.
- Seguridad: **cero secretos** (barrido del diff: solo aparece la palabra «token» en comentarios de `127.0.0.1`); `apps/desktop/src-tauri/capabilities/default.json` → `"permissions": ["core:default"]` (L4.4); ningún bind a `0.0.0.0`; `lib.rs` del shell no abre sockets.
- `.gitignore` cubre `node_modules/`, `target/`, `/data/`, `.env`, `.env.*` (L6.2).
- Los 10 `Cargo.toml` de miembro llevan `[lints] workspace = true` (contrato §0); nombres = directorio, salvo `orbit-core` (permitido por §0, C7).

## Criterio de aceptación (del brief T1)
- [x] Copia limpia + `bash scripts/check.sh` → exit 0.
- [x] `pnpm --filter desktop dev` responde → 200.
- [x] `cargo run -p cli -- seed` escribe datos con marca de ejemplo (L7.2, H3).
- [x] `CONTRATOS.md` coherente con `crates/core` (eventos en inglés, D25).
- [x] Seguridad Tauri: solo `core:default` (L4.4); sin secretos (L4.1).
- [x] `.gitignore` cubre `node_modules`, `target`, `data/`, `.env`.

## Hallazgos
Ninguno `BLOQUEANTE`. No bloqueante (ver **Para huecos**).

## Ruta de demo
- T1 no habilita ningún paso por sí solo (el producto es T2+). Es el **terreno**: la ventana Tauri compila y enlaza, la interfaz corre en el navegador y el paso 7 del guion (repo público con CI) ya es cierto. `DEMO.md` sin cambios (sigue 🔴 en 2–6).
- Orden de merge verificado: al entrar #4 y luego #1, `cargo test -p rules` pasa dentro del workspace y los tipos de §7 se consumen (ver `T3-qa-demo.md`).

## Atajos tomados por el builder (revisados)
Todos declarados en su handoff y en la tabla **Atajos**; ninguno rompe demo ni seguridad. Destacan: seed escribe JSON directo (marca `HUECO:`, sin T2 aún), `crates/core` como `orbit-core` (solución, no deuda), `pnpm lint` = script Node propio (D26 aprobó ESLint para después), ventana Tauri no abierta visualmente (`NO EJECUTADO`), iconos sintéticos.

## Para huecos (no bloqueante)
- H · **L4.4 / endurecimiento:** `apps/desktop/src-tauri/tauri.conf.json` → `app.security.csp = null` (sin CSP). Default de Tauri; con un shell local mínimo el riesgo es bajo, pero conviene CSP mínima antes del video. El brief solo pedía «solo `core:default`», que se cumple.
- H · `docs/IDEA.md:394` todavía usa `proyecto.creado` (nombre en español) pese a D25. No es área de T1; lo anotó el builder para `huecos`/líder.
- H · `[workspace.lints.cargo] unused_dependencies = "allow"` (declarado): quitar cuando los crates tengan cuerpo.
- H · `pnpm lint` es `scripts/lint.mjs`, no ESLint (D26 lo aprobó para una tarea posterior; el contrato de `pnpm lint` se mantiene).
- H · Deps fuera de la lista preaprobada original, aprobadas retroactivamente en D26 (ts-rs, @tauri-apps/*, react, vite, tailwind, typescript…).

## Limpieza
- `data/seed.json` generado por la prueba queda gitignored; worktree `qa-t1` se elimina al cerrar. No se tocó el árbol del builder ni Recursos protegidos.

## Conteo
N pruebas: `cargo test --workspace` **30 pasan / 0 fallan**; `pnpm test` **3/3**; `check.sh` exit 0; dev server 4 GET 200; seed exit 0. **0 hallazgos bloqueantes.**
