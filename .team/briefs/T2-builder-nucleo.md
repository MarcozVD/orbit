# T2 — Store + eventos + API local + puente a la interfaz → builder-nucleo (intento 1)

**Timebox:** 180 min
**Rama:** feat/t2-core · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t2-core` (ya creado desde `origin/feat/t1-base` con `origin/feat/t3-rules` ya fusionado: tienes el esqueleto de T1 y tu motor de T3)
**Objetivo:** el núcleo Rust guarda y sirve ítems, espacios, perfiles, proyectos y cálculos por la API local de `CONTRATOS.md` §3, emite los eventos de §2 con actor, y la app de escritorio lo arranca. **Control 1 (20:00): el núcleo sirve ítems a la interfaz.**
**Paso de demo que habilita:** 2–6 (todo)

## ENTRADAS
- `.team/CONTRATOS.md` §0, §1, §2, §3, §7, §8, §15 · `LINEAMIENTOS.md` L1.4, L2.2, L3.4, L4.2–L4.4, L7 · `.team/handoffs/T1-integrador.md`
- El integrador está pasando los eventos de §2 a inglés (D25: `item.created`, `deadline.computed`, …) en `feat/t1-base`: haz `git fetch && git merge origin/feat/t1-base` en cuanto llegue (antes de emitir eventos).
- builder-conexiones (T5, en paralelo) crea `crates/llm` con un `axum::Router` (`llm::router(state)`) para `/api/assistant/*`: tu `crates/api` lo monta con **una línea** cuando exista; no escribas nada de LLM.

## Hacer
1. `crates/store`: SQLite con `sqlx` (migraciones en `crates/store/migrations`, L7.1–L7.2), repositorios para Item, Space, Profile, Project, Calculation, Event (log de eventos). Consultas parametrizadas (L4.3).
2. `crates/events`: bus en proceso (`tokio::sync::broadcast`), todo cambio de estado lleva `Actor` (L2.2) y se guarda en el log.
3. Perfiles como datos: carga los paquetes de perfil de §8 (abogado y estudiante de ingeniería de sistemas, más contador y médica solo como "próximamente", H3) desde archivos de datos; `POST /api/profiles/:id/apply` crea sus espacios.
4. `crates/api` (axum): las rutas de §3 necesarias para el video: `health`, `items` (CRUD + move), `spaces`, `profiles` (+ apply), `projects`, `deadlines/calculate` (usa `orbit-rules` y guarda el `Calculation` enlazado al ítem), `calculations/:id`, `events`, WebSocket `/ws`. Seguridad L4.4 completa (bind 127.0.0.1, `X-Orbit-Token`, `Host`/`Origin`). Las demás rutas de §3 quedan para T8/T9/T14 (no las stubees).
5. Arranque en la app: `apps/desktop/src-tauri` lanza el servidor de la API en el `setup` (puerto 8765, configurable) y expone un comando Tauri `api_config` → `{ base_url, token }` para la interfaz. Modo navegador (`pnpm demo --ui`): el CLI arranca la API y escribe el token en `apps/desktop/.env.local` (`VITE_ORBIT_API`, `VITE_ORBIT_TOKEN`; añádelo a `.gitignore`). Esto toca `src-tauri` y `crates/cli`: permitido en esta tarea.
6. Seed (`crates/cli`): pasa a escribir por el store (quita el HUECO de T1). Datos del perfil abogado del video: procesos "Pérez vs. Gómez", "López vs. Rivas", audiencia "Martínez vs. Andina S.A.S." (ficticios), y del estudiante: materias Cálculo II e Ingeniería de Software.
7. Pruebas: store (alta/consulta/move), API (token, Host/Origin rechazados, 404/422), cálculo enlazado al ítem. `bash scripts/check.sh` verde.
8. Commits (inglés, Conventional Commits, `Co-Authored-By` de tu modelo), `git push -u origin feat/t2-core`, `gh pr create --base main` (si #4/#1 aún no están en main, abre el PR igualmente y dilo en el cuerpo). **No hagas merge.**
9. Handoff `C:/Users/mvale/Documents/orbit/.team/handoffs/T2-builder-nucleo.md`.

## NO hacer
- Interfaz (React), LLM, Telegram, MCP, puente de archivos, calendario. Cambiar contratos sin `CONTRATO` en `.team/canal.md`.

## Criterio de aceptación
- [ ] `bash scripts/check.sh` verde
- [ ] `cargo run -p cli -- demo --ui` → `curl -H "X-Orbit-Token: …" http://127.0.0.1:8765/api/items` devuelve los ítems del seed; sin token → 401; `Host` ajeno → 403
- [ ] `POST /api/deadlines/calculate` con el caso (b) de T3 → 10/12/2026 con exclusión del 8 dic, guardado como `Calculation`
- [ ] `POST /api/items` emite `item.created` con actor (visible en `GET /api/events` y por `/ws`)
- [ ] La app Tauri arranca la API sola (log de arranque en el handoff)

## Atajos permitidos
- Contador y médica solo como "próximamente" (sin espacios). Sin paginación.
