# QA de T1 (PR #4), re-QA de T3 (PR #1, arreglo D27) y T0 (PR #3) → qa-demo (intento 1)

**Timebox:** 40 min
**Objetivo:** veredictos para que el integrador haga merge en orden #4 → #1 → #2 → #3.

## Hacer
1. **PR #4 `feat/t1-base`** (handoff `.team/handoffs/T1-integrador.md`; CI `check` verde en GitHub): copia limpia, `bash scripts/check.sh`, `pnpm --filter desktop dev` responde, `cargo run -p cli -- seed` escribe datos con marca de ejemplo (L7.2, H3), `CONTRATOS.md` coherente con `crates/core` (eventos en inglés, D25), seguridad de Tauri (solo `core:default`, L4.4), sin secretos (L4.1), `.gitignore` cubre `node_modules`, `target`, `data/`, `.env`.
2. **PR #1 `feat/t3-rules`** tras el arreglo D27 (commit `047c64be` o posterior; CI verde): tus hallazgos de `.team/handoffs/T3-qa-demo.md` cerrados (tipos de `orbit_core::deadline`, snake_case, `name = "rules"`, `[lints]`, sin `println!`); `cargo test -p rules` dentro del workspace; los 7 casos siguen dando las mismas fechas.
3. **PR #3 `docs/t0-readme`**: solo `README.md`; nada prometido como hecho.
4. Veredicto en cada PR (`gh pr comment`) y en `.team/handoffs/T1-qa-demo.md`, `T3b-qa-demo.md`, `T0-qa-demo.md`.

## NO hacer
- Commits, merges, editar código.
