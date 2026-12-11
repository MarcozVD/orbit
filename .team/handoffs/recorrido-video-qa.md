# Recorrido de la ruta del video (main `6fe7bb9`) — qa-demo — VERDE (paso 3 bloqueado)

**Tiempo usado:** ~30 min de 40 · **Rama / commit:** `main` @ `6fe7bb9` (worktree QA `orbit-wt/qa`, detached).
**Entorno:** Windows 11 · **ventana Tauri real** (WebView2 / Edge 158) manejada por Playwright sobre CDP (9222) · vite en **1420** (devUrl por defecto) · API en **49731** · `ORBIT_BRIDGE_DIR` = **copia temporal de `.team/`** (140 archivos, la real intacta).

## Qué se hizo

Recorrido completo de los pasos **2, 3, 5 y 6** de `DEMO.md` en la **ventana Tauri real** (no solo en el navegador). Además, `check.sh` sobre el commit exacto.

## Evidencia

- `bash scripts/check.sh` @ `6fe7bb9` → **exit 0**, `✓ check passed`: **94 pruebas Rust, 0 fallos**, clippy `-D warnings` limpio, tipos TS al día, `pnpm lint` limpio, `pnpm test` **3/3 shared + 44/44 desktop**.
- **Recorrido CDP sobre la ventana Tauri real → 10 PASS / 1 FAIL cosmético / paso 3 bloqueado:**
  - **Paso 2 ✅** — app limpia (sin `localStorage`) → «¿A qué te dedicas?» con **solo** Abogado / Estudiante de ingeniería de sistemas (Contador y Médica no aparecen); «soy abogada litigante» arma el tablero del abogado con **5 módulos** (`agenda,due,kanban,plan,detail`). Capturas `video-step2-onboarding.png`, `video-step2-board.png`.
  - **Paso 3 🔴 (bloqueado, esperado)** — la barra del asistente está **deshabilitada** («Asistente sin conectar: modelo no configurado»); `useAssistantRun` **no** está cableado en `App.tsx`. **No** se pinta ninguna línea de tiempo falsa (control negativo ✅). Captura `video-step3-assistant.png`.
  - **Paso 5 ✅ (parcial)** — el menú de perfil ofrece Abogado / Estudiante / «Elegir oficio de nuevo…» (Contador y Médica como «Próximamente»); elegir **Estudiante** carga **su** tablero (`calendar,kanban,plan`, aviso «Perfil cambiado»). Falta el plan armado por el asistente (mismo bloqueo que el paso 3). Captura `video-step5-student.png`.
  - **Paso 6 ✅ (módulo)** — «+ módulo → Agentes» abre el módulo con **24 tareas reales** del puente y **10 preguntas** de los agentes; **responder** marca «Respondida» (pendientes 10→9, toast «Respuesta enviada»); elegir una tarea la abre en Detalle. Falta la notificación de escritorio de la pregunta y la bandeja. Captura `video-step6-agents.png`.
  - **Único FAIL:** 404 de `http://localhost:1420/favicon.ico` → **cosmético** (`index.html` no declara favicon); no afecta la demo.
- **Captura de la ventana real:** `%TEMP%/orbit-qa-video/tauri-window-final.png` (title bar «Orbit», tableros y módulo Agentes).

## Ruta de demo

- Pasos verificados en ventana real: **2 ✅ · 5 ✅ (cambio de perfil) · 6 ✅ (módulo Agentes)** · **3 🔴** (asistente sin cablear).
- `DEMO.md` actualizado: paso 2 🟢 (con la confirmación en ventana real); pasos 3, 5 y 6 siguen 🔴 con la nota añadida (5 y 6 tienen verdes parciales). El paso 4 espera a T22 (D43).

## Hallazgos

- **Sin BLOQUEANTE.**
- **SUGERENCIA (cosmético):** `apps/desktop/index.html` no declara favicon → la ventana pide `/favicon.ico` y registra un 404 en consola. Añadir un favicon (o `<link rel="icon" …>`) para una consola limpia en la grabación.
- **Nota para el equipo (no es fallo):** el guard del API (`crates/api/src/security.rs`) fija el origen permitido a `http://localhost:{UI_PORT}` con `UI_PORT = 1420`. Cualquier `tauri dev` con `devUrl` distinto de **1420** responde **403** y la app muestra «Orbit no está conectado». Mantener 1420.

## Preguntas abiertas

- El paso 3 (y el plan del paso 5) necesitan **`useAssistantRun` cableado en la UI + aviso** (T6 / builder-app). En `main` la barra solo existe deshabilitada.
- La notificación de escritorio (pasos 4 y 6) espera a **T22**; la bandeja en la app, al módulo correspondiente.

## Limpieza

- `tauri dev`, vite, `orbit-desktop` y el árbol del runner detenidos; puertos **1420 / 9222 / 49731** libres; `apps/desktop/.env.local` ausente; DB y copia temporal del puente en `%TEMP%/orbit-qa-video`; arnés fuera del repo; `git status` del worktree de QA limpio.
- **No se tocó ningún proceso de otros builders** (el runner aborta si el 1420 está ocupado en vez de matar la vite ajena).
