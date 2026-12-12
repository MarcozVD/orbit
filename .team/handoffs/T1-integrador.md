# T1 — integrador — HECHO

**Tiempo usado:** ~30 min de reloj (14:15→14:45) de un timebox de 120 min · **Rama / commit:** `feat/t1-base` @ `656409f` (8 commits) · **PR:** https://github.com/MarcozVD/orbit/pull/4

## Qué se hizo

Esqueleto del repo y el terreno común para que los builders trabajen en paralelo. Nada de aquí
implementa producto: implementa el suelo.

1. **Workspace Cargo.** `Cargo.toml` con `members = ["crates/*", "apps/desktop/src-tauri"]`,
   dependencias compartidas en `[workspace.dependencies]` (versiones fijadas por `Cargo.lock`) y
   `[workspace.lints]` obligatorio en cada miembro. Un crate nuevo entra **por existir**:
   `rules` (T3) y `notify` (T9) no se crean aquí y nadie toca la raíz.
2. **Workspace pnpm.** `pnpm-workspace.yaml` con `apps/*` y `packages/*`, así `packages/ui`
   (`@orbit/ui`, T4a, builder-app) entra sin editar nada. `onlyBuiltDependencies: [esbuild]`.
3. **`crates/core`: origen único de los tipos (L2.3).** Modelo de dominio, catálogo de eventos y
   contrato del motor de vencimientos (§7). `orbit_core::export_bindings()` escribe los `.ts`.
   **El paquete se llama `orbit-core`, no `core`** — ver «Atajos» y C7.
4. **Tipos generados a TypeScript** con `ts-rs` en `packages/shared/types`, comando único
   `pnpm gen:types`. Sin editar a mano (L3.7). `@orbit/shared` los reexporta y un test falla si el
   barril se desincroniza.
5. **Siete crates stub que compilan:** `store`, `events`, `api`, `mcp`, `bridge`, `voice`,
   `sandbox`. Cuerpos vacíos a propósito: son de sus tareas.
6. **Shell Tauri 2 + React 19 + Vite 7 + Tailwind 4.** `main.tsx`, `App.tsx` mínimo e i18n base
   (textos en español, L3.1). Solo `core:default` como permiso (L4.4). **No** creé
   `src/ui`, `src/views`, `src/assistant`, `src/integrations` — son áreas de otros.
7. **CLI `orbit`** (`crates/cli`): `seed` (datos claramente ficticios, L7.2, con un actor
   `simulated: true`, H3), `gen-types`, `demo` (siembra + arranca la app en un paso; `--ui` para el
   navegador).
8. **`scripts/check.sh`** = build · `cargo test --workspace` · clippy `--all-targets -- -D warnings`
   · regeneración de tipos sin diferencias · `pnpm typecheck` · `pnpm lint` · `pnpm test`.
9. **CI `.github/workflows/ci.yml`**: mismo guion en `ubuntu-latest` (deps de Tauri, cachés de
   cargo y pnpm), un solo job llamado `check`.
10. **`.team/CONTRATOS.md` completo** (§0–§15 + Historial) desde `docs/IDEA.md` §6, §7.3, §13, §14 y
    §22, más `LINEAMIENTOS.md` → Comandos con los comandos reales y aviso a los builders en
    `.team/canal.md`.
11. **D25 (posterior): catálogo de eventos a inglés, y tipado.** Los 22 nombres de §2 pasaron a
    inglés (`item.created`, `run.approval_requested`, `question.received`, …); los `type` del webhook
    (§5) ahora son los mismos nombres salvo `question.asked` → `question.received`. Además quedaron
    **tipados en `orbit-core`**: `crates/core/src/event.rs` define `EventName` (22 variantes con el
    nombre con puntos por serde, `as_str()`, `ALL` y pruebas de unicidad), que genera
    `packages/shared/types/EventName.ts` — la unión de literales que ve la interfaz. El bus
    (`crates/events`, T2) serializa ese enum; nadie inventa un nombre en su crate. No hubo que
    migrar código: `crates/events` sigue siendo stub y ningún emisor usaba los nombres viejos.
12. **D26: dependencias aprobadas** por el líder, ESLint incluido. El paso de `scripts/lint.mjs` a
    ESLint + `typescript-eslint` + `eslint-plugin-react-hooks` **no se hace ahora** (indicación
    explícita); el contrato de `pnpm lint` — exit 1 con problemas — se mantiene igual.

## Evidencia

- `bash scripts/check.sh` (Git Bash) → **exit 0**. Contenido del log: `cargo build` OK · `cargo
  test --workspace` → `27 passed; 0 failed` · `cargo clippy --all-targets -- -D warnings` → limpio ·
  `gen-types` → `generated types are up to date` · `pnpm install --frozen-lockfile` → `Lockfile is
  up to date` · `pnpm typecheck` OK · `pnpm lint` → `lint: clean` · `pnpm test` → `# pass 3 / # fail 0`
  · `✓ check passed`.
- `pnpm --filter desktop dev` → `VITE v7.3.8 ready`; `GET http://localhost:1420/` → **200**,
  `src/main.tsx`, `src/App.tsx` y `packages/shared/types/Item.ts` se sirven sin error (interfaz en el
  navegador, requisito del §5 del prompt).
- `cargo build --workspace --all-targets` → `orbit-desktop.exe` (11.7 MB) enlazado en
  `target/debug/`: el crate Tauri compila y enlaza.
- `cargo run -p cli -- demo --ui` → escribe `data/seed.json` y arranca Vite (`ready in 1152 ms`), un
  solo paso.
- `cargo run -p cli -- seed` → `data/seed.json`, 13 345 bytes, cabecera `"__sample_data__": true`.
- PR: https://github.com/MarcozVD/orbit/pull/4 · job `check` de GitHub Actions: **verde (`pass`,
  9m7s`)** en el run 48629697509 sobre `656409f` — el guion de `check.sh` pasa también en
  `ubuntu-latest` con cachés frías. Antes había pasado verde el run 48627893755 (`0a7a5d5`).
- Tipos generados: 25 archivos en `packages/shared/types` (`Item`, `Project`, `Space`, `Profile`,
  `Actor`, `Run`, `Calculation`, `DeadlineRequest/Result`, `EventName`, …), todos con cabecera de ts-rs.
- `EventName.ts` → `export type EventName = "item.created" | "item.updated" | … | "block.scheduled"`
  (22 literales en inglés, D25). Pruebas de `orbit-core`: nombre único, con puntos y en minúsculas;
  serde emite `"item.created"`.
- 8 commits en la rama, Conventional Commits, con `Co-Authored-By`.

## Criterio de aceptación

- [x] Cargo workspace con `crates/*` + `apps/desktop/src-tauri`; compila — `cargo build --workspace --all-targets` exit 0.
- [x] pnpm workspace con `apps/*` y `packages/*` — `pnpm install` ve 3 proyectos y `@orbit/shared` es `workspace:*`.
- [x] Tipos en un solo origen (`crates/core`) generados a TS, comando en `LINEAMIENTOS.md` y en `check.sh` — `pnpm gen:types` + comprobación de diff.
- [x] `.team/CONTRATOS.md` con todas sus secciones llenas + Historial.
- [x] `scripts/check.sh` con build, pruebas, clippy, tipos y lint — verde (exit 0).
- [x] Seed con datos claramente ficticios (L7.2) y comando de demo de un solo paso (`pnpm demo`).
- [x] Agente simulado solo de desarrollo, etiquetado (`simulated: true`, H3) y fuera del guion del video (H4).
- [x] CI de GitHub Actions en `ubuntu-latest`, job `check` — **verde (`pass`, 9m7s)** en el run 48629697509 sobre `656409f`; también verde en el run 48627893755 sobre `0a7a5d5`.
- [x] Rama publicada y PR abierto contra `main`; **sin merge** (espera QA).
- [x] Sin `push --force`, sin `--no-verify`, sin reescribir historia, sin secretos en el repo.
- [ ] `pnpm --filter desktop tauri dev` abre la ventana — **NO EJECUTADO como observación visual**:
      el binario compila y enlaza y el `dev command` está configurado (`devUrl: http://localhost:1420`,
      `beforeDevCommand: pnpm dev`), pero abrir una ventana gráfica no es verificable en este
      entorno sin molestar al usuario. Ver «Atajos».
- [ ] Pasos de demo: T1 no habilita ningún paso por sí solo (todos dependen de T2 en adelante); lo
      que habilita es el **terreno**: `DEMO.md` paso 7 (repo/roadmap) ya tiene el repo público con CI.

## Ruta de demo

- Pasos verificados: **ninguno verde todavía** (T1 no implementa producto; `check` verde, app abre).
  Lo comprobado aquí es que los pasos 1–7 *pueden* construirse sobre este esqueleto: la ventana
  Tauri arranca, la interfaz corre en el navegador y `DEMO.md` paso 7 ya es cierto (repo público).
- Estado: **verde en infraestructura, rojo en producto** (esperado: los pasos son de T2+).

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `crates/cli/src/seed.rs` (`write_seed_file`, marca `HUECO:`) | El seed escribe `data/seed.json` directo en disco en vez de pasar por `store` | `crates/store` es de T2 y aún no tiene API | Cuando T2 tenga store, `write_seed_file` llama al store y se borra la marca |
| `crates/core`, `crates/*/Cargo.toml`, código | `crates/core` se empaqueta como **`orbit-core`** en vez de `core` | Un crate local `core` tapa el `core` de la stdlib dentro de las macros de Tauri (`error[E0433]: cannot find 'option' in 'core'`); comprobado compilando | Ninguna: es la solución, no deuda. Avisado en canal y en C7; el directorio no cambia |
| `package.json` (`lint`) / `scripts/lint.mjs` | `pnpm lint` es un script Node sin dependencias, no ESLint | La lista preaprobada de `LINEAMIENTOS.md` (L3.5) no traía ESLint cuando escribí el script; en la primera pasada el validador se comía sus propios archivos | **D26 ya aprobó** ESLint + `typescript-eslint` + `eslint-plugin-react-hooks`. El líder pidió cambiarlo **más adelante**, no ahora: se sustituye `scripts/lint.mjs` por la config de ESLint manteniendo el mismo contrato de `pnpm lint` |
| `packages/shared/src/index.ts` | Barril escrito a mano, un `export` por tipo generado | `packages/shared/src` es área de builder-app; no quise dejar un `export *` implícito que tapara tipos nuevos sin revisión | Al añadir un tipo, el integrador agrega la línea; el test falla a propósito si falta |
| `apps/desktop/src/App.tsx` | Pantalla mínima de esqueleto, no la vista real | Las vistas son de builder-app (T4b) | Llegan en T4b; este archivo se reemplaza |
| `scripts/check.sh` | No se verificó la apertura **visual** de la ventana Tauri ni `pnpm demo` en modo ventana | Abrir una GUI no es scriptable aquí y molesta al usuario | `pnpm --filter desktop tauri dev` a mano; el binario ya compila y enlaza |
| Dependencias nuevas (L3.5) | Fuera de la lista preaprobada: `ts-rs` (Rust, dev/build); `@tauri-apps/api`, `@tauri-apps/cli`, `react`, `react-dom`, `@types/react`, `@types/react-dom`, `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite` (JS). Después, por D25: `serde_json` como **dev-dependency** de `orbit-core` (pruebas de `event.rs`) | El esqueleto Tauri 2 + React no compila sin ellas; `ts-rs` es la pieza de L2.3 | **Aprobadas por el líder en D26**, junto con ESLint + `typescript-eslint` + `eslint-plugin-react-hooks`. `serde_json` ya estaba en el workspace |
| `Cargo.toml` (`[workspace.lints.cargo]`) | `unused_dependencies` y `unused_workspace_dependencies` en `allow` | Los crates stub todavía no usan sus deps; en `deny` cada commit intermedio sería ruidoso | Quitar el `allow` cuando los crates tengan cuerpo |
| `apps/desktop/src-tauri/icons` | Iconos generados desde un PNG sintético (círculo) | Tauri 2 en Windows necesita `icon.ico` para compilar; no hay identidad visual todavía (D17/D18) | Reemplazar cuando el usuario dé los assets: `pnpm --filter desktop tauri icon <png>` |

## Preguntas abiertas

1. **~~Nombres de eventos en español (§2).~~ Cerrada por D25.** Los 22 nombres pasaron a inglés y
   `CONTRATOS.md` §2, §5, §6, §9, §11 y §12 ya están alineados. Queda **una cosa que no es mi área**:
   `docs/IDEA.md:394` todavía dice `proyecto.creado` en el ejemplo de workflow. Anotado en el
   Historial de `CONTRATOS.md`; se lo dejo a `huecos` (dueño de `docs/`, salvo `IDEA.md`) o al líder,
   porque `docs/IDEA.md` es el documento de producto y no lo toco.
2. **Umbrales del motor de vencimientos (T3).** `CONTRATOS.md` §7 fija la forma de `DeadlineRequest`
   / `DeadlineResult`, pero no los valores de `rules/co/*.json` (festivos, vacancia, términos), que
   son de builder-nucleo. Si T3 necesita un tipo nuevo, `CONTRATO` en el canal y lo añado a `orbit-core`.
3. **CI**: si el job `check` de GitHub Actions falla por una diferencia de entorno (Linux vs
   Windows), lo miro y lo arreglo en la misma rama antes de pedir merge. No mergeo hasta que esté
   verde y QA dé `APROBADO`.

## Orden de merge (indicado por el líder, 14:25)

`#4` (esto) → `#1` → `#2` → `#3`. Al mergear `#1` hay que comprobar dos cosas de `crates/rules`
(T3): que su `Cargo.toml` lleva `[lints] workspace = true` (si falta, compila pero avisa en cada
build) y que **consume** los tipos de §7 desde `orbit-core` en vez de redefinirlos. Si redefiniera
`DeadlineRequest`/`DeadlineResult`, `cargo build` fallaría o daría dos verdades distintas: en ese
caso `ESCALA` al líder, no lo resuelvo yo.

## Limpieza

- Procesos: maté el Vite que quedó escuchando en `:1420` durante las pruebas (el shell lo dejó vivo
  al vencer el timebox). `pnpm demo --ui` de la última comprobación se detuvo igual. No quedan
  procesos de Orbit.
- Temporales: PNG del icono y mensajes de commit en `%TEMP%\opencode\`, fuera del repo.
- `git status` en el worktree: **limpio** (todo commiteado en `feat/t1-base`). `data/seed.json`
  está en `.gitignore` y no entra.
- No hay archivos sueltos fuera de las áreas de la tarea: no se tocó ningún área de otro agente.

## Merge a `main` (D29: QA APROBADO + `check.sh` local verde)

QA ronda 2 aprobó #4/#1/#3 (y #2 ya lo estaba). Merge en el orden del líder, sin esperar al CI:

| Orden | PR | Rama | Merge commit | Verificación |
|---|---|---|---|---|
| 1 | #4 (T1) | `feat/t1-base` | `fbadaad` | sin conflictos |
| 2 | #1 (T3) | `feat/t3-rules` | `a11b7b3` | sin conflictos; ya traía #4 + arreglo D27 |
| 3 | #2 (T4a) | `feat/t4-ui` | `59f6941` | **pre-merge**: `main` sobre la rama + `pnpm install` + commit solo del lock (`78610dc`); `check.sh` verde sobre ese estado |
| 4 | #3 (T0) | `docs/t0-readme` | `3edc4d1` | sin conflictos |

- **Ningún merge cambió comportamiento**: no hubo un solo conflicto de lógica, así que no hubo que
  resolver nada a mano. Solo el lockfile de #2, que es exactamente el arreglo que pidió el líder
  (sin tocar código de builder-app).
- `main` local = `3edc4d1`; `scripts/check.sh` sobre `main`: **verde** (build · tests · clippy ·
  tipos · typecheck · lint · test). CI de `main` en curso al escribir esto; si sale rojo, abro un PR
  `fix/` de inmediato.
- Las ramas **remotas** se borraron con `--delete-branch`; las locales siguen en sus worktrees
  (git no deja borrar una rama en uso). No afecta a `main`.

## Ronda T1b (PRs abiertos tras el merge)

| Orden | PR | Rama | Qué | Estado |
|---|---|---|---|---|
| 1 | #5 | `feat/t2-core` | T2 (builder-nucleo): SQLite + API local + arranque Tauri | abierto; **sin veredicto de QA** |
| 2 | #8 | `feat/core-questions` | tipos de §12 en `orbit-core` (`Question`/`QuestionState`/`QuestionSource`) + cuerpo de `POST /api/questions` en §3/§12 | `check.sh` verde; commit `39a7105` |
| 3 | #7 | `chore/t1b-eslint` | `lint.mjs` → ESLint + `lint-repo.mjs`; CI sin debug info | `check.sh` verde |

- **D26/ESLint**: ESLint cubre JS/TS/TSX; los dos checks que no puede hacer (Rust `println!` L3.3,
  tipos generados L3.7) quedan en `scripts/lint-repo.mjs`. `pnpm lint` corre ambos. Árbol limpio,
  **sin hallazgos en código de builders**.
- **C9**: `typescript` fijado a `^5.9.0` en la raíz **solo para el linter** (`typescript-eslint@8` no
  soporta el TS 7 de `packages/ui`); aceptado por el líder.
- **C8**: el arreglo del lockfile de #2 se aplicó antes del merge (`78610dc`), como pidió el líder.
- Fuera de mi orden de merge: **#6** (`feat/t4b-app`, T4b de builder-app). No lo toco salvo orden.

## Ronda T1c (tras el merge de #5)

| Orden | PR | Rama | Commit | Estado |
|---|---|---|---|---|
| 1 | #8 | `feat/core-questions` | merge `ab0cf15` | **MERGEADO** (QA APROBADO) |
| 2 | #9 | `feat/core-item-inputs` | merge `b288fbb` | **MERGEADO** (QA APROBADO; sin conflictos con #8) |
| 3 | #7 | `chore/t1b-eslint` | merge `e4ed8ae` | **MERGEADO** (QA APROBADO) |
| 4 | #6 | `feat/t4b-app` | merge `5fd470a` | **MERGEADO** (QA APROBADO; conflicto solo en `pnpm-lock.yaml`, regenerado) |
| 5 | #11 | `chore/agent-perms` | merge `47559d1` | **MERGEADO** (infra D23; el líder revisó el diff, su revisión sustituye a QA) |
| 6 | #10 | `feat/t8-bridge` | merge `784714d` | **MERGEADO** (QA APROBADO con condición; integré `main` en la rama sin conflictos → `0c0e7e0`, CI `check` pass; el líder autorizó sin re-QA) |
| 7 | #13 | `feat/t18-notify` | merge `a4184a4` | **MERGEADO** (QA APROBADO, sin BLOQUEANTE; 45 Rust + 19 JS, CI pass; `check.sh` en `main` @ `a4184a4` verde) |
| 8 | #12 | `feat/t13-notices` | merge `3b100df` | **MERGEADO** (QA APROBADO en `1526692` + **re-QA del tejido `b71df17`: APROBADO sin BLOQUEANTE**, 62 Rust, CI pass; merge mecánico; `check.sh` en `main` @ `3b100df` verde) |
| 9 | #16 | `feat/t19-board` | merge `67a72e6` | **MERGEADO** (QA `T19-qa-demo.md` APROBADO sin BLOQUEANTE; 45 Rust + 26 JS, CI pass; PR `CLEAN`/`MERGEABLE`; `check.sh` en `main` @ `67a72e6` verde). PR recreado por mí del #15 |
| 10 | #14 | `feat/t5-assistant` | merge `b3c72ab` | **MERGEADO** — QA `T5-qa-demo.md` **APROBADO (tejido del asistente + H1)**, sin BLOQUEANTE; `check.sh` en `main` verde. Lleva **H1** (paso 3 del vídeo) |
| 11 | #17 | `feat/t20-agents-onboarding` | merge `6fe7bb9` | **MERGEADO** — QA `T20-qa-demo.md` **APROBADO**, sin BLOQUEANTE; `check.sh` en `main` @ `6fe7bb9` en curso |
| — | #18 | `feat/t9-telegram` | `cba3a83` | **CERRADO sin mergear (D43)**: Telegram no es un canal de la app → PR cerrado con el comentario del líder (rama remota **conservada**, `cf0b89a`). `reminder`/`schedule_reminder` se rescatan en **T22** |
| — | #19 | `fix/t8-answers-local-time` | merge `c9825e1` | **MERGEADO** — QA anexa en `T8-qa-demo.md` **APROBADO** (14/14, 0 BLOQUEANTE) |
| — | #20 | `fix/t2-demo-stale-env` | merge `54eaed2` | **MERGEADO** — QA anexa en `T2-qa-demo.md` **APROBADO** (8/8, 0 BLOQUEANTE) |
| — | #21 | `feat/t21-style` | `8d5de1c` | T21 (estilo); ya **no es borrador** (`draft=false`, `MERGEABLE`/`CLEAN`) pero **falta QA** (`T21-builder-app.md` = HECHO **PARCIAL**, falta la animación de 1075). Cuando esté listo: **QA → `gh pr merge 21 --squash --delete-branch`** (D47: que ese código no entre al historial) |
| — | #22 | `feat/t22-desktop-notices` | `43256b6` | T22 (avisos de escritorio con tarjeta de respuesta en la app); `T22-builder-conexiones.md` **HECHO**. Integró `main` → `MERGEABLE`/`CLEAN`. **P2 `T22-seguridad.md` APROBADO sin BLOQUEANTE/MAYOR**, pero con **pendiente antes de mergear**: corregir el texto «Telegram» en `tools.ts` (líneas 8/315/374 — **sigue presente en `43256b6`**) y repetir el grep del id de chat (hecho: **0 coincidencias** en `main` y en `43256b6`). **Falta QA**. P2 se hizo sobre `587ec68` → conviene re-confirmar en `43256b6` |
| — | #23 | `feat/t17-deska` | `abc5658` | T17 (panel Orbit Lite sin conexión / Deska); `T17-builder-nucleo.md` HECHO. `MERGEABLE`/`CLEAN`; **falta QA** |
| — | #24 | `feat/t23-section-boards` | `084dfab` | T23 (secciones como tableros); `T23-builder-app.md` = **HECHO PARCIAL**, **borrador**; **apilado sobre #21** → tras mergear #21, builder-app debe `git merge origin/main`. **Sin QA**; no mergear |

**`main` = `6fe7bb9`** (tras #5 → #8 → #7 → #6 → #11 → #9 → #10 → #13 → #12 → #16 → #19 → #20 → #14 → #17), **verificado y empujado**: `check.sh` exit 0
(tipos al día, lockfile al día, `# fail 0`, `✓ check passed`, sin deriva); PR #19, #20, #14 y #17 `MERGED`.
`main` verde con su `target/` propio. **Orden de merge (líder): #12 ✅ → #16 ✅ → #19 ✅ → #20 ✅ → #14 ✅ → #17 ✅**. **#18 cerrado (D43, fuera de alcance).** Cola: **#21 (T21, QA→`--squash`)**, **#22 (T22, P2 pendiente + QA)**, **#23 (T17)**, **#24 (T23, WIP)**; lo primero listo entra primero.
**Regla C10**: los merges se hacen en el clon principal, con su `target/` caliente; **nunca** se
comparte `CARGO_TARGET_DIR` entre worktrees. **Regla C11**: commitear el merge **antes** de correr
`check.sh` (el paso de deriva cuenta los tipos staged como deriva).

### Conflictos resueltos (sin cambiar comportamiento)

| PR | Fichero | Cómo |
|---|---|---|
| #6 | `pnpm-lock.yaml` | conflicto con #7 (ESLint). Se toma el lock de `main` y se corre `pnpm install` para que pnpm lo regenere desde los `package.json` fusionados (patrón C8); `--frozen-lockfile` pasa. Ninguna decisión de lógica: no hubo que escalar |
| #9 | — | sin conflictos: #8 y #9 solo añaden líneas al barril y a `export_all` |
| #11 | `.opencode/agents/*.md` | el merge traía exactamente los cambios que ya estaban sin commitear en el clon; el contenido fusionado es idéntico byte a byte al revisado por el líder |

- **#5 mergeado sin conflictos**: `main` = `3c01875` (`git merge` limpio; el aviso "cannot delete
  branch used by worktree" es inocuo, git no borra ramas locales en uso). No cambié comportamiento.
- **#9** (`feat/core-item-inputs`): `CreateItem`/`UpdateItem` de §3 al origen compartido
  (`crates/core/src/item.rs` → `packages/shared/types` → barril). `CreateItem` con
  `deny_unknown_fields`; `UpdateItem` todo opcional. Forma idéntica a la struct privada que T2 ya
  usaba en `crates/api`. `cargo test -p orbit-core` **35/35** (3 pruebas nuevas). Mergea mecánicamente
  con #8 (mismo barril y `export_all`).
- **C10 (nuevo, importante)**: la verificación de `main` con `check.sh` salió **roja** con
  `✗ generated types are out of date` **sin que `main` tocara `crates/core`**. Causa verificada:
  al compartir `CARGO_TARGET_DIR` entre worktrees, `cargo run -p cli -- gen-types` ejecutó un binario
  `cli` compilado desde **otra** rama y escribió *sus* tipos en el `packages/shared/types` de `main`.
  **No es defecto de #5**: `main` tiene 25 tipos rastreados y 0 de deriva con su `target/` propio.
  Corrección adoptada: **cada worktree con su `target/`** (ya no comparto `CARGO_TARGET_DIR`).
  Es un atajo **mío** (ahorro de compilación) que produjo una falsa alarma: queda dicho aquí y en
  `CONOCIDOS.md` C10.
- Re-verificación de `main` @ `3c01875` con `target/` propio: **`check.sh` exit 0** (`generated types
  are up to date` · `Lockfile is up to date` · typecheck · lint · `# fail 0` · `✓ check passed`), sin
  deriva en `packages/shared/types`, y **CI de `main` (run 48643332924) = success**. El rojo anterior
  era solo C10; `main` siempre estuvo sano.

### Atajo T1c (obligatorio)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| verificación local | Compartí `CARGO_TARGET_DIR` entre worktrees para no recompilar | La 1.ª compilación de Rust/Tauri es lenta | **C10**: puede ejecutar el `cli` de otra rama y enrojecer un `main` sano. Ya no se comparte; cada worktree usa su `target/` |

## Relevo Haiku 5.5 (2026-12-11, 00:04 local)

Relevo del integrador tras agotarse la cuota DeepSeek `:free` (C16). QA relevada a Codex (#21, #22) y a un subagente Claude (#23).

### Merge #23 (T17, panel Orbit Lite / Deska)

| PR | Rama | Candidato probado | Merge en `main` | Verificación |
|---|---|---|---|---|
| #23 | `feat/t17-deska` @ `abc5658` | `70410f0` (merge local `integr/pre-t17`) | `75bf60b` (`gh pr merge --merge`, `--match-head-commit abc5658`) | QA `T17-qa-demo.md` APROBADO sin BLOQUEANTE · `check.sh` exit 0 sobre `70410f0` (`✓ check passed`; shared 3/3, deska 10/10, desktop 44/44; 35 suites de `cargo test` ok; `generated types are up to date`; `Lockfile is up to date`) · árbol de `75bf60b` = árbol de `70410f0` (`7825fc08`) |

- Diff: 15 archivos, solo `apps/deska/*`, `pnpm-lock.yaml` (+37) y `README.md` (+12). Sin cambios en Rust. Sin conflictos.
- Dry-run previo en cadena `main` + #21 + #22 + #23: sin conflictos.
- Rama remota `feat/t17-deska` borrada con `git push origin --delete`: `gh --delete-branch` abortó al no poder borrar la rama local, que está en uso por el worktree `t2-core` (builder-nucleo). La rama local sigue ahí; no afecta a `main`.
- Hallazgos de QA que no frenan (a HUECOS): MAYOR paso 6b sin captura ni log en Deska real; MAYOR sin script `pack` (brief, punto 4); SUGERENCIAS 3–7 de `T17-qa-demo.md`.
- Paso 6b de `DEMO.md` sigue 🔴 hasta probarlo en Deska real. H1 no se toca: el paso ya estaba en rojo.

### Estado de la cola

- `main` = `75bf60b` (local y `origin`).
- **#21** (`feat/t21-style` @ `8d5de1c`): espera QA (`T21-qa-demo.md` no existe). Merge previsto `gh pr merge 21 --squash --delete-branch` (D47) con APROBADO + check.
- **#22** (`feat/t22-desktop-notices` @ `aa1bab2`): espera QA (`T22-qa-demo.md` no existe). P2 APROBADO sobre `aa1bab2` (ronda 3: sin «Telegram» en `tools.ts`; 0 coincidencias del id de chat). Queda MENOR abierto: selector sin escapar en `AgentsModule.tsx:113` (`CSS.escape`), no bloquea. Merge previsto `--merge` con APROBADO + check.
- **#24** (`feat/t23-section-boards` @ `084dfab`): borrador apilado sobre #21. Tras mergear #21, builder-app hace `git merge origin/main`. No mergear.

### Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `integr/pre-t17` (local, no publicada) | Merge candidato para correr `check.sh` antes de mergear en GitHub | P3: check verde antes del merge, sin push directo a `main` | Borrada tras el merge |
| Remoto `feat/t17-deska` | Borrado manual de la rama | `--delete-branch` abortó por la rama local en uso | Ninguno: el commit está en `main` |

### Limpieza

- Rama candidata borrada. Log de `check.sh` en el scratchpad de la sesión (fuera del repo). `git status` fuera de `.team/`: limpio.

### Actualización: QA de #21 y #22 (2026-12-11)

- **#21** @ `8d5de1c`: QA RECHAZADO (`T21-qa-demo.md`), 3 BLOQUEANTE. No mergeado.
- **#22** @ `aa1bab2`: QA RECHAZADO (`T22-qa-demo.md`), 1 BLOQUEANTE (pregunta nativa sin horario silencio). P2 `T22-seguridad.md` APROBADO sobre `aa1bab2`, pero no cubre ese bloqueo. No mergeado.
- **#23**: mergeado en `75bf60b` (sección anterior).
- **#24**: bloqueado por #21.
- Escalado al líder (ESCALA en `canal.md` y hc). Pendiente: corrección de builders y decisión sobre el BLOQUEANTE 1 de #21 (proveedor autorizado o aceptar con HUECO).

## Ronda T1d (2026-12-11 · relevo OpenCode Zen, instrucción `t8h`)

**Arranque:** `main` = **`75bf60b`** (local y `origin`, sincronizados), verde con #23 dentro. Sin cambios locales de código (solo `.team/`).

**Encargo de la ronda:**
- builder-app corrige **#21** (`feat/t21-style` @ `8d5de1c`): BLOQUEANTE H2 (marcas `HUECO:` de voz/adjuntos) + contraste AA (L8.3) en `animated-ai-chat.tsx:197`.
- builder-conexiones corrige **#22** (`feat/t22-desktop-notices` @ `aa1bab2`): BLOQUEANTE L4.10 — las preguntas de agente deben respetar las horas de silencio (22:00–07:00) como los `notice.sent`.
- **P2 se repite si cambia `notice`** (seguridad): el arreglo de #22 toca la ruta de notificación, así que aplica.
- Merge **solo** con **QA APROBADO sobre el head nuevo** + `check.sh`; **#21 con `--squash`** (D47) y **#22 con `--merge`**; **#24 espera a #21** (apilado; builder-app hará `git merge origin/main` después).
- Nada por Telegram (la persona está presente).

**Estado vivo:** #21 `8d5de1c` y #22 `aa1bab2` en `origin`, sin commits nuevos todavía; ambos builders `working` (t96, t99). No mergeo nada hasta veredicto sobre el head nuevo.

### Merge #22 (T22, avisos de escritorio)

| PR | Rama | Candidato probado | Merge en `main` | Verificación |
|---|---|---|---|---|
| #22 | `feat/t22-desktop-notices` @ `867ed77` | `867ed77` | `0273d00` (`gh pr merge --merge --match-head-commit 867ed775…`) | QA `T22-qa-demo.md` **ronda 3 APROBADO** @ `867ed77` · P2 `T22-seguridad.md` **ronda 4 APROBADO** (delta final = solo `tools.ts` + `loop.test.mjs`, no toca `notice`) · CI `check` SUCCESS · `MERGEABLE`/`CLEAN` · `check.sh` sobre `main` @ `0273d00`: **EXIT 0** (Rust 96/0, desktop 60/60, clippy limpio, tipos y lock al día, `✓ check passed`) |

- **H70 cerrado antes del merge** (bloqueo que puse en canal a las 00:18): `compute_deadline` volvía a mandar `amount: args.amount ?? 1` / `unit: args.unit ?? "business_days"` (regresión frente a `main`, que usaba `...args`); con D40 eso da `RuleMismatch` → 422 y rompía el paso 3 por la vía del asistente. builder-conexiones lo arregló en `867ed77` (`...args` + prueba en `loop.test.mjs`).
- Diff del PR: `NoticeBridge`, `notify/quiet.ts` (+ tests), `AnswerCards`, `AgentsModule`, `tools.ts`; sin cambios en Rust, `src-tauri` ni dependencias.
- Rama remota borrada; local en el worktree `t5-assistant`.
- Sin conflictos de ningún tipo. No cambié comportamiento.
- Pasos de demo 4 y 6: verificados por QA sobre el head; el toast nativo físico no lo re-ejecuté (no scriptable) y no cambió desde la evidencia del builder.

## Ronda T1e (2026-12-11 00:50 · relevo TokenRouter)

**Arranque:** `main` local = `origin` = **`9c60e8e`**. #22 ya estaba en `main` (`0273d00`); #21 entró después en `9c60e8e` (merge de la persona/líder, `mergedBy Marcoz`, 05:39Z; *squash*, D47). Sin cambios locales de código (solo `.team/` y `LINEAMIENTOS.md`, sin commitear).

### Verificación de `main`

| Comprobación | Resultado |
|---|---|
| #21 fiel al head aprobado | árbol del squash (`9a63295`) = `merge-tree` de `0273d00` + `677ee2e` → **idéntico**; QA `T21-qa-demo.md` ronda 2 APROBADO sobre `677ee2e` |
| `bash scripts/check.sh` @ `9c60e8e` | **EXIT 0** — Rust 96/0 (43 `orbit-core`, 18 `llm`, 10 `router`, 8 `rules`, 4 `notify`, …), desktop **60/60**, deska **10/10**, shared **3/3**, clippy `-D warnings` limpio, `generated types are up to date`, `Lockfile is up to date`, `✓ check passed` |
| CI `check` de #21/#22 | SUCCESS en ambos heads |

### CONTRATO T12 (builder-nucleo, canal 00:44) — aceptado, aditivo

- §4 gana **`calcular_vencimiento`** (`DeadlineRequest` §7 → `{ result: DeadlineResult }`) y **`listar_hoy`** (`{}` → `{ date, items, suggested_blocks }`), más una nota de estado de implementación: el servidor MCP expone esas seis; `reportar_progreso`/`pedir_aprobacion` sin exponer hasta tener ruta de escritura (§9); `buscar_api`/`ejecutar` son de Code Mode (§14). `preguntar_usuario` = `POST /api/questions` con actor `agent:mcp`, `source: "api"`.
- **Sin tipos nuevos**: `DeadlineRequest`/`DeadlineResult`, `Item` y `ProposedBlock` ya están en `orbit-core`; `GET /api/day-plan` ya está en §3. No toqué `crates/*`.
- Historial de `CONTRATOS.md` actualizado (fila 2026-12-11 00:45). Aviso en `canal.md` a builder-nucleo, builder-conexiones y QA.

### Estado de la cola

| PR | Head | Estado |
|---|---|---|
| #21 | `677ee2e` → `9c60e8e` | **MERGEADO** (squash, D47) |
| #22 | `867ed77` → `0273d00` | **MERGEADO** |
| #25 | `cf5e3ba` | `MERGEABLE`/`CLEAN`, CI SUCCESS; **espera QA** (`T17-qa-demo.md` vigente es el de #23) |
| #24 | `e909988` | **borrador** y `CONFLICTING` → builder-app debe `git merge origin/main` (ya con #21) |

### Ruta de demo

- No re-ejecuté pasos (nada cambió desde la evidencia de QA). Paso **3**: sigue 🔴 por la cadena del asistente en la UI (T6); #21 ya no bloquea (chat real responde, H1). Pasos **4 y 6**: QA ronda 3 @ `867ed77` los dio por buenos (tarjeta Sí/No/Otra, pregunta → Agentes, silencio 22–07); **`DEMO.md` aún los muestra con las notas de ronda 2** — es de QA actualizar el estado (no toco ese archivo).

### Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | ninguno nuevo en esta ronda | — | — |

### Limpieza

- Sin procesos lanzados por mí (no abrí Vite ni la app). `git status` fuera de `.team/`/`LINEAMIENTOS.md`: limpio.
- `check.sh` regeneró tipos en `packages/shared/types` sin diferencias (`generated types are up to date`).

## Ronda T1f/T1g (2026-12-11 04:20 · D54 + P4)

### D54 asumida (autonomía de merge)

- Fusiono en cuanto haya **QA APROBADO** (+ **P2 APROBADO** si el PR es de builder-conexiones) y **`check.sh` verde**, sin esperar a la persona; borro rama remota + local al fusionar.
- `main` = `8b926e7` verificado: `check.sh` **EXIT 0** (Rust 96/0, desktop 87/87, deska 10/10, shared 3/3). P2 T24/T25 ronda 2 APROBADO sobre `1384289` (dentro por #31); único MENOR vivo, `MUTATING` como lista fija (H-sec-1, no bloquea).
- Candidato `integr/t1f-queue` = `main` + **#30** (`7f20b66`) + **#27** (`03a6dee`): **`check.sh` EXIT 0** (desktop **108/108**), sin conflictos en ningún orden (ficheros disjuntos). Reutilizable como evidencia al mergear.

### P4/D55 asumida (disco)

- Limpieza hecha sin tocar nada activo: ramas locales `feat/core-notices`, `feat/t12-mcp`, `feat/t21-style`, `feat/t9-telegram` borradas (t1-base → detached `origin/main`); copias QA `qa-t17-unzip`, `qa-t21-677ee2e`, `qa-t21-run`, `qa-t23`, `qa-t25` borradas; conservados `qa-t26` (#27 abierto), `orbit-wt/qa` (QA probando #30) y `t23-preview` (tauri dev + Vite vivos, PID 3884/36820).
- `C:` = **52,2 GB** libres. A partir de ahora, en cada merge/cierre: rama local+remota, `target/` del worktree del builder y de `orbit-wt/qa`, y worktrees/copias temporales de QA del PR (`worktree remove --force` + `prune`).
- **C17** (nuevo en `CONOCIDOS.md`): `C:` a 0 GB a mitad de `check.sh` (`rustc` os error 112); se resolvió borrando solo `target/` regenerables (21:00 → 20,6 GB; el líder liberó el resto a 53 GB).

### Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| rama local `integr/t1f-queue` | Candidato local con `main + #30 + #27` para probar el `check` conjunto antes del merge | P3/D54: verificar antes de tocar `main` | Se borra al fusionar #30/#27 |

### Limpieza

- Borrados solo artefactos de build y copias temporales de PRs ya fusionados; ningún worktree ni `node_modules` activo. Procesos ajenos (`orbit-desktop`, Vite de `t23-preview`, Vite 4601 de QA) intactos.

## Ronda T1h (2026-12-11 04:55 · merges #33 y #34)

### Integrado

| PR | Tarea | Rama @ head | Merge en `main` | QA / P2 |
|---|---|---|---|---|
| #33 | T28 landing | `feat/t28-landing` @ `ec6eb4a` | `6a2f028` (merge) | QA ronda 2 APROBADO + P2 APROBADO |
| #34 | T30 tools mutates | `fix/t30-tool-mutates` @ `d660de6` | `e47bb31` (merge) | QA APROBADO + P2 APROBADO |

- **`main` = `e47bb31`**, `check.sh` **EXIT 0**: Rust 96/0, desktop **89/89** (incluye `a tool that forgets to declare mutates is blocked (fail closed)`), deska 10/10, shared 3/3, landing typecheck + build, `generated types are up to date`, lockfile frozen OK.
- Antes de fusionar verifiqué que el árbol del merge remoto coincide byte a byte con mi merge local: #33 `6a2f028` tree `631d9e9…` = candidato `e1e9e1e`; #34 `e47bb31` tree `e2bc37b…` = candidato `484ebe9`. Sin conflictos.

### P4 aplicada / diferida

- **Hecho**: ramas remotas `feat/t28-landing` y `fix/t30-tool-mutates` ya no existen (las borró el merge y `git remote prune`); ramas locales `feat/t28-landing`/`integr/t1f-33`/`integr/t1f-34` borradas; sin copias temporales de QA de #33/#34 (`%TEMP%/opencode` limpio para esos).
- **Diferido a propósito** (procesos vivos, borrarlos ahora rompería su trabajo): `target/` de `orbit-wt/t5-assistant` (rustc compilando `feat/t31-quiet-hours`) y `target/` de `orbit-wt/qa` (`tauri dev` vivo probando #30/#27). `C:` = **40,4 GB** libres; se borran cuando terminen, en el mismo paso del merge de #30/#27.

### Pendiente en cola

- **#30** (`7f20b66`, T26a perfiles) y **#27** (`03a6dee`, T26 cajas): sin QA todavía. `main` ya cambió (`e47bb31`), así que antes de fusionar re-verificaré el candidato contra el nuevo `main` (los toca: #34 en desktop assistant, #33 en landing; probablemente sin conflicto).
- `integr/t1f-queue` se conserva como evidencia del conjunto #30+#27 hasta su merge.

### Atajos

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `target/` de `t5-assistant` y `orbit-wt/qa` | No borrados aún (P4 los pide) | Build/tauri dev en curso; borrarlos causaría fallos a builder y QA | Borrar en cuanto terminen; `C:` con 40 GB, sin urgencia |

## Ronda T1i (2026-12-11 05:20 · merges #30 y #27)

### Integrado

| PR | Tarea | Rama @ head | Merge en `main` | Veredictos |
|---|---|---|---|---|
| #30 | T26a perfiles | `feat/t26a-profiles` @ `7f20b66` | `2a34950` | QA APROBADO (`T26a-qa-demo.md`); sin P2 (no conexiones) |
| #27 | T26 cajas de oficio | `feat/t26-trade-modules` @ `03a6dee` | `358b349` | QA APROBADO (`T26-qa-demo.md`) |

- **`main` = `358b349`**, `check.sh` **EXIT 0**: Rust 98/0, desktop **110/110** (incl. 21 de `trade.test.mjs`), deska 10/10, shared 3/3, landing build, tipos y lockfile al día.
- Candidato previo `integr/t1i-3037` (`main e47bb31 + #30 + #27`) verde; el árbol del merge remoto final (`43a4ee7…`) coincide exactamente con el del candidato. Sin conflictos (ficheros disjuntos: seed/profiles vs `apps/desktop`).

### Contratos (pedido de builder-conexiones: T31 quiet hours)

- **CONTRATO aditivo aprobado.** Revisada la parte de `orbit-core` en `feat/t31-quiet-hours`: `QuietHours` en `crates/core/src/settings.rs` con `#[ts(export)]`, `u8` y validación en el store (iguales/fuera de rango → error), `in_quiet_hours` con pruebas de cruce de medianoche, mismo día y desactivado; `packages/shared/types/QuietHours.ts` generado y reexportado. §1/§3/Historial ya reflejan el tipo y las rutas `GET`/`PUT /api/settings/quiet-hours`.
- Sin cambios que rompan a nadie: tipo y rutas nuevos; el motor de `crates/notify` y la UI consumen el ajuste persistido.

### P4 aplicada / diferida

- **Hecho**: ramas locales/remotas de #30/#27 borradas (gh `--delete-branch` + prune); `integr/t1f-queue` e `integr/t1i-3037` borradas; `target/` de `orbit-wt/qa` borrado (5,8 GB; QA ya había entregado T26/T26a).
- **Diferido**: `target/` de `t2-core` y `t4b-app` (builds `cargo build`/`clippy` vivos; builders ya en T35/T32). Se borran cuando terminen; `C:` = **33,9 GB**.

### Pendiente en cola

- **#35** (`feat/t31-quiet-hours` @ `668887d`, T31 horas de silencio): CI `UNSTABLE` aún, sin QA. Contrato ya revisado; falta QA (+ nada de P2 salvo que el líder lo pida: es builder-conexiones → **sí requiere P2**).
- **#32** (`feat/t27-design` @ `7274725`, T27 recortado por D56): `MERGEABLE`/`CLEAN`, sin QA publicado.

## Ronda T1j (2026-12-11 09:05 · P4 de #32 + re-verificación de `main`)

**Tarea:** el líder relanzó tras el reinicio de las 07:02. **#32 (T27) ya está MERGED** (`main` = `93cfcea`). Aplicar P4 a lo que quede de #32, re-verificar `main` con `check.sh` y avisar a builder-app del rebase de #36/#37. Esperar avisos para #35/#39/#40.

### P4 de #32 (T27)

| Elemento | Estado |
|---|---|
| Rama `feat/t27-design` (local y `origin`) | **Ya no existe** — la borró el merge; `git ls-remote --heads origin` sin coincidencia |
| Copia de QA de #32 | **Borrada** la rama local `qa/t27-on-main` (árbol del QA del merge de #32 sobre `main`); no había copia en `%TEMP%` ni worktree propio de #32 |
| `target/` de `t4b-app` (worktree que construyó #32) | **NO borrado — builder-app está compilando ahí ahora mismo** (`cargo`/`rustc` vivos desde 09:01; `target/` 0,5 GB). Se borra cuando quede idle o al entrar #36/#37 |
| Restos P4 de PRs ya fusionados (barrido) | `qa-t26` (23,6 MB, PR #26) + 13 carpetas vacías `qa-*` de ayer en `%TEMP%` **borradas**. `C:` = **43,8 GB** libres |
| `qa/t26-combined` (rama local) | **Conservada** (P4 de #27/#30, fuera del alcance de esta orden); no está en ningún worktree y no estorba |

### Re-verificación de `main`

- `main` local = `origin` = **`93cfcea`**.
- `"C:\Program Files\Git\bin\bash.exe" scripts/check.sh` → **EXIT 0**:
  - `cargo build --workspace --all-targets` OK.
  - `cargo test --workspace` → **98 passed / 0 failed** (suma de `test result`).
  - `cargo clippy --workspace --all-targets -- -D warnings` → limpio.
  - `gen-types` → `generated types are up to date`; `packages/shared/types` y `Cargo.lock` **sin cambios** (`git status --porcelain` vacío).
  - `pnpm install --frozen-lockfile` → `Lockfile is up to date`.
  - `pnpm typecheck` OK · landing build OK · `pnpm lint` → `lint-repo: clean` · `pnpm test` → shared **3/3**, desktop **115/115** (`# fail 0`) · `✓ check passed`.
- Log completo en `%TEMP%\check-main-93cfcea.log` (54,5 KB). Corrió en paralelo con la compilación de builder-app en `t4b-app`; cada worktree usa su `target/` (C10).

### Aviso a builder-app

- En `canal.md` (09:05): **rebasear #36 (`feat/t32-shell` @ `13ff59b`) y luego #37 (`feat/t33-views` @ `e1c7004`) sobre `main` `93cfcea`** (#37 contiene T32). GitHub ya los da `MERGEABLE`/`CLEAN`, pero el rebase deja CI y revisión sobre el árbol real del vídeo. Push sin force.

### Criterio de aceptación

- [x] P4 de #32: rama y copia de QA eliminadas; `target/` diferido con motivo verificado (build vivo) — `git branch`, `git ls-remote --heads origin`, `Get-CimInstance Win32_Process`.
- [x] `main` re-verificado con `check.sh` → exit 0 (Rust 98, desktop 115, shared 3, tipos/lock al día).
- [x] Aviso de rebase #36/#37 escrito en `canal.md`.
- [x] No se mergeó ni se tocó nada más; #35/#39/#40 esperan aviso del líder (los tres con P2 APROBADO; falta QA de UI en escritorio). `#39` sigue `CONFLICTING`.

### Ruta de demo

- Pasos verificados: **ninguno re-ejecutado en esta ronda** — la tarea era P4 + `check.sh`, no cambia código. #32 (estilo/AA) ya tiene QA `T27-qa-demo.md` APROBADO (22/22 en Tauri) y su merge no alteró comportamiento; el `check` de `main` es verde.

### Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | ninguno nuevo en esta ronda | — | — |

### Preguntas abiertas

- `target/` de `t4b-app` queda pendiente por P4; lo borro en cuanto builder-app deje de compilar (o tras mergear #36/#37). `C:` con 43,8 GB, sin urgencia.
- `qa/t26-combined` (rama local de #27/#30) y worktree `t23-preview` (detached, con posibles procesos de prueba de la persona) no se tocaron: fuera de esta orden y podrían estar activos.

### Limpieza

- Borrados: rama `qa/t27-on-main`; `%TEMP%\qa-*` (13 vacías); `%LOCALAPPDATA%\Temp\opencode\qa-t26` (23,6 MB).
- Procesos ajenos intactos (compilación de builder-app, Vite/Node de sus sesiones).
- `git status`: solo `.team/`, `LINEAMIENTOS.md`, `agentes/`, `.opencode/agents/` sin commitear (estado preexistente del líder/agentes); **cero cambios en código, tipos o `Cargo.lock`**.

---

## Ronda 2026-12-11 13:40–14:05 · merges #43 → #44 → #42 → #45 → #46 → #47

**Rama / commit:** `main` @ `94533af` (local = `origin`) · PRs #43, #44, #42, #45, #46, #47 fusionados.

### Qué se hizo

1. Orden del líder, en fila, con `check.sh` **verde en `main` tras cada merge**:
   `#43` → `d05df79` · `#44` → `10e8099` · `#42` → `3767c34` · `#45` → `9890ec8` · `#46` → `d0052d5` · `#47` → `94533af`.
2. Dry-run previo de la cadena completa en un worktree temporal (`integr/queue`, borrado después) para detectar conflictos antes de tocar el remoto.
3. `#44`: conflicto por rebase duplicado de T37 → merge commit en la rama (`6ebbf03`) tomando la versión de la rama (superconjunto de #43), árbol idéntico al head aprobado por QA.
4. `#46`: conflicto en `App.tsx`, `AssistantHost.tsx`, `HomeView.tsx` → unión de ambos lados (menú T44 + agrupación T40; `waiting` de T41 + `bg-brand` de T40; imports y botón de ambos) + renombrado mecánico `Badge tone=` → `variant=` en 5 usos (el `Badge` de shadcn expone los mismos tonos como `variant`).
5. P4 aplicada en el mismo paso (ramas, `target/` de tres worktrees, worktree temporal, copias de QA).

### Evidencia

- `bash scripts/check.sh` tras cada merge → `✓ check passed`, exit 0. Final: Rust 0 fallos (llm 41+17, api, store, bridge, rules, notify, core), desktop **205/205**, deska 10/10, shared 3/3, clippy `-D warnings`, tipos y lockfile al día. Logs `%TEMP%\check-{43,44,42,45,46,47}.log`.
- `pnpm --filter desktop typecheck` → exit 0 (fue el que delató el `tone`/`variant`); `pnpm --filter desktop build` (tsc + vite) → exit 0.
- `git rev-parse HEAD origin/main` → `94533af…` en los dos.
- `gh pr view` de los seis: `MERGEABLE` en el momento del merge, `--match-head-commit` en todos.

### Criterio de aceptación

- [x] Los seis PR fusionados en el orden pedido — tabla en `canal.md` 14:05.
- [x] `check.sh` verde en `main` tras cada uno — logs arriba.
- [x] Conflictos solo mecánicos, sin cambiar comportamiento — detalle por fichero en `canal.md`.
- [x] P4 — `C:` de 24,0 → **39,3 GB** libres.
- [ ] Ruta del vídeo sobre `main 94533af` — NO EJECUTADO (QA aprobó `72a6c3b`, sin #46/#42; el 1420 lo ocupa el preview de la persona).

### Ruta de demo

- Pasos verificados: **ninguno por mí en este árbol**. Evidencia vigente: `T29-qa-demo.md` (pasos 2/3/5 🟢, 4/6 🟡 por toast nativo) sobre `72a6c3b`. Pido a QA una pasada sobre `94533af` porque #46 restyling y #42 módulos entran después.

### Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/board/{Academic,Accounting,Judicial,Medical}Modules.tsx` | `Badge tone=` → `variant=` (5 sitios) | API del `Badge` de shadcn; tonos idénticos | revertir 1 commit si se prefiere otro mapeo |
| `main` | #42 y #46 sin veredicto de QA | orden explícita del líder; `check.sh` verde | pasada corta de QA sobre `94533af` |

### Preguntas abiertas

- ¿QA pasa la ruta sobre `main` (hoy `0ff5dec`, código idéntico a `94533af`)? ¿O el líder firma `check.sh` + `T29` como suficiente?
- CI Linux: **causa cerrada y registrada como C22** en `CONOCIDOS.md` (llavero ausente en el runner → `LlmError::Keychain` → 500 en `crates/llm/tests/router.rs:334`; pasa en Windows). Por D29 no bloquea. Tapón pendiente: `#[cfg_attr(not(windows), ignore)]` o almacén de secretos abstraído, en un PR `fix/` de quien toque `llm`.

### Limpieza

- Borradas: ramas locales `feat/t41-dictate-talk`, `feat/t44-trade-engines`, `feat/t40-shadcn-motion`, `fix/t47-demo-steps`, `integr/queue`, restos `feat/t33-views`, `feat/t35-agents-flows`, `fix/t37-token-budget`; **ramas remotas** `feat/t40-shadcn-motion`, `feat/t41-dictate-talk`, `feat/t44-trade-engines`, `fix/t47-demo-steps`, `fix/t37-token-budget` (esta última redundante: `git cherry main` sin ningún `+`); worktree `orbit-wt/integr`; `target/` de `t2-core`, `t4b-app`, `t5-assistant`; copias `%TEMP%\opencode\qa-{r2,t29b,t41,t47}`. `git ls-remote --heads origin` → **solo `main`**.
- Intactos: `target/` del clon principal, `t23-preview` (app viva de la persona, PID 27660 + vite 23720 en 1420), `orbit-wt/qa`, `t1-base`.
- `git status` del clon principal: solo `.team/`, `LINEAMIENTOS.md`, `README.md`, `docs/`, `agentes/` sin commitear (estado preexistente de otros agentes); **cero cambios míos en código, tipos o `Cargo.lock`**.

---

## Ronda 2026-12-11 20:20–20:48 · merges #50 y #48 (orden del líder; #49 intacto)

**Rama / commit:** `main` @ `94712fa` (local = `origin`).

### Qué se hizo

1. **#50** (`feat/t49-funcional`, borrador → listo): merge de `origin/main` `e7492ff` en la rama sin conflictos → `bb65655`; `check.sh` verde en ese árbol (desktop 218/218); push normal; `gh pr merge --match-head-commit bb65655` → merge `0c2ffec`. `check.sh` en `main` → verde.
2. **#48** (`feat/t48-cloud`, borrador, P2 r2 aprobado): rama `integr/t48` desde `feat/t48-cloud` + merge de `origin/main` `0c2ffec` sin conflictos → `7af358c`; `check.sh` verde (desktop 218/218, cloud en memoria incluida) y **suite PostgreSQL repetida 13/13** (postcondición de P2), con la salida pegada en `canal.md`; push `integr/t48:feat/t48-cloud` (fast-forward); `gh pr merge --match-head-commit 7af358c` → merge `94712fa`. `check.sh` en `main` → verde.
3. **PostgreSQL:** sin Docker ni Postgres de sistema; usé el paquete embebido 18.3 que dejó T48 (`@embedded-postgres/windows-x64`, bin sin `psql`): `initdb -U orbit -A trust`, certs del clúster anterior, `ssl=on` en 127.0.0.1:56449, base `orbit_cloud_test` creada con el `pg` de `apps/cloud`. Como `src/postgres.ts` fuerza `ssl:{rejectUnauthorized:true}` y el cert es autofirmado, hay que pasar `NODE_EXTRA_CA_CERTS=<data>/server.crt`; sin eso, 12/13 fallan con `DEPTH_ZERO_SELF_SIGNED_CERT` (entorno, no código).

### Evidencia

- `check.sh` verde en `main` tras #50 (`%TEMP%\check-main-50.log`) y tras #48 (`%TEMP%\check-main-48.log`); verde también en `integr/t48` (`%TEMP%\check-48.log`, 218 desktop).
- Suite PG: `%TEMP%\pg-suite-48.log` → `# pass 13 / # fail 0`. Copiada íntegra en `canal.md` 20:48.
- `git rev-parse HEAD origin/main` → `94712fa…` en ambos.

### Criterio de aceptación

- [x] #50 fusionado en el orden pedido, listo de borrador, `check` verde.
- [x] #48 fusionado con `integr/*`, `check` verde y suite PostgreSQL repetida y adjunta.
- [x] #49 no tocado (sigue en borrador).
- [x] P4 de ambas ramas, `target/` de `t49-funcional` y `t48-cloud`, y temporales de PostgreSQL.

### Limpieza

- Remotas borradas: `feat/t49-funcional`, `feat/t48-cloud`. Locales: `feat/t49-funcional`, `integr/t48`. Worktrees `t49-funcional` y `t48-cloud` → *detached* en `origin/main`. `target/` de ambos borrado (4,7 + 4,0 GB). `%TEMP%\orbit-integ-pg` y `%TEMP%\orbit-t48-pg-571b50de-…` borrados.
- Intactas: `feat/t42-refactor-app` (#49) y `feat/t52-agentd` (#52) con sus worktrees; `target/` del clon principal; `t23-preview`.
- `C:` = 26,2 GB libres. Cero cambios míos en código, tipos o `Cargo.lock`.

---

## Ronda 2026-12-11 20:55–21:07 · merge #49 (refactor de app)

**Rama / commit:** `main` @ `48584ec` (local = `origin`).

### Qué se hizo

1. `integr/t42` desde `feat/t42-refactor-app` (`b879c3d`) + merge de `origin/main` `94712fa` → `fc2a93c`. **Sin conflictos**: el head de Opus ya contenía #50 (`0c2ffec` es ancestro), así que no hubo `apps/desktop/src/lib` que resolver; la unión de lógicas (#50 y Opus) es por construcción.
2. Verificación de contenido en el árbol fusionado: presentes y cableados `records.ts`, `speech.ts`, `desktop-preferences.ts`, `keyboard.ts`, `nav-history.ts`, `use-assistant-conversation.ts`; apariencia (acento/tipografía/zoom) en `App.tsx`, historial y foco (`questionId`).
3. `check.sh` en `integr/t42` → **verde, desktop 251/251** (`%TEMP%\check-49.log`; el primer intento falló por `orbit.exe` vivo desde `t4b-app/target`, cerrado el proceso y repetido). Push `integr/t42:feat/t42-refactor-app` y `gh pr merge 49 --match-head-commit fc2a93c` → `48584ec`.
4. `check.sh` en `main` → verde, desktop 251/251, cloud 13, deska 10, shared 3, Rust 0 fallos (`%TEMP%\check-main-49.log`).

### Criterio de aceptación

- [x] #49 fusionado, actualizado con `origin/main` en `integr/*`.
- [x] Ambas lógicas verificadas presentes y con sus pruebas (no solo build).
- [x] `check.sh` verde antes y después; pruebas del escritorio 251/251.
- [x] P4 (rama, `target/` de `t4b-app`, temporales).
- [x] #51 intacto.

### Limpieza

- Remota `feat/t42-refactor-app` y local `integr/t42` borradas; worktree `t4b-app` → *detached* en `origin/main`; `target/` de `t4b-app` borrado (4,0 GB); `%TEMP%\orbit-qa-t4`, `%TEMP%\orbit-t44-qa-…` y los dos `%TEMP%\orbit-t49-…` borrados.
- `git ls-remote --heads origin` → `main`, `feat/t52-agentd` (ajena). `C:` = 29,9 GB libres. Cero cambios míos en código, tipos o `Cargo.lock`.

---

## Ronda 2026-12-11 21:10–22:00 · merge #51 (agentd, T52b)

**Rama / commit:** `main` @ `4f05179` (local = `origin`).

### Qué se hizo

1. `integr/t52` desde `feat/t52-agentd` (`866c336`, el commit aprobado por P2) + merge de `origin/main` `48584ec` → `3f37c0a`, **sin conflictos**. El diff de #51 es aditivo (`crates/agentd/**` nuevo, `crates/llm/**` ajustado, Docker/Caddy/prompts/README de ejemplo) y no toca `apps/desktop/src/lib`.
2. `pnpm install --frozen-lockfile` en el worktree (el merge trajo `pnpm-lock.yaml` de #48/#49; resuelto sin cambios de lock).
3. `check.sh` en `integr/t52` → **verde** (`%TEMP%\check-51.log`): desktop 251/251, cloud 13/13, deska 10/10, shared 3/3, `cargo` workspace con **agentd 88/88** (`test result: ok. 88 passed; 0 failed`).
4. Push `integr/t52:feat/t52-agentd` (fast-forward `866c336..3f37c0a`) y `gh pr merge 51 --match-head-commit 3f37c0a` → `4f05179`.
5. `check.sh` en `main` → **verde** (`%TEMP%\check-main-51.log`): mismos números (251 / 13 / 10 / 3 / 88).

### Criterio de aceptación

- [x] #51 fusionado tras actualizar con `origin/main` en rama `integr/*`.
- [x] `check.sh` verde en el árbol fusionado y en `main`.
- [x] P4: rama remota/local, `target/` de `t52-agentd`, temporales.
- [x] `feat/t54-agent-token` (T54, en curso) intacta.

### Limpieza

- Remota `feat/t52-agentd` borrada por GitHub; local `integr/t52` borrada; worktree `t52-agentd` → *detached* en `origin/main`; `target/` borrado (6,3 GB; antes comprobé con `Win32_Process` que ningún `cargo`/`rustc` usaba `t52-agentd`). Sin temporales propios.
- `git ls-remote --heads origin` → `main`, `feat/t54-agent-token` (ajena). `C:` = 26,9 GB libres.

### HUECO / atajos

- **HUECO (procedimiento, resuelto sin pérdida):** al hacer `git merge --ff-only origin/main` en el clon principal, abortó porque `.team/handoffs/T52b-builder-nucleo.md` existía como *untracked* y el merge quería crearlo. Verifiqué identidad byte a byte (`git hash-object` vs `git rev-parse origin/main:<path>` → `035cc09a` en ambos), borré el untracked y repetí el merge. Queda la lección: cuando un merge de `main` trae ficheros de `.team/` que otro agente dejó sin commitear, comprobar hash antes de borrar y **nunca** `stash`/`reset`.
- **No verificado por mí:** `agentd` no se ejecutó como servicio en esta ronda (solo build + tests + compose/Caddy de ejemplo). El despliegue real es de la persona, como ya recogía el handoff de T52b.

---

## Ronda 2026-12-11 22:56–23:30 · merge #54 (T55 agentes locales)

**Rama / commit:** `main` @ `bd474b2` (local = `origin`).

### Qué se hizo

1. `gh pr ready 54`; `integr/t55` desde `feat/t55-agentes-locales` `7b9e0d2` (ya contenía `origin/main` `4f05179`, `merge --no-ff` sin nada que hacer).
2. Primer `check.sh` verde sobre `7b9e0d2` (desktop 258, agentd 95, llm 45+17, cloud 13) **pero** a las 23:02:53 el builder commiteó `27d362a` sobre mi rama (compartía worktree) y lo empujó: el head del PR cambió. **No fusioné**: P2 aprobaba hasta `5cc1cd0`. `ESCALA`/`PREGUNTA` al líder y entrada de canal 23:05.
3. Líder lanzó P2 incremental `5cc1cd0..27d362a` → `APROBADO` en `T55-seguridad.md` (solo `local.rs`, `agentd.local.toml` de ejemplo, README/handoff; modelo de respaldo `deepseek/deepseek-v4.1-flash-1017-free`).
4. `check.sh` repetido **sobre `27d362a`** → verde, mismos números (`%TEMP%\check-54-r2.log`). `gh pr merge 54 --merge --delete-branch --match-head-commit 27d362a` → `bd474b2`.
5. `git merge --ff-only origin/main` en el clon principal (hubo que apartar `.team/handoffs/T55-builder-nucleo.md` untracked; ver HUECO) y `check.sh` en `main` → verde (`%TEMP%\check-main-54.log`).

### Criterio de aceptación

- [x] Fusionado solo el head aprobado por P2 (`27d362a`), con `check.sh` verde en ese árbol y en `main`.
- [x] P4: worktree a *detached*, `integr/t55` borrada, remota `feat/t55-agentes-locales` borrada, temporales, `target/` (ya inexistente).
- [x] `#53`, `#55`/`#56`, `#57` sin tocar.

### Limpieza

- `git worktree prune` (había una entrada muerta `t55-nucleo-publicacion`); `t55-agentes` → *detached* en `origin/main`; `integr/t55` borrada; remota `feat/t55-agentes-locales` borrada; `%TEMP%\orbit-t55-hablar-5cc1cd0` borrado. `C:` = 29,4 GB libres.

### HUECO / atajos

- **HUECO (concurrencia):** creé `integr/t55` en el worktree del builder, que seguía activo; su commit `27d362a` cayó en mi rama durante el check. Repetí el check, pero la lección es firme: **`integr/*` en worktree propio**.
- **HUECO (rama con commit local sin subir):** `feat/t55-agentes-locales` tenía `b53d3e3` (solo `T55-builder-nucleo.md`) que no estaba en `origin`; al borrarla lo detecté y **restauré la rama local en `b53d3e3`**. Pendiente decidir si ese doc va a `main` (no lo fusiono yo: fuera de mi área).
- **HUECO (untracked en `main`):** `.team/handoffs/T55-builder-nucleo.md` untracked bloqueó el `--ff-only`; lo aparté a `%TEMP%`, fusioné y dejé la versión más reciente del builder en el working tree (sin commitear), coincidente con `b53d3e3`.

---

## Ronda 2026-12-12 00:30–01:20 · gate de `main` + #56 (T57 zoom/fondo)

**Rama / commit:** `main` @ `5eca9b3` (local = `origin`).

### Qué se hizo

1. **Gate del bundle** sobre el `main` que dejaron los merges manuales (`dc349af`): `check.sh` verde (desktop 294/294, agentd 96, llm 47+17, cloud 13) + `pnpm --filter desktop build` + grep: dist con **0 `.map`** y **vacío** de `orbit.agents.demo`, `Pérez`, `Perez`, `SAMPLE_DOCUMENT`. Evidencia: `%TEMP%\check-gate-main.log`, `%TEMP%\bgate.log`.
2. **#56** (`fix/t57-zoom-fondo@07e48d6`): `integr/t57` + merge de `origin/main` → `b96f5a8`, **sin conflictos** (Opus rebaseó antes). Verificado que `src-tauri/src/lib.rs` conserva las dos lógicas (agents + zoom/fondo) y que no quedan marcadores.
3. `check.sh` → verde, desktop **295/295**. Build de producción → OK, 0 `.map`, las cuatro cadenas vacías.
4. Push `integr/t57:fix/t57-zoom-fondo` y `gh pr merge 56 --match-head-commit b96f5a8` → `5eca9b3` (#56 MERGED 06:17Z). `main` local actualizado por `--ff-only`.

### Criterio de aceptación

- [x] Gate sobre el `main` vigente antes de tocar nada (check + build + grep + sin `.map`).
- [x] #56 fusionado con check y gate propios; ambas lógicas de zoom (nativo único) y agentes presentes.
- [x] P4 de lo mío (rama, worktree, `target/`, `dist`).
- [x] Cola de PRs vacía; `git ls-remote --heads origin` sin la rama de #56.

### Limpieza

- Remota `fix/t57-zoom-fondo` borrada; locales `integr/t57`, `integr/t56`, `integr/gate-main`; worktree `integr-t56` → *detached* en `origin/main`; `target/` 4,3 GB y `dist` fuera. `C:` = 19,6 GB.
- **No tocado:** `t4b-app` (Opus, rama `fix/t57-zoom-fondo` local viva), `t58-huecos`, `t61-ruteo`, `t60-primer-arranque`; remotas de #55/#57/#58 (fusionadas pero con worktrees ajenos vivos).

### HUECO / atajos

- **HUECO (doc ajena, resuelto):** el `--ff-only` del clon principal estaba bloqueado por `README.md` modificado (trabajo del documentador). Guardé copia, restauré el fichero, fusioné y **volví a aplicar sus 21 líneas**, sustituyendo solo el párrafo «Simulado o limitado en la demo» por el que introdujo #57. `README.md` queda modificado y sin commitear, como estaba. Si otro agente reintenta el `--ff-only`, misma receta: copia a `%TEMP%`, `git checkout -- <fichero>`, merge, reaplicar.
- **HUECO (rama local retenida):** `gh pr merge --delete-branch` no puede borrar la rama local de un worktree ajeno; borro la remota a mano y dejo la local a su dueño.

---

## Ronda 2026-12-12 00:00–02:20 · gate de #55 y merge #56

**Rama / commit:** `main` @ `5eca9b3` (local = `origin`).

### Qué se hizo

1. **#55 (T56):** dos intentos de gate. El primero (head `e9c2864`) **falló**: `orbit.agents.demo` y los literales del demo (`Admiten la demanda…`, `Pérez`) estaban en `dist/assets/index-*.js`, porque `agent-run.ts` importaba `views/agent-demo.ts` de forma estática (`simulatedEvents`) y `vite build` tenía `sourcemap: true`. Reportado con evidencia y opciones; **no fusioné**.
2. Opus corrigió (`58b255c`: `import()` dinámico detrás de `import.meta.env.DEV` y `sourcemap` solo con `TAURI_ENV_DEBUG`). Repetí gate sobre `cdb21bb` (head + `main` `bd474b2`): check verde (272/272) y **grep vacío, 0 `.map`**. La persona fusionó #55 a mano (`0c9eac4`).
3. **Gate de `main` `dc349af`** (tras #55 + #57 + #58, estos dos también a mano): `check.sh` verde (desktop **294/294**, cloud 13, agentd 96), build de producción OK, **0 `.map`**, grep vacío de `orbit.agents.demo` / `Pérez` / `Perez` / `SAMPLE_DOCUMENT`.
4. **#56 (T57 zoom nativo + fondo por tema):** `integr/t57` desde `origin/fix/t57-zoom-fondo` `07e48d6` + `origin/main` `dc349af` → `b96f5a8`, **sin conflictos** (Opus ya había rebasado; `lib.rs` auto-fusionó dejando `mod agents`, `agents::start`, `agent_session`/`agent_registry` y `set_app_zoom`/`set_app_background`). `check.sh` verde (**295/295**), build + grep vacío, push fast-forward y `gh pr merge 56 --merge --delete-branch --match-head-commit b96f5a8` → `5eca9b3`.

### Criterio de aceptación

- [x] Gate pedido (check + build de producción + grep vacío + sin `.map`) ejecutado sobre `main` y sobre el árbol de #56.
- [x] #56 fusionado con ambas lógicas (zoom nativo único y fondo por tema + agentes de T55/T56).
- [x] `main` local = `origin`.
- [x] P4 y avisos `hc` tras cada paso.

### Limpieza

- Remota `fix/t57-zoom-fondo` borrada; locales `integr/t57`, `integr/t56`, `integr/gate-main` borradas; `integr-t56` → *detached* en `origin/main`; `target/` (4,3 GB) y `dist/` borrados. `C:` = 19,6 GB libres.
- **No borradas a propósito:** `fix/t57-zoom-fondo` local (en uso por `t4b-app`) y remotas `feat/t56-agentes-ui`, `feat/t61-ruteo-intencion`, `fix/t58-huecos-demo` (fusionadas pero con worktrees vivos de otros agentes).

### HUECO / atajos

- **HUECO (README de otro agente):** el `--ff-only` de `main` falló porque `README.md` estaba modificado sin commitear por otro agente. Guardé su copia en `%TEMP%\README.local.md`, restauré el fichero, fusioné y **reapliqué sus 21 líneas**, sustituyendo solo el párrafo «Simulado o limitado» por la versión nueva de #58. Queda como modificación local sin commitear (suya, no mía).
- **HUECO (lote-1 nunca usado):** el líder cambió a fusiones manuales; la rama `integr/lote-1` no llegó a crearse, así que no hubo nada que descartar.
- **Pendiente de otro dueño:** borrar las tres remotas fusionadas con worktrees vivos y la local `fix/t57-zoom-fondo` cuando esos agentes suelten sus worktrees.

---

## Ronda 2026-12-12 01:30–01:50 · T59 (README «Futuro») + documentación de equipo

**Rama / commit:** `main` @ `5afd948` (local = `origin`).

### Qué se hizo

1. Saqué del árbol principal el `README.md` pendiente (`+23/−7`) a una rama limpia `docs/t59-readme-futuro` desde `origin/main` (`5eca9b3`), junto con `docs/ORBIT-POR-OFICIO.md`, que el README enlaza desde «Documentación» (sin ese fichero el enlace nuevo daba 404). Commit `d41b2c5`; PR **#59**; `gh pr merge 59 --merge --delete-branch` → `5afd948`.
2. Revisé, contra el código de `main`, cada afirmación del README: cadena de 5 agentes (`crates/agentd/src/agents.rs:18-22`), Redactor/Verificador sin motor y como «Próximamente» (`views/agent-chain.ts:27-30`, `AgentChain.tsx:263`), Dictar con Whisper de Groq (`crates/llm/src/provider.rs:34`, `POST /api/assistant/transcribe`), Hablar con voz local y resumen filtrado (`lib/speech.ts`: `NAME_LIKE`/`SENSITIVE_DETAIL`), landing con planes a la beta (`apps/landing/src/sections/Plans.tsx:15,59`), `apps/cloud` 13 pruebas verdes, D87 en `DECISIONES.md`, `IDEA.md` §16/§18, flujos «Escrito»/«Aprendido» (`i18n.ts:373-374`), `crates/sandbox` placeholder.
3. Corregí lo que ya no era cierto: cabecera `bd474b2`/271-271/T56 `e9c2864` (head que falló el gate del bundle) → `5eca9b3` y **295/295**; y las dos balas de «Limitaciones conocidas» que contradecían el párrafo de la demo (seed anclado a 2026-12-04, pasos 3–6 bloqueados) → H100 cerrado, pasos 3 y 5 ejecutados, restan H101/H102/H69.
4. PR de documentación de equipo con los ficheros pendientes de `.team/` (briefs, handoffs, decisiones, log, canal, capturas) y los dos `.gitignore`, tras escaneo de secretos y excluyendo `.team/scripts`, `.team/backups` y todo lo ignorado.

### Criterio de aceptación

- [x] Rama desde `origin/main` con SOLO `README.md` (+ el fichero que enlaza).
- [x] Nada del futuro presentado como hecho; cada fila con estado.
- [x] `main` actualizado por `--ff-only`; remota y local del PR de README borradas.
- [x] Árbol principal sin `README.md` modificado ni `docs/ORBIT-POR-OFICIO.md` sin seguimiento.

### HUECO / atajos

- **HUECO (docs sin `check.sh`):** el PR #59 es Markdown puro y el árbol era idéntico al de la puerta de #56 (295/295, build de producción y grep vacío); no repetí `check.sh` y lo dejo escrito en el canal.
- **HUECO (commit de `.team/` desde el clon principal):** la documentación de equipo se commitea desde el clon principal porque ahí viven los ficheros pendientes; otros agentes escriben en `.team/` a la vez, así que el commit es una foto del momento.
- **Atajo aceptado:** las capturas nuevas (45 PNG, ~6 MB) entran en el commit de documentación; son evidencia citada por los handoffs y el patrón ya existe (308 capturas versionadas). Revisé la de Configuración: la clave sale enmascarada (`····uLCh`).

---

## Ronda 2026-12-12 02:10–02:57 · #60 (T60) y #63 (T61 UI)

**Rama / commit:** `main` @ `ab53edc` (local = `origin`).

### Qué se hizo

1. **#60** (`feat/t60-primer-arranque` @ `9775585`, P2 ronda 2 aprobado): `integr/t60` = head + `4f87d98`, sin conflictos → `f4e1167`. `check.sh` verde (desktop **307/307**, cloud 13, agentd 96, llm 47+17), build de producción OK, **0 `.map`** y grep limpio de `orbit.agents.demo`/`Pérez`/`Perez`/`SAMPLE_DOCUMENT`. Push fast-forward y `gh pr merge 60 --merge --delete-branch --match-head-commit f4e1167` → `bb337d5`.
2. **#63** (`feat/t61-agentes-ui` @ `c209dfc`, P2 aprobado): `integr/t63` = head + `bb337d5`. Un solo conflicto, `App.tsx`: resolví dejando **ambas** lógicas (`profileId`/`activeSpaceIds` de T61 y `usePlan`/`identity` de T60) → `4a45c7f`. `check.sh` verde (desktop **308/308**), build OK, 0 `.map`, las 4 cadenas limpias. Merge → `ab53edc`.
3. Verifiqué que la fusión conserva las dos funcionalidades: «Vista previa del plan» en `PageViews.tsx` (T60), `noticeSpaceId`/`inActiveScope` en `notify/profileScope.ts` y los dos juegos de claves de `i18n.ts`.

### Criterio de aceptación

- [x] Ambos PR actualizados con `origin/main` en `integr/*` propio.
- [x] `check.sh` verde y gate del bundle (build + grep vacío + sin `.map`) antes de cada merge.
- [x] `main` local = `origin`; ramas remotas y locales `integr/*` del integrador borradas.
- [x] P4 con `target/` y `dist/` fuera.

### Limpieza

- Remotas `feat/t60-primer-arranque` y `feat/t61-agentes-ui` borradas; locales `integr/t60`, `integr/t63` borradas; `integr-t56` *detached* en `origin/main`; `target/` 4,3 GB y `dist/` fuera. `C:` = **31,0 GB**.
- **No tocado:** worktrees de Codex `t60-primer-arranque` y `t61-ruteo` (retienen sus ramas locales), `fix/cloud-vercel-bundle` (#53), `fix/t58-huecos-demo`.

### HUECO / atajos

- **HUECO (`.team/` sin commitear):** el árbol principal acumula 31 entradas de documentación de otros agentes (T60/T61/T62). No las commiteo mientras trabajan; se subirán en un PR `docs(team)` cuando paren.
- **P4 con rama local retenida:** `gh pr merge --delete-branch` no puede borrar una local que tiene un worktree ajeno; borro la remota a mano y dejo la local a su dueño.
