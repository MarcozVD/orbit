# T2 — qa-demo — APROBADO

**Tiempo usado:** ~25 de 40 min · **Rama / commit:** `feat/t2-core` @ `37578ff` (PR #5, "feat(core): persist boards and serve the local Orbit API") · copia limpia `orbit-wt/qa-t2` (detached, fuera del repo).
**Entorno:** Windows · cargo 1.100.1 / node 22 · Git Bash (C6) · API en `http://127.0.0.1:<puerto>` con `ORBIT_DB_PATH` y `ORBIT_API_PORT` temporales.

## Qué se hizo
Build fresco en worktree fuera del repo: `bash scripts/check.sh` completo, más dos smokes propios contra `cargo run -p cli -- demo --ui` (45 aserciones) y un tercero de bordes (10+1) y un cliente HTTP crudo para cabeceras duplicadas. Revisión por lectura del diff de 26 archivos (`crates/api`, `crates/store`, `crates/events`, `crates/cli`, shell Tauri, migración, `.gitignore`).

## Evidencia

### 1. Check completo (condición de merge)
`bash scripts/check.sh` → **`✓ check passed`**. Pasos: `cargo build --workspace --all-targets` OK · `cargo test --workspace` → **41 passed / 0 failed** (30 `orbit-core` + 2 `api/http` + 7 `rules` + 1 fixture + 1 `store`) · `cargo clippy --workspace --all-targets -- -D warnings` limpio · `gen-types` → `generated types are up to date` · `pnpm install --frozen-lockfile` OK · `pnpm typecheck` OK · `pnpm lint` → limpio · `pnpm test` → **3/3**.
> Nota: la primera corrida en segundo plano murió a mitad con exit 1 por interferencia del pty compartido (C6, comandos concurrentes), **no** por un fallo; la repetición limpia pasó. CI GitHub del PR #5: `check` **pass** (3m0s).

### 2. Seguridad L4.4 (lo más importante) — 12/12 PASS
| Prueba | Esperado | Obtenido |
|---|---|---|
| `/api/health` sin token | 200 | 200 |
| `/api/items` sin token | 401 | 401 |
| `/api/items` token malo | 401 | 401 |
| `/api/items` token bueno | 200 | 200 |
| `/api/events` sin token | 401 | 401 |
| `/ws` sin token | 401 | 401 |
| `Host` ajeno | 403 | 403 |
| `Origin` ajeno (`https://evil.example`) | 403 | 403 |
| `Origin: http://tauri.localhost` | 200 | 200 |
| `Origin: tauri://localhost` | 200 | 200 |
| `Origin: https://tauri.localhost` | 403 | 403 |
| `OPTIONS` preflight | 204 | 204 |

- **Bind:** `netstat` → `TCP 127.0.0.1:<puerto> … LISTENING` (solo loopback; el código usa `Ipv4Addr::LOCALHOST`).
- **Cabeceras duplicadas (smuggling):** con socket crudo, dos `Host` → **403**, dos `X-Orbit-Token` → **401**, válido → 200. `single_header` rechaza múltiples valores (no hay bypass).
- **L4.1/L4.12 — el token no se filtra:** 0 apariciones en el log del demo; `grep` binario sobre el `.sqlite` no lo encuentra; el log solo imprime `base_url` (sin token).
- **`.gitignore`:** `.env.local` cubierto por `*.local`; `api.token` y `.orbit-*.tmp` añadidos; `/data/`. `git ls-files` no trackea ningún `.env.local`/`.sqlite`/`api.token`.

### 3. Funcional — 45/45 PASS (`demo --ui` contra SQLite temporal)
- **Seed servido:** `GET /api/items` → 5 ítems con "Pérez vs. Gómez", "Martínez vs. Andina", "Cálculo II", "Ingeniería de Software".
- **Perfiles:** `accountant` y `doctor` con `available: false` (doctor `kind: custom`); abogado/estudiante con espacios (3 espacios del abogado, por el test de `store`).
- **WebSocket `/ws`:** handshake **101** con token; al crear un ítem llega **`item.created`** con `actor.kind = person`.
- **CRUD:** crear → 201 con id; leer 200; `move` 200; `PATCH` 200; `DELETE` **204**; leer borrado → 404.
- **Caso (b) persistido:** `POST /api/items/item:auto-perez/deadlines/calculate` con `{start_date:2026-12-04, amount:3, unit:business_days, calendar:co-judicial, rule_id:apelacion-auto}` → **due_date `2026-12-10`**, excluye `2026-12-08` (Inmaculada Concepción, `reason: holiday`) + fines de semana; el ítem queda enlazado (`calculation_id`) y con `due_date` actualizado; `GET /api/calculations/:id` lo devuelve. La vista previa (`/api/deadlines/calculate`) da el mismo `result` **sin** `calculation` (no persiste).
- **Eventos:** historial y `/ws` con el mismo `item.created` y `actor` en `payload.actor`.

### 4. Bordes — sin pánicos ni pantallas en blanco
| Prueba | Esperado | Obtenido |
|---|---|---|
| JSON inválido | 400 | 400 |
| enum inválido / título vacío / espacio inexistente / campo desconocido (`POST /api/items`) | 422 | 422 |
| ítem/calculo inexistente, ruta desconocida | 404 | 404 |
| `GET /api/events?since=notadate`, `?status=nope` | 400 | 400 |
| cuerpo de 1.1 MB (límite 1 MiB) | 413 | 413 |
| `PATCH` campo desconocido / `due_date` mal formada, `move` order no finito | 400 | 400 |
| cálculo con `amount: 0` | 422 | 422 + evento `deadline.failed` (`"La cantidad debe ser mayor que cero"`) |

- **L4.3 (SQL):** título `QA '; DROP TABLE items;-- comillas <script>` se guarda y se devuelve **verbatim**; el conteo de la tabla no cambia. Todo el SQL de `crates/store` va con `sqlx::query(...).bind(...)` (parametrizado) — revisión por lectura.
- **Sin `unwrap()`/`panic!` en rutas de `crates/api/src`** (revisión por lectura); los errores de motor van por `deadline.failed` + 422.

## Criterio de aceptación (brief T2)
- [x] Copia limpia + `bash scripts/check.sh` → exit 0.
- [x] Seguridad L4.4 completa (12/12), 127.0.0.1, token/Host/Origin, token fuera de logs y BD, `.env.local` ignorado.
- [x] Funcional: seed por `/api/items`; crear/mover/borrar; caso (b) persistido (10/12/2026, exclusión 08/12); `item.created` por `/ws` y `/api/events` con actor; perfiles con espacios, contador/médica `available:false`.
- [x] Bordes: 400/422/413/404 sin pánico; comillas no rompen (L4.3).
- [x] Contratos: endpoints y tipos de §3/§7 respetados (el motor se consume como `orbit_core::deadline`); eventos usados ∈ catálogo §2.

## Hallazgos
**Ninguno `BLOQUEANTE`.** Un `IMPORTANTE` (→ **Para huecos**): `.env.local` obsoleto.

## Ruta de demo
- T2 es el **núcleo** que habilita los pasos 2–6, pero **no pone ninguno en 🟢 por sí solo**: falta la interfaz (T4/T4b) y el asistente (T5/T6). `DEMO.md` **sin cambios** (2–6 siguen 🔴).
- Orden de merge: el CI del PR #5 corre sobre el merge con `main` (que ya trae #4/#1/#2/#3) y pasa → el merge es limpio y verde.

## Atajos tomados por el builder (revisados)
- **Listados sin paginar** (`crates/api/src/lib.rs:71`, marcado `HUECO:`): declarado y autorizado en el brief. No bloquea.
- **Contador/médica "próximamente"** (`available:false`): alcance del brief.
- `rules = { path = "../rules" }` en `crates/api`/`crates/cli` en vez de `{ workspace = true }` (ver huecos; `rules` no está en `[workspace.dependencies]`).

## Para huecos (no bloqueante)
- **H · IMPORTANTE · demo `--ui` deja de arrancar si quedó un `.env.local` de una corrida anterior.** Reproducido: crear `apps/desktop/.env.local` y correr `cargo run -p cli -- demo --ui` → exit 1 con `orbit: could not create apps/desktop/.env.local for this demo session: … ya existe. (os error 183)`; el archivo sobra y hay que borrarlo a mano. `BrowserEnv::create` usa `write_private_file` con `create_new(true)` y no tolera un archivo previo. Con `Ctrl+C` el `Drop` limpia, así que solo pasa tras un cierre sucio (`taskkill /F`, crash). Arreglo sugerido: sobrescribir si el contenido no es "nuestro", o borrar-y-recrear. Afecta a `demo --ui` (modo navegador/dev), **no** a `pnpm demo`/Tauri.
- **H · §0:** `crates/api` y `crates/cli` dependen de `rules` por `path` y no por `{ workspace = true }` (falta `rules = { path = "crates/rules" }` en `[workspace.dependencies]`). Funciona; el integrador decide si normaliza §0.
- **H · `POST /api/items` devuelve 201** y `POST /api/projects` 201; §3 no lista el código de éxito de los `POST` (solo errores). Sin impacto.
- **H · `/api/events` sin límite/paginación** (devuelve todo el log). Igual que el `HUECO` de listados; ok para la demo.
- **H · `ApiError::bad_request()` degrada 422→400** en `PATCH`/`move`/`projects` para cuadrar con §3; en `POST /api/items` sí se conserva 422. Coherente con el contrato, pero conviene documentarlo para que no sorprenda.

## Limpieza
- Worktree `qa-t2` (con mis scripts `qa-t2-*.sh`, sin commit) y temporales en `%TEMP%/orbit-qa-t2*` se eliminan al cerrar. Sin `.env.local` residual. No se tocó el árbol del builder ni Recursos protegidos.

## Conteo
`check.sh` exit 0 · **41 pruebas Rust (41/0)** + **45 aserciones de smoke (45/0)** + bordes **10/11** (el 1 "fallo" era artefacto de curl, confirmado correcto por socket crudo) · clippy 0 · fmt/tipos al día · `pnpm test` 3/3. **0 hallazgos bloqueantes.**

---

# Anexo · QA rápida de #20 (`fix/t2-demo-stale-env` @ `7fffaf1`, H5) — APROBADO

**Tiempo usado:** ~15 min · **Entorno:** igual que arriba · worktree único `orbit-wt/qa` (detached `7fffaf1`, D30) · Windows 11.

## Qué se hizo

`check.sh` sobre el commit exacto y un **arnés de humo propio** (PowerShell) que arranca `cargo run -p cli -- demo --ui` con DB/puerto temporales y juega con `apps/desktop/.env.local`. **Cierra el hallazgo «H · IMPORTANTE»** que anoté en esta misma sección «Para huecos» (`.env.local` obsoleto → os error 183).

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **63 pruebas Rust, 0 fallos** (62 + la nueva `replaces_an_orphaned_demo_env_and_preserves_user_configuration`), clippy `-D warnings` limpio, tipos TS al día, `pnpm test` **3/3 shared + 16/16 desktop**.
- **Arnés `qa-t20-check.ps1` sobre la app real → 8/8 PASS:**
  - **A · `.env.local` huérfano (como tras un cierre sucio):** con un env viejo (`VITE_ORBIT_API=…:49999` + token `aaaa…`), `demo --ui` **arranca** (API en 49718) y **reemplaza** el archivo por uno nuevo: token de 64 hex distinto y `VITE_ORBIT_API` apuntando al puerto vivo. Ya **no** aborta con os error 183.
  - **C · un segundo demo con el primero vivo (mismo puerto):** el segundo no puede tomar el puerto y **no toca** el `.env.local` del vivo (`same=True`, el proceso sale). El contrato (H5) no exige guardia de instancia; este caso queda igualmente a salvo por el orden `bind → BrowserEnv`.
  - **B · configuración manual:** con `.env.local = CUSTOM_SETTING=1`, el demo **se niega** a arrancar y **deja el archivo intacto**; el error dice `could not write apps/desktop/.env.local for this demo session: … ya existe. (os error 183)`.

## Contratos y seguridad

- **H5 tapado:** `BrowserEnv` ahora escribe con `write_browser_env`: si el archivo previo **parece un env de demo** (`is_demo_env`: exactamente dos líneas, puerto válido + token de 64 hex) lo reemplaza de forma atómica (temporal + `fs::rename`); si no, **conserva** el archivo y falla. No toca el `create_new` de `api.token` (L4.1 intacto).
- **L4.1:** el token nunca se imprime; el `.env.local` es un archivo de demo, no versionado (`*.local`).

## Hallazgos

- **Sin `BLOQUEANTE`**, sin `IMPORTANTE`. El PR **corrige** el hallazgo H5 previo.
- **SUGERENCIA (informativa, no del contrato).** `is_demo_env` acepta cualquier env de demo, así que **un segundo demo en otro puerto** (con `ORBIT_API_PORT`) sí reemplazaría el `.env.local` del primero (última sesión gana), y el `Drop` del primero no borraría el archivo ajeno. El contrato **no** pide guardia de instancia y la demo es de un solo `demo --ui`; se deja como nota `POR LECTURA`, sin efecto.

## Limpieza

- Los tres demos de prueba detenidos; puertos 49718/49719/1420 libres; `apps/desktop/.env.local` ausente; DB y carpeta temporales en `%TEMP%/orbit-qa-t20`; arnés fuera del repo. `git status` del worktree de QA limpio además de los arneses.
