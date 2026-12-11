# T1 — Base del monorepo, contratos, check y CI → integrador (intento 1)

**Timebox:** 120 min
**Rama:** feat/t1-base · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t1-base` (ya creado; trabaja ahí; `.team/` se escribe en el repo principal)
**Objetivo:** monorepo que compila (Tauri 2 + React + Cargo workspace), `CONTRATOS.md` completo, tipos generados, `scripts/check.sh`, seed, comando demo y GitHub Actions, entregado por PR.
**Paso de demo que habilita:** todos

## ENTRADAS
- `agentes/integrador.md` §1 (tu arranque) · `docs/IDEA.md` §6, §7, §13, §14, §21, §22 · `.team/CONTRATOS.md` (plantilla) · `LINEAMIENTOS.md` (Comandos, P1, P3, L2.3, L6, L7)
- Toolchain verificado: cargo 1.100.1, node 22.19, pnpm 10.33, Windows 11 + Git Bash. Repo remoto: `MarcozVD/orbit` (público), `main` protegido (solo PR).

## Hacer
1. Esqueleto §22: `pnpm-workspace.yaml`, `apps/desktop` (Tauri 2 + React + TS + Vite + Tailwind), Cargo workspace con `members = ["crates/*", "apps/desktop/src-tauri"]` (glob: así los crates que entreguen otros agentes entran solos), crates vacíos que compilan: `core store events api mcp bridge voice sandbox cli`. **No crees `crates/rules` ni `rules/`** (los entrega builder-nucleo en T3, en paralelo) **ni `crates/notify`** (builder-conexiones). **No crees `apps/desktop/src/ui`, `src/views`, `src/assistant`, `src/integrations`** (áreas de builders); solo `main.tsx`, `App.tsx` mínimo e i18n base.
2. Primera compilación completa (`cargo build` del workspace y `pnpm --filter desktop tauri build --debug` o al menos `tauri dev` arrancando) para calentar la caché. Si falta un prerequisito de Windows (WebView2, MSVC), regístralo en `.team/CONOCIDOS.md` y `ESCALA`.
3. `CONTRATOS.md`: llena todas las secciones. **§7 Motor de vencimientos** debe adoptar esta forma (T3 la implementa ya en `crates/rules`):
   - Entrada `DeadlineRequest { start_date: NaiveDate, amount: u32, unit: BusinessDays|CalendarDays|Months, calendar: String /* "co-judicial" */, rule_id: Option<String> }`
   - Salida `DeadlineResult { due_date, rule: { id, name, norm }, counted_days: Vec<NaiveDate>, excluded_days: Vec<{ date, reason: Weekend|Holiday|JudicialRecess, label }>, explanation_es: String }`
   - Datos: `rules/co/holidays/<año>.json`, `rules/co/judicial-recess.json`, `rules/co/lawyer/terms.json`; casos en `rules/tests/*.json`.
   §9 Aprobaciones remotas y §12 Preguntas: el canal es **Telegram vía Hermes** (D12): Orbit envía con `hermes send --to telegram` y no hace polling propio del bot. Deja el formato de token (firmado, un solo uso, caducidad, L4.6).
4. Tipos en `crates/core` → TS en `packages/shared/types` con `ts-rs` (L2.3); comando de regeneración en `LINEAMIENTOS.md` → Comandos.
5. `scripts/check.sh`: build, `cargo test --workspace`, `cargo clippy --workspace -- -D warnings`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, regeneración de tipos sin diff. Actualiza el bloque Comandos de `LINEAMIENTOS.md` con los comandos reales.
6. `.github/workflows/ci.yml`: en `ubuntu-latest` (deps de sistema de Tauri vía apt) corre lo mismo que `check.sh` salvo el bundle de Tauri; caché de cargo y pnpm. Un job llamado `check`.
7. Seed (`cargo run -p cli -- seed` o equivalente) con datos claramente ficticios (L7.2) y comando `demo` de un paso.
8. `.gitattributes` con `* text=auto eol=lf` (L3.6).
9. Commits pequeños (inglés, Conventional Commits, `Co-Authored-By` de tu modelo), `git push -u origin feat/t1-base`, `gh pr create --base main` con enlace al handoff. **No hagas merge**: QA revisa primero.
10. Handoff en `C:/Users/mvale/Documents/orbit/.team/handoffs/T1-integrador.md` (PROTOCOLO §6) con el enlace del PR y el resultado del job `check` en GitHub.

## NO hacer
- Funcionalidades de los builders, vistas, diseño visual (llega del grill del producto). Dependencias fuera de la lista preaprobada sin `ESCALA`. Push a `main`.

## Criterio de aceptación
- [ ] `bash scripts/check.sh` verde en local (salida en el handoff)
- [ ] Job `check` de GitHub Actions verde en el PR
- [ ] `pnpm --filter desktop dev` abre la interfaz en el navegador; `tauri dev` abre la ventana
- [ ] `CONTRATOS.md` sin `<…>` salvo lo marcado explícitamente como pendiente
- [ ] Seed carga datos ficticios

## Atajos permitidos
- Crates vacíos con `lib.rs` mínimo. MCP, sandbox y voice pueden quedar sin contrato detallado (marcados "si alcanza").
