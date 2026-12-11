# T4b — qa-demo — APROBADO

**Tiempo usado:** ~35 min · **Rama / commit:** `feat/t4b-app` @ `70de989` (PR #6).
**Entorno:** Windows 11 · cargo 1.100.1 · node 22.19 · pnpm 10.33 · build fresco en `orbit-wt/qa-t4b` (detached, fuera del repo, C6 → Git Bash) · navegador Chromium 1255 vía `playwright-core` (headless).

## Qué se hizo
- `check.sh` sobre copia limpia.
- Arranque real `orbit demo --ui` (API + vite) con `ORBIT_DB_PATH`/`ORBIT_API_PORT` temporales, y smoke de UI automatizado (34 aserciones) sobre el navegador real contra la API de T2.
- Revisión de diff por lectura: `git status`, `apps/desktop/src/**`, `packages/ui/src/**`, `crates/store/data/profiles.json`, `crates/cli/src/seed.rs`, `.gitignore`.

## Evidencia
- `bash scripts/check.sh` → **`✓ check passed`** (exit 0): `cargo test --workspace` **75/0** (30 `orbit-core` + 2 + 7 rules + 1 + …), clippy `-D warnings` limpio, `generated types are up to date`, `pnpm install --frozen-lockfile`, `pnpm typecheck` OK, `pnpm lint` limpio, `pnpm test` **3/3**. CI del PR `check` **pass** (4m41s).
- `pnpm demo --ui` → API en `127.0.0.1:<tmp>` + vite en `http://localhost:1420`; semilla real (5 ítems, `item:auto-perez` con `calculation_id`).
- Smoke de UI (`node qa-t4b-ui.mjs`): **34 pass / 0 fail** (`PYEXIT=0`), consola sin errores.
- Capturas en `C:/Users/mvale/AppData/Local/Temp/orbit-qa-t4b/shots/` (Hoy, Bandeja vacía, Kanban, Kanban movido, Lista, Calendario, Proyectos, menú de perfil, Estudiante, Error).

## Criterio de aceptación
- [x] **`check.sh` verde** — exit 0, ver Evidencia.
- [x] **`pnpm demo --ui` arranca contra la API de T2** — comando único real; UI carga.
- [x] **Vistas** — Hoy (2 vencimientos del seed con "Ver cálculo"), Kanban (3 carriles), Lista, Calendario (FullCalendar `fc-`), Avance de procesos (progreso de `Pérez vs. Gómez`) — todas con datos reales de la API.
- [x] **Mover en Kanban persiste** — drag `Pendiente → En curso` → `POST /api/items/:id/move` → `GET` devuelve `status=in_progress`; tras recargar, la tarjeta sigue en "En curso". Optimista con reversa (`OrbitProvider.moveItem`).
- [x] **Cambio de perfil** — menú lista Estudiante/Contador/Médica (Contador y Médica como "Próximamente" deshabilitados); seleccionar Estudiante cambia espacios (Materias/Entregas/Personal), vocabulario ("Avance de materias"), ítems y toast "Perfil cambiado", sin reiniciar.
- [x] **Estados vacío / carga / error** — vacío: Bandeja muestra "Bandeja vacía"; carga: `Skeleton` (`aria-busy`); error: abortar la API y recargar muestra "No pudimos cargar tu día" + "Reintentar" (no pantalla en blanco, consola sin errores inesperados).
- [x] **Sin datos falsos en la app (H3/H4)** — todo viene de `/api/*`; el único `HUECO` es de contrato (ver abajo), no de datos. `seed.rs` puebla con `rules::compute` real (caso (b): reposición 3 días hábiles desde `2026-12-04` → `2026-12-10`, excluye 08/12). Actores con `simulated:false`.
- [x] **Capturas `.team/capturas/T4b-*.png`** — 18 archivos (9 vistas × 1920/1280).

## Ruta de demo
- Pasos de `DEMO.md` que toca T4b: **2** (la app se arma según el oficio: espacios, vocabulario, reglas del perfil) y **5** (cambio de perfil abogada ↔ estudiante sin reiniciar).
- Estado: **🔴 en 2 y 5** — la parte de app (ensamblado de perfil, espacios, vocabulario, cambio en caliente) está **verificada en verde**, pero el paso completo del video exige además que **el asistente** arme el perfil por voz/texto y cree los bloques (T8/asistente). Sin ese tramo, H4 no permite marcar 🟢. T4b deja la base lista; no la cierra.

## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| (ninguno del builder en lo revisado) | — | — | — |

## Para huecos (no bloqueante)
- **`apps/desktop/src/api/config.ts:26`** — en modo navegador el token llega por `import.meta.env.VITE_ORBIT_TOKEN` (lo escribe `demo --ui` en `.env.local`, gitignored). Aceptable para la demo local (`127.0.0.1`, token efímero); dentro de Tauri se usa el comando `api_config`. Sirve de recordatorio si algún día se sirve la UI en otro host.
- **`apps/desktop/src/api/types.ts:14`** — `HUECO:` declarado: `CONTRATOS.md` §3 nombra `CreateProject` sin listar campos; se envía `{name, space_id}`. Confirmar con el contrato.
- **`apps/desktop/src/lib/today.ts:20,42`** — `HUECO:` declarado: §11 no fija qué estado tiene un bloque "sugerido" (se usa `backlog|todo|in_progress|cancelled`). Confirmar con §11.
- **`apps/desktop/src/App.tsx:76`** — la vista Hoy no pasa por `gate(...)` (renderiza su propio estado vía `TodayScreen`); el resto de vistas sí. No es fallo, pero son dos caminos de error a mantener. Cosmético.
- **Ventana Tauri** — el builder marcó `NO EJECUTADO` el arranque de la ventana sin barra nativa; yo también probé en modo navegador (vite), no ventana Tauri. Persiste como no ejecutado (no bloquea la app web ni el video, que puede usar la ventana; verificar en el checkpoint sobre `main`).

## Preguntas abiertas
- Ninguna bloqueante.

## Limpieza
- Procesos detenidos (sin `node`/`vite`/`cargo` en 1420) · `.env.local` borrado por `Drop` · temporales `orbit-qa-t4b*` a borrar al cerrar el worktree · `git status` del worktree solo con mis 3 archivos de QA (se van con el worktree).

## Conteo
`check.sh` → exit 0 (**75/0** Rust + pnpm 3/3) · smoke UI **34/34** · revisión L4/L3.4 sin `unwrap`/`expect`/panics, sin secretos trackeados (`.env.local` ignorado) · API solo en `127.0.0.1`. **0 BLOQUEANTE.**
