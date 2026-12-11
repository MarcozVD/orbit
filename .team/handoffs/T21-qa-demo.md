# T21 — qa-demo — RECHAZADO

**Tiempo usado:** ~40 de 90 min · **Rama / commit:** `feat/t21-style` @ `8d5de1c` (base `main` `6fe7bb9`) · **Worktree:** `orbit-wt/qa` (detached, `target` propio)

Re-QA del relevo. El FALLO previo (00:00) tenía 3 BLOQUEANTES; verifico cada uno de forma independiente.

## Qué se hizo
- `check.sh` sobre el head; arnés de navegador real (Playwright/Chromium 1255 headless) contra `pnpm demo --ui` con **`GROQ_API_KEY` real** (leído del `.env` del repo, sin imprimirlo), `ORBIT_DB_PATH`/`ORBIT_BRIDGE_DIR` temporales y API en `49751`; la UI se sirve en `localhost:1420` (el guard solo acepta ese origen).
- Lectura del diff (`git diff 6fe7bb9 8d5de1c`, 27 archivos) y de los tokens de tema para medir contraste.

## Evidencia
- `"C:\Program Files\Git\bin\bash.exe" scripts/check.sh` @ `8d5de1c` → **✓ check passed** (exit 0). Rust 94 (rules 8/8, notify 2, orbit-core 43); clippy `-D warnings` limpio; tipos al día; `pnpm typecheck`/`lint` limpios; `pnpm test` 3/3 shared + 44/44 desktop.
- **Chat real:** `GET /api/assistant/status` → `{"connected":true,"model":"openai/gpt-oss-120b"}`; `POST /api/assistant/chat` «Responde solo: hola» → **200** `"hola"`; por el orbe en la UI → respuesta real. **0 errores de consola.**
- Navegador: onboarding por texto → tablero Abogado; barra 260 px; claro/oscuro; plegar/expandir; orbe abre el chat y responde; `/` abre la paleta; Ctrl+J abre/cierra; esquinas 8 px botón / 6 px campo.
- Contraste (cálculo WCAG con `packages/ui/src/styles.css`): `text-muted-foreground/70` → **3.10:1** claro (`#62646d` 70% sobre `#ffffff`), **3.97:1** oscuro (`#a0a2ab` 70% sobre `#1c1c1f`).

## Criterio de aceptación
- [x] Barra lateral propia (sin código de 21st 14941) — `@orbit/ui/shell/sidebar-nav.tsx`; `CREDITS.md` acredita botón y chat (MIT).
- [x] Botón grafito/azul; esquinas 8/6 px; claro/oscuro.
- [x] Orbe abre el chat y **el chat responde con el asistente conectado** (con la clave real).
- [ ] Atajos con marca `HUECO:` — **NO** → BLOQUEANTE 1.
- [ ] Contraste legible — **NO** → BLOQUEANTE 2.
- [x] `check.sh` verde; capturas `.team/capturas/T21-*.png`.

## Ruta de demo
- Pasos verificados: 2 (onboarding/tablero), 3 (orbe+chat real), 5 (oscuro) · Estado: **rojo en 3** por los BLOQUEANTES de UI (el criterio «chat responde» sí se cumple; lo que falta es marca de atajos y contraste).

## BLOQUEANTES
1. **H2 [O] — atajos de voz y adjuntos sin marca `HUECO:` en el código.** `packages/ui/src/assistant/animated-ai-chat.tsx:237` (el botón de adjuntar guarda solo `f.name`), `:254` (el micrófono solo conmuta `listening`), `apps/desktop/src/components/AssistantHost.tsx:22` (`onSubmit={(text) => void run.run(text)}` descarta los adjuntos). Declarados en `T21-builder-app.md` §«Atajos tomados» («adjuntos y micrófono sin efecto»), pero **ningún archivo tocado por #21 lleva `HUECO:`**.
   - Comando: `git diff --name-only 6fe7bb9 8d5de1c | % { git show "8d5de1c:$_" } | Select-String HUECO` → **0 coincidencias** (los dos `HUECO` que existen en `tools.ts` son de T5/#14, no de #21).
   - Esperado: `HUECO: la voz y los adjuntos no envían nada (dependen de T5/Whisper)` junto al control. Obtenido: control funcional en apariencia, sin aviso en código.
   - Regla: H2 [O] (`LINEAMIENTOS.md:114` y `:5`). Afecta demo: **no rompe** (el guion admite texto real), pero es `BLOQUEANTE` por regla.
2. **L8.3 — contraste por debajo de AA en la paleta del chat.** `packages/ui/src/assistant/animated-ai-chat.tsx:197` → `text-xs text-muted-foreground/70` (el prefijo del comando). Medido: **3.10:1** (claro) y **3.97:1** (oscuro); AA para texto pequeño exige 4.5:1. El propio builder lo dejó como criterio NO EJECUTADO. Regla: L8.3.

## BLOQUEANTE del FALLO previo **retirado (no reproducido)**
- **Chat 503 «No hay un modelo conectado»** (FALLO 00:00, punto 1): **NO reproducido**. Con `GROQ_API_KEY` presente (el `.env` del repo la tiene) el asistente está `connected:true`, contesta 200 por API y **responde real por el orbe**, sin errores. El 503 del relevo previo era del entorno aislado **sin clave**, no del código de #21.
- **Prerrequisito para la grabación:** el equipo que graba debe tener la clave en el llavero (`orbit`/`groq_api_key`) o en `.env`. Sin eso, paso 3 en rojo por entorno, no por código.

## Qué está bien y debe quedarse
- Barra lateral propia (D47) sin restos de 14941; `CREDITS.md` correcto (botón y chat MIT, con atribución).
- El orbe + chat conectados a `useAssistantRun` funcionan de punta a punta con la clave; atajos `/` y Ctrl+J; estado de error del chat es una superficie, no pantalla en blanco; 0 errores de consola.

## Para huecos (no bloqueante)
- MAYOR: `apps/desktop/src/App.tsx:77` `activeId="board"` fijo → la barra no sigue el módulo activo. **No es regresión** (el riel anterior en `6fe7bb9` también fijaba `aria-current="page"` en su único botón); cosmético.
- Nota de entorno (no del PR): tras cambiar de rama hay que `pnpm install --frozen-lockfile`; los deps nuevos de #21 (`motion`, `thinking-orbs`) no quedan enlazados con solo `git checkout` y Vite devuelve 500 al resolverlos. `check.sh` ya hace ese install.

## Atajos del builder
- Adjuntos/micrófono sin efecto (BLOQUEANTE 1 por falta de marca `HUECO:`), sin blur/halos, sin «Buscar»/«Ajustes»; animación 1075 y contraste-medido pendientes (declarados en el handoff).

---

## Ronda 2 · 2026-12-11 00:36 · APROBADO — `677ee2e`

**Entorno:** worktree temporal `%TEMP%/qa-t21-wt` (detached `677ee2e`, build fresco con `pnpm install --frozen-lockfile`), API en `49751`, Vite en `1420`, `GROQ_API_KEY` real leída del `.env` (sin imprimirla), DB y puente temporales; Chromium 1255 headless. Revisión del diff `8d5de1c..677ee2e` (3 archivos).

### BLOQUEANTES de la ronda 1: resueltos
1. **H2** — `HUECO:` en código y controles deshabilitados. `packages/ui/src/assistant/animated-ai-chat.tsx:218` (adjuntar) y `:235` (voz): `disabled`, `aria-label`/`title` «(próximamente)» y aviso visible «Adjuntos y voz: próximamente» (`:239`). En navegador: el clic no abre selector de archivos ni cambia `aria-pressed`.
2. **L8.3** — contraste del prefijo de comando medido sobre estilos computados: **5.89:1** claro (`rgb(98,100,109)` sobre blanco) y **6.68:1** oscuro (`rgb(160,162,171)` sobre `#1c1c1f`); «Enviar» deshabilitado **5.08:1**. Todo ≥ AA 4.5:1.

### Nuevo comportamiento verificado
- `/status` interceptado con `connected:false` → aviso «Asistente sin conectar · configúralo en Configuración» y «Enviar» deshabilitado. Con el proveedor real el aviso no aparece.
- `/status` caído (petición abortada) → el diálogo abre y la app no se rompe (`AssistantHost.tsx:19` deja el estado en desconocido).
- Sin regresiones: onboarding por texto → tablero Abogado; barra propia de 260 px; selector de perfil; agregar módulo; el orbe abre el chat; **respuesta real** «Responde solo: hola» → «hola» (200); `/` con 5 comandos; Ctrl+J abre/cierra; Esc; modo oscuro; 4000 caracteres sin desbordar; sin desbordamiento horizontal a 1280 y 1920.

### Evidencia
- `bash scripts/check.sh` @ `677ee2e` → **✓ check passed**, EXIT=0: Rust 94, TS 3 shared + 44 desktop; clippy, typecheck y lint limpios; tipos al día.
- Navegador: `RESUMEN: 27 comprobaciones, 26 pasan, 1 fallan`. La única «falla» es el `net::ERR_FAILED` que produce la propia prueba al abortar `/api/assistant/status`; sin esa simulación la consola solo muestra el 404 de `favicon.ico` (cosmético conocido).
- Capturas en `%TEMP%/qa-t21-677ee2e/`: `T21-r2-paleta-claro.png`, `T21-r2-paleta-oscuro.png`, `T21-r2-chat-claro.png`, `T21-r2-chat-oscuro.png`, `T21-r2-sin-modelo.png`.

### Criterio de aceptación (relevo)
- [x] Atajos con marca `HUECO:` y aviso de próximamente.
- [x] Contraste ≥ 4.5:1 (claro y oscuro) en la paleta del chat.
- [x] `check.sh` verde.
- [x] Sin regresión de lo aprobado (onboarding, barra, chat real, atajos, temas).
- [x] Chat responde con el proveedor real.

### Para huecos (no bloqueante)
- Se mantiene el MAYOR de `apps/desktop/src/App.tsx:77` `activeId="board"` fijo (no es regresión de esta ronda).
- SUGERENCIA: si `/status` no responde, se asume «desconocido» y no se muestra aviso; el envío queda habilitado y falla al enviar con el error del chat. No afecta la demo.

**Veredicto: APROBADO.** Los dos BLOQUEANTES de la ronda 1 están corregidos y no hay regresiones; el integrador puede hacer merge de #21 @ `677ee2e` (`--squash`) cuando el CI esté verde.
