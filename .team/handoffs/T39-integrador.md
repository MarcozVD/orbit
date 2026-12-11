# T39 — Fusionar en cadena el rediseño sin esperar QA (D61) — HECHO

**Commit de `main`:** `a7c5a3a` · **Rama:** `main` directo (merges de PR en GitHub) · `scripts/check.sh` **EXIT 0** · **Timebox:** ~39 min (09:19→09:58)

## Qué se hizo

Se canceló T38 y se fusionó la cadena completa de PRs en `main`, en el orden pedido, sin esperar QA (D61). Tras cada merge se corrió `scripts/check.sh` sobre `main`.

| # | PR | Rama | Merge en `main` | `check.sh` en `main` |
|---|---|---|---|---|
| 1 | #36 T32 armazón | `feat/t32-shell` @ `13ff59b` | `c17f37e` | ✅ desktop 123/123 |
| 2 | #37 T33 vistas | `feat/t33-views` @ `e1c7004` | `9987ceb` | ✅ desktop 124/124 |
| 3 | #38 T35 agentes/flujos | `feat/t35-agents-flows` @ `4e85546` | `01bc811` | ✅ desktop 126/126 |
| 4 | #39 T34 Inicio | `feat/t34-home-agent` @ `3c2d257` | `3e79619` | ✅ desktop 135/135 |
| 5 | #40 T36 plan | `feat/t36-study-plan` @ `1b065d5` | `9334313` | ✅ desktop 155/155 |
| 6 | #35 T31 horas de silencio | `feat/t31-quiet-hours` @ `148ead8` | `a7c5a3a` | ✅ desktop **157/157** |

En los seis: Rust ok, clippy `-D warnings` limpio, shared 3/3, `gen-types` sin diferencias, `pnpm install --frozen-lockfile` OK, landing build OK, lint limpio.

Logs completos: `%TEMP%\check-main-{c17f37e,9987ceb,01bc811,3e79619,9334313,a7c5a3a}.log`.

## Conflictos resueltos (conservando ambos lados)

Regla aplicada: **T33 manda en armazón y vistas, T34 en Inicio, T35 en Agentes y Flujos**.

### #38 (`feat/t35-agents-flows`) — 3 archivos
- `App.tsx`: base T33 (barra superior única, historial atrás/adelante, paleta de comandos, kiosco, sidebar animada, cabecera con breadcrumb/título grande) + T35 (`AgentsView` y `WorkflowsModule` como páginas completas, `ItemSheet`, `openItem`, panel de aprobaciones en la campana) + T34 no aplica aún.
- `board/NoticeBridge.tsx`: firma de T35 (`{ boardRef, navigate, section }`) con el tipo de T33 (`ViewHandle`); se conserva el `navs.push("agents")` de T35 y `viewingKeys(params())` de T33.
- `components/TitleBar.tsx`: modificado por T35, **borrado** por T33. Resolución: se queda borrado (`git rm`). Nada quedó importándolo.
- `shell/TopBar.tsx`: se le añadió un slot opcional `notices?: ReactNode`; si se pasa, sustituye a `NoticesPopover`. Así la campana de T33 puede montar el popover de aprobaciones de T35 (la Bandeja y sus `AnswerCards`/`WorkflowOffers` no se pierden). Sin el prop, comportamiento T33 intacto (tests de `shell.test.mjs` verdes).

### #39 (`feat/t34-home-agent`) — 5 archivos
- `App.tsx`: armazón T33 + T35 ya fusionados, con **Inicio T34**: `HomeView` como sección `home` y sección inicial, `subscribeNavigation` del asistente empujando al historial (`pushEntry`), resalte del ítem tocado (`orbit-arrived` + GSAP bajo demanda), `AssistantActivity` fuera de Inicio.
- `i18n.ts`: unión. `section.home` (T34) + `section.workflows`/`agents.*`/`alerts.*` (T35) + `section.today: "Hoy"` (main). Se descartó `"Tu día"` de la rama T34 para no pisar la clave de T33.
- `index.css`: se conservan `.orbit-box` (fade de módulo) y `.orbit-arrived` (anillo del ítem que tocó el asistente).
- `CREDITS.md`: tabla única (Geist, Thinking Orbs, paleta Sky + `gsap` con licencia GreenSock Standard).
- `package.json` / `pnpm-lock.yaml`: `gsap` quedó duplicado (pinned `3.15.1` en la rama, `^3.15.1` en main) → una sola entrada `^3.15.1`.

### #40 (`feat/t36-study-plan`) — 4 archivos
- `App.tsx`: la rama venía de #39, así que el conflicto era el bloque de estado duplicado + `useEffect` del resalte. Se conservó el deps `[highlight, section, items]` de T36 (reintenta el resalte cuando llegan los ítems) y se eliminó el bloque duplicado de `newProjectSpace`/`choosing`/`fresh`.
- `package.json` / `pnpm-lock.yaml`: mismo `gsap` duplicado → `^3.15.1`.
- `CREDITS.md`: misma tabla que #39.

### #35 (`feat/t31-quiet-hours`)
- Merge limpio (auto). La rama no tocaba el rediseño; el merge solo trajo `main` a la rama.

## Incidente #40 (sin reescribir historia)

La base de #40 era `feat/t34-home-agent`. Al fusionar #39, GitHub borró esa base y **cerró #40** (`state: CLOSED`, sin merge). No se podía reabrir ni cambiar base con la rama borrada. Solución: recrear la base con `git push origin 3e79619:refs/heads/feat/t34-home-agent` (fast-forward de `main`, sin force), `gh pr reopen 40`, `gh pr edit 40 --base main`, merge `9334313`, y borrar la base recreada. Nada de `--force`, nada de historia reescrita.

## P4

- `target/` de `t4b-app`: **2,38 GB borrados**.
- `target/` de `t2-core`: **4,59 GB borrados**.
- Ramas remotas borradas: `feat/t32-shell`, `feat/t33-views`, `feat/t34-home-agent`, `feat/t35-agents-flows`, `feat/t36-study-plan`, `feat/t31-quiet-hours` (y la base recreada).
- Logs de QA `%TEMP%\qa-t34-*.log`: borrados.
- `integr/combo-redesign` (T38) borrada; `t23-preview` de vuelta en `origin/main`.
- No tocado: `t5-assistant/target` (5,76 GB, PR #41 abierto) y `qa/target` (QA compilando). `C:` = **37,2 GB libres**.

## Verificación de la app

- `check.sh` verde en `main` `a7c5a3a` (ver arriba).
- Apertura de la app de escritorio de `main` con API real: **intentada a las 10:24** desde `t23-preview` (`probar.ps1 main`, `CARGO_TARGET_DIR` de main). Compiló bien (`Finished dev profile in 1m07s`), pero Tauri abortó al crear el webview con `WebView2 error: WindowsError(HRESULT(0x8007139F))`.
- **Causa verificada** (C19 en `CONOCIDOS.md`): ya había otra instancia de Orbit viva — `orbit-wt\qa\target\debug\orbit-desktop.exe`, PID 29728 desde las 10:14, con el perfil `%LOCALAPPDATA%\app.orbit.desktop\EBWebView` en uso y el API en 8765. Dos instancias del mismo `identifier` comparten perfil WebView2 y la segunda no puede crearlo. QA tenía el worktree en `a7c5a3a` desde las 09:55 y ese binario se compiló a las 10:14: **es la app de `main` abierta**, así que no la maté.
- El 1420 estaba ocupado por el vite de QA; antes de saber que su app seguía viva (había cerrado la de las 09:55) cerré ese vite. Avisado en `canal.md`: su ventana cargada sigue bien, pero sin HMR hasta que lo relance.
- Mi propio lanzamiento queda **pendiente de que QA cierre su ventana**; en cuanto lo haga, `pwsh .team/probar.ps1 main` y confirmo SHA. Si el líder prefiere, la instancia de QA ya cumple «app de escritorio de main con API real» con `a7c5a3a`.

## Atajos

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `canal.md` / esta ronda | `HUECO:` la app de escritorio de `main` no la abrí yo todavía; la instancia abierta es la de QA | El perfil WebView2 (`app.orbit.desktop\EBWebView`) solo admite una instancia y QA la tenía en uso; no se mata | Cuando QA cierre su ventana, `pwsh .team/probar.ps1 main` (C19) |
| `canal.md` (10:22) | `HUECO:` cerré el vite de QA (PID 30648) al liberar el 1420 antes de ver que su app (PID 29728) seguía viva | El 1420 era mío por orden del líder y la app que yo veía (09:55) había cerrado | QA relanza el vite si necesita HMR; su página cargada no se rompió |
| `TopBar.tsx` | `HUECO:` slot `notices` añadido por integración (no estaba en T33 ni T35) | Montar las aprobaciones de T35 en la campana de T33 | Revisión de UI en la demo; QA ya probó ambas piezas por separado |
| Worktrees `t4b-app`, `t2-core` | `HUECO:` ramas locales `feat/t33-views` y `feat/t35-agents-flows` vivas | `git branch -D` falla si el worktree las tiene en checkout | Pedido a builder-app/builder-nucleo que pasen a `main`; luego se borran |
| `#40` | `HUECO:` PR reabierto con base recreada | GitHub cerró el PR al borrarse su base; no se reescribe historia | Anotado aquí y en `canal.md`; el contenido está íntegro en `main` |

## Preguntas abiertas

- ¿Se quiere `main` abierto en escritorio ya (mato el vite de QA) o espero a que QA termine su ruta? Por defecto: espero.
- #41 (`fix/t37-token-budget`, T37) sigue abierto y fuera de la cadena; no se ha fusionado.
