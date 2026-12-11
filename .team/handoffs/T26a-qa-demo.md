# T26a — qa-demo — APROBADO

**Tiempo usado:** ~35 min de 45 · **Rama / commit:** `feat/t26a-profiles` @ `7f20b66` (PR #30, base `694d1db`) · build fresco en worktree QA `orbit-wt/qa` (fuera del repo), puertos propios 4601/8801/9223.

## Qué se hizo

QA del diff completo de #30 (solo `crates/store/data/profiles.json` y `crates/cli/src/seed.rs`, +384/−13), suite completa en build fresco, comprobación de `/api/profiles` y del seed por API contra base temporal, y **recorrido en ventana Tauri real** del onboarding + tableros de contador y médica.

## Evidencia

- `bash scripts/check.sh` @ `7f20b66` → **exit 0**. cargo build + cargo test: api 5, bridge 4, cli 3 (incl. `seed::tests::accountant_and_doctor_can_be_applied_and_show_seed_data`), llm 28 + **3 ignored** (red real, declarados), notify 4, core 43, rules 9, store 2 → **98 passed, 0 failed, 3 ignored**; clippy `-D warnings` OK; tipos generados al día; `pnpm typecheck` OK; `pnpm lint` exit 0; `pnpm test` exit 0 (**desktop 66/66**).
- **Base combinada con T26** (`qa/t26-combined` = `03a6dee` + cherry-pick de `7f20b66`) → `check.sh` **exit 0**, desktop **104/104** sin tocar pruebas. Los dos PR no se pisan (T26a solo añade perfiles+seed, T26 solo consume `profile.kind`/`vocabulary`).
- `GET /api/profiles` (token `target/api.token`, origin `localhost:1420`) → 4 perfiles; `accountant.available:true` (clientes-contables/obligaciones/documentos, vocab cliente/obligación/vencimiento) y `doctor.available:true` (pacientes/agenda-medica/controles, vocab paciente/pendiente/cita). `rule_ids: []` en ambos.
- `POST /api/profiles/:id/apply` → crea los 3 espacios de cada perfil (`crates/store/src/profiles.rs:58`, `INSERT … ON CONFLICT DO NOTHING`). Tras seed: `/api/spaces` 13, `/api/items` 11, `/api/projects` 9; 3 obligaciones del contador, 2 proyectos de paciente por iniciales (A. R., L. M.), 2 controles + 1 tarea de confirmación; ítems con etiqueta `ejemplo` y descripción «Ejemplo ficticio para la demo.»
- Seed **idempotente**: segunda ejecución de `orbit seed` sobre la misma base deja los conteos idénticos.
- **Ventana Tauri real** (1280×800, Vite 4601, API 8801, CDP 9223): `desktop-t26a.mjs` **12/13 PASS**. El único FAIL es **mi** aserción de nombre de tarjeta (`Estudiante de ingeniería de sistemas` vs `Estudiante`), no del PR. «soy contador» → Clientes/Obligaciones/Documentos + tablero, obligaciones visibles; «Médica» desde Sobre mí → espacios Pacientes/Agenda/Controles, pacientes A. R./L. M., controles en Agenda. 0 errores de consola, 0 respuestas API 4xx/5xx.
- `t26a-edge.mjs` **11/11 PASS**: «soy médico» y «SOY MEDICA» resuelven Médica; «soy panadero» → «No encontré ese oficio» y conserva el catálogo; doble clic en «Armar mi tablero» → un solo tablero de contador, sin errores; modo oscuro legible; cambio Médica→Contador conserva el seed de cada uno.
- Revisión de diff: solo datos y seed. Sin secretos, sin entrada nueva sin validar, sin SQL/shell concatenado, sin servicios fuera de `127.0.0.1`, sin comandos de agente, sin `unwrap()` añadido en ruta de demo, sin pruebas borradas o debilitadas.

## Criterio de aceptación

- [x] `/api/profiles` devuelve ambos disponibles — verificado por HTTP (4 perfiles, ambos `available:true`).
- [x] Aplicar el perfil crea sus espacios — `POST /apply` + comprobación en `/api/spaces` (13) y en UI (Clientes/Obligaciones/Documentos · Pacientes/Agenda/Controles).
- [x] Seed visible — 2 clientes, 3 obligaciones, 2 pacientes por iniciales, 2 controles; etiqueta `ejemplo`; idempotente.
- [x] Nombres no chocan en el onboarding — Abogado/Estudiante/Contador público/Médica; «soy contador», «soy médica», «soy médico», «SOY MEDICA» resuelven; «soy panadero» falla claro.
- [x] Pruebas; `check.sh` verde — exit 0 (98 Rust + 66 desktop; 104/104 con T26 apilado).
- [x] Sin cambios de contrato — `CONTRATOS.md` intacto; solo `profiles.json` y `seed.rs`.

## Ruta de demo

- Pasos verificados: 2 (onboarding: contador y médica; tablero y datos por oficio) · Estado: **verde** para T26a en ventana Tauri real.
- Nota heredada (no de este PR): a 1280×800 el lienzo mide 975 px < `NARROW_PX 1024`, así que el tablero sale apilado (`grid:false`). Es la regresión de #24 ya reportada en `.team/canal.md` (03:58); no la introduce #30.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno en el PR. | — | — |

Atajos propios de QA (no del builder): el harness Playwright vive fuera del repo (`%TEMP%/opencode/qa-t26/`) y una aserción mía de nombre de tarjeta estaba de más; corregida por mí, no es hallazgo.

## Preguntas abiertas

- Ninguna para el líder. `rule_ids: []` en ambos perfiles es lo que pide el brief (sin tabla DIAN ni plazos EPS).

## Limpieza

- App T26a (PID 20140) y Vite 4601 detenidos; ventana de escritorio cerrada. Base `target/qa-t26a.sqlite` y capturas propias en `.team/capturas/` (`T26a-qa-*.png`). `git status` del worktree solo con logs de QA sin seguimiento.
