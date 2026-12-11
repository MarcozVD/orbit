# T3 — qa-demo — APROBADO (re-QA tras arreglo D27)

**Tiempo usado:** ~20 de 40 min · **Rama / commit:** `feat/t3-rules` @ `047c64b` ("fix(rules): use the shared deadline contract", PR #1) · copia limpia `orbit-wt/qa-t3b` (detached).
**Entorno:** Windows · cargo 1.100.1 · Git Bash. Verificación dentro del workspace real (raíz `Cargo.toml` de T1 presente).

## Qué se hizo
Re-QA del PR #1 sobre build fresco tras el arreglo D27: `cargo test -p rules`, `clippy -p rules`, `fmt -p rules -- --check`, un test propio que imprime el JSON serializado (`tests/qa_wire.rs`) y comparación del formato de datos con `CONTRATOS.md` §7.

## Cierre de los hallazgos del QA anterior
| # anterior | Severidad | Estado | Evidencia |
|---|---|---|---|
| 1. Tipos redefinidos / enum `Unit` / JSON PascalCase | **BLOQUEANTE** | **CERRADO** | `crates/rules/src/lib.rs:8` ahora hace `use orbit_core::deadline::{DeadlineRequest, DeadlineResult, DeadlineUnit, ExclusionReason};` y ya no define esos tipos. `cargo test --test qa_wire -- --nocapture` → `REQUEST_JSON={"unit":"business_days",...}`, `UNIT_JSON="business_days"`, `REASON_JSON="judicial_recess"` (snake_case, = §7 y el TS generado). |
| 2. `name = "orbit-rules"` ≠ `rules` | **BLOQUEANTE** | **CERRADO** | `crates/rules/Cargo.toml:2` → `name = "rules"`; `cargo test -p rules` corre dentro del workspace (antes exit 101 «did not match any packages»). |
| 3. Falta `[lints]`, deps fijas, `Cargo.lock` anidado, `println!` | IMPORTANTE | **CERRADO** | `Cargo.toml` con `[lints] workspace = true` y deps `{ workspace = true }`; `crates/rules/Cargo.lock` **borrado** (154 líneas menos); sin `println!` en los tests del builder (solo en mi `qa_wire.rs`, no commiteado). |
| 4. Forma de los JSON de `rules/` ≠ §7 | IMPORTANTE | **ABIERTO (no bloqueante)** | Ver **Para huecos**. |

## Evidencia
- `cargo test -p rules` → **7 unit + 1 fixture = 8 pruebas, 0 fallos**.
- `cargo clippy -p rules --all-targets -- -D warnings` → **CLIPPY_EXIT=0**.
- `cargo fmt -p rules -- --check` → **FMT_EXIT=0**.
- Sin `unwrap()`/`expect()`/`panic!` en `crates/rules/src` fuera de tests; sin `println!` en los tests del builder.
- **Los 7 casos siguen dando las mismas fechas** (leídas de `rules/tests/*.json`): reposición 2026-12-01→**2026-12-04**; apelación 2026-12-04→**2026-12-10**; ejecutoria 2026-12-17→**2027-01-13**; contestación 2026-02-02→**2026-03-02**; Semana Santa 2027-03-19→**2027-03-29**; calendario 2026-12-04→**2026-12-07**; mes 2026-01-31→**2026-03-02**.
- CI GitHub: `check` de PR #1 → **pass** (2m19s, run 48630633129).

## Criterio de aceptación (del brief, re-QA)
- [x] Hallazgos cerrados: tipos `orbit_core::deadline`, snake_case, `name = "rules"`, `[lints]`, sin `println!`.
- [x] `cargo test -p rules` dentro del workspace → verde.
- [x] Los 7 casos dan las mismas fechas.

## Ruta de demo
- Paso 3 (motor): la pieza del motor queda **verde técnicamente** (contrato interoperable + casos correctos). El paso completo depende de T2 (API `/api/deadlines/calculate`, `Calculation` persistido, panel) — sigue 🔴. `DEMO.md` sin cambios.

## Atajos tomados por el builder (revisados)
- `validated_by: "pending-lawyer"` en los 7 casos (declarado). No es fallo por sí solo; incluye posibles ajustes de festivos.

## Para huecos (no bloqueante)
- H · **L2.1/H8 (contrato §7 desalineado):** los datos de `rules/` siguen con una forma distinta de la documentada en `CONTRATOS.md` §7 — `holidays/2026.json` = `{ "source": [...], "data": { "year", "holidays": { "<fecha>": "<etiqueta>" } } }` vs §7 `[{ date, label, source }]`; `judicial-recess.json` = `{ "source": [...], "data": { "2026": [{ "start", "end", "label" }] } }` vs §7 `[{ from, to, label, source }]`; `terms.json` = `{ "source": [...], "data": { defaults, terms } }` vs §7 con `calendar`/`validated_by`/`validated_at` por regla; `rules/tests/*.json` = `{ "source": [...], "cases": [{ name, validated_by, input, expected }] }` vs §7 `{ rule_id, start_date, expected_due_date, expected_excluded, validated_by }`. Funciona (lo lee el propio crate y los tests pasan), pero **el integrador debería actualizar §7** para que el contrato describa la forma real. No bloquea demo.
- H · posible festivo extra «Nuestra Señora del Rosario de Chiquinquirá» (2026-07-13 / 2027-07-12) además de los 18 estándar; va con la validación `pending-lawyer`. No verificable aquí (sin web en el entorno).
- H · `RulesError` lleva mensajes en español embebidos; si se muestran al usuario deberían pasar por i18n (L3.1 [O]).

## Limpieza
- `crates/rules/tests/qa_wire.rs` (mi test) vive solo en la copia temporal, sin commit. Worktree `qa-t3b` se elimina al cerrar.

## Conteo
N pruebas del PR #1: **8 propias del crate + 1 wire (mía) = 9, pasan 9 / fallan 0**; clippy 0, fmt 0. **0 hallazgos bloqueantes.**
