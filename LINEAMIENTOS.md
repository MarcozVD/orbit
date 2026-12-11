# Lineamientos del proyecto (hackatón)

> QA de demo y el integrador hacen cumplir este archivo y citan las reglas por número.
> **[O]** obligatoria: incumplirla es `BLOQUEANTE`.
> **[H]** de hackatón: se puede incumplir **solo** si el atajo se marca `HUECO:` en el código y se declara en el handoff. Sin eso, es `BLOQUEANTE`.

## Producto

- Fuente del producto: `docs/IDEA.md` (Parte A el producto, Parte B la hackatón).
- **Guion del video: `.team/DEMO.md` — criterio de aceptación de todo el proyecto.**
- Contratos entre áreas: `.team/CONTRATOS.md`.
- Jurado: revisa video y repo el **sábado 12 de diciembre, 12:00–1:45 p.m.** Video de 2 min como máximo.
- Horas: inicio jue 10 dic 14:00 · control 1 (hora 6) jue 20:00 · control 2 (hora 12) vie 02:00 · congelamiento vie 11 dic 22:00 · cierre (README, guion, video) sáb 12 dic 08:00–13:00 · **entrega y cierre de la hackatón sáb 12 dic 13:00** (D65).

## Comandos

```
instalar:      pnpm install --frozen-lockfile && cargo fetch
correr app:    pnpm --filter desktop tauri dev                    # ventana de escritorio (Tauri 2)
correr UI:     pnpm --filter desktop dev                          # interfaz en el navegador para iterar rápido
datos demo:    pnpm seed                                          # escribe data/seed.json (L7.2)
pruebas:       pnpm test && cargo test --workspace
reglas:        cargo test -p rules                                # casos de términos validados (T3)
lint:          pnpm lint && cargo clippy --workspace --all-targets -- -D warnings
tipos:         pnpm gen:types && pnpm typecheck                   # regenera TS desde crates/core y comprueba
check:         bash scripts/check.sh                              # todo lo anterior junto
build:         pnpm --filter desktop tauri build
demo:          pnpm demo                                          # siembra + abre la app (un solo paso)
demo (UI):     pnpm demo --ui                                     # idem, interfaz en el navegador
```

Son los mismos pasos que irán en el README. Si cambian, el integrador los actualiza aquí.

En Windows, `bash` a secas es el relé de WSL y falla (`.team/CONOCIDOS.md` → C6). Para `check`
usar Git Bash:

```
"C:\Program Files\Git\bin\bash.exe" scripts/check.sh
```

## Agentes, modelos y relevos

| Agente | Área / archivos | Harness | Modelo | Relevo por cuota |
|---|---|---|---|---|
| líder | `.team/` | Claude Code (sesión principal) | `claude-opus-5-5`, esfuerzo max | Claude Code · Sonnet 5.5 |
| integrador | `.team/CONTRATOS.md`, `crates/core`, tipos generados en `packages/shared`, configuración de Cargo, pnpm, Tauri y CI, `scripts/` | OpenCode | `tokenharbor3/deepseek-v4.1-flash:free`, esfuerzo max | OpenCode · `tokenharbor/deepseek-v4.1-flash:free` |
| builder-nucleo | `crates/` (salvo `core` y `notify`), `rules/` | Codex CLI | `gpt-6.2-sol`, esfuerzo medium (fuerte en Rust) | Codex · `gpt-6.1-sol` → Antigravity · `gemini-4-hydrogen-xhigh` |
| builder-app | `apps/desktop/src` (vistas, perfiles, onboarding, Hoy, agentes), `packages/shared` (salvo tipos generados) | Claude Code (subagente) | `sonnet` (Sonnet 5.5), esfuerzo medium | OpenCode · `tokenharbor/claude-sonnet-5.5` → Antigravity · `gemini-4-hydrogen-high` |
| builder-conexiones | `apps/desktop/src/assistant`, `apps/desktop/src/integrations` (LLM, Whisper, Google Calendar), `crates/notify` (avisos proactivos, aprobaciones y preguntas al celular) | OpenCode | `tokenharbor/deepseek-v4.1-flash-1017`, esfuerzo max | OpenCode · `tokenharbor4/deepseek-v4.1-flash-1017` |
| qa-demo | `tests/`, `e2e/`, `*.test.*`, `*_test.rs`, estado de `.team/DEMO.md` | OpenCode (**otra familia que los builders**; ver D2) | `tokenharbor4/deepseek-v4.1-flash:free`, esfuerzo max | OpenCode · `tokenharbor3/deepseek-v4.1-flash:free` → Antigravity · `gemini-4-hydrogen-medium` |
| huecos | `.team/HUECOS.md`; en cierre `README.md`, `docs/` (salvo `IDEA.md`), `CHANGELOG.md` | OpenCode | `opencode/deepseek-v4.1-flash-free` (OpenCode Zen), esfuerzo max | OpenCode · `tokenharbor/deepseek-v4.1-flash:free` |

### Respaldos (otros harnesses del PC)

Estado probado el 2026-12-10 con un prompt mínimo. Antes de usar uno, volver a comprobar su cuota.

| Harness | Comando | Modelos | Cuota | Uso |
|---|---|---|---|---|
| Antigravity CLI | `agy` | `gemini-4-hydrogen-low/medium/high/xhigh` | Semanal, 100 % libre; se renueva 2026-12-17 (`agy usage`) | Relevo 2 de builder-nucleo, builder-app y qa-demo. Otra familia (Google): sirve también como QA de builder-conexiones |
| Cursor CLI | `cursor-agent` (`%LOCALAPPDATA%/cursor-agent/cursor-agent.cmd`) | Plan Free: solo `grok-4.7-*`, `cursor-grok-4.6-*` y `auto` | **Límite agotado** hoy | Último recurso cuando se renueve; comprobar con un prompt corto |
| Kimi Code | `kimi` | `kimi-code/k3.1-pro` | Sin sesión: requiere `kimi login` | No disponible hasta que el usuario inicie sesión |

## Mapa del proyecto

| Concepto | Ruta |
|---|---|
| Plan, tareas previas y punto de reanudación | `.team/PLAN.md` |
| Briefs / handoffs | `.team/briefs/`, `.team/handoffs/` |
| Decisiones | `.team/DECISIONES.md` |
| Evidencia de agentes para el jurado | `docs/AGENTES.md` |
| Instrucciones por harness | `CLAUDE.md` (líder, Claude Code), `.claude/agents/builder-app.md`, `.opencode/agents/*.md` (OpenCode), `AGENTS.md` (Codex y OpenCode) |
| Cómo se lanza cada agente | `CLAUDE.md` → Delegar |
| Aviso al usuario (Telegram) | Comunicador (Hermes, perfil `equipo`): `bash .team/scripts/avisar.sh "orbit" "texto"`; cuándo: avances + qué probar, y preguntas al usuario. Visor: terminal hc `orbit-hermes` |
| Aviso al orquestador | `hc send t8h "hermes: <mensaje>"` (t8h = terminal hc del líder, tab Orbit) |

## Permisos

| Acción | Quién | Por defecto |
|---|---|---|
| Crear rama `t<n>-tema` y commits en ella | builder asignado | permitido |
| Merge de PR a `main` | integrador, con QA `APROBADO` y `check.sh` verde en local (CI no bloquea, D29) | permitido |
| Merge a `main` si el integrador no responde en `<20>` min | builder, con QA `APROBADO` y `check` verde; avisa al integrador | permitido |
| Tag `demo-ok-<n>` y `demo-ok-video` | integrador, con ruta del video verde | permitido |
| Push de la propia rama y abrir PR | agente dueño de la rama | permitido |
| Push directo a `main` | nadie | prohibido (P3) |
| Dependencia de la lista preaprobada | builder | permitido |
| Otra dependencia | builder, con sí del líder | preguntar |
| Cambiar un contrato | integrador, con sí del líder | preguntar |
| Cambiar una regla jurídica o de otro oficio | builder-nucleo, con caso validado | preguntar al usuario |
| Migración destructiva, borrar datos, publicar | usuario | **preguntar siempre** |

## Dependencias preaprobadas

Versión exacta y lockfile versionado. Cualquier otra se pregunta.

- **Rust:** `tokio`, `axum`, `serde`, `serde_json`, `sqlx` (sqlite), `uuid`, `chrono`, `thiserror`, `anyhow`, `tracing`, `rmcp`, `notify`, `ts-rs` o `specta`, `icalendar`, `reqwest`, `tts` (voz del sistema), `rquickjs` (sandbox de Code Mode), `tokio-cron-scheduler` o equivalente (avisos), `tauri` y plugins oficiales (global-shortcut, notification, shell). `<añadir>`
- **JS/TS:** `react`, `react-dom`, `tailwindcss`, `@dnd-kit/*`, `@fullcalendar/*`, `zustand`, `zod`, `date-fns`, `@tauri-apps/*`, cliente oficial del proveedor de LLM elegido. `<añadir>`

## Recursos protegidos

Ningún agente los abre, escribe, detiene ni usa en pruebas:

- `<la base de datos y la configuración que se usarán en la grabación del video>`
- `<.env, credenciales de Google, tokens de ntfy y Telegram: los pone el usuario; nunca se imprimen>`
- `<el calendario real de Google del usuario: en pruebas se usa uno de prueba>`
- `<orquestadores y agentes reales del usuario fuera de lo que diga el brief>`
- `<datos reales de clientes: en la demo solo datos de ejemplo>`

Para probar: copia temporal de datos y puerto propio `<rango>`.

## H. Reglas de hackatón

- **H1 [O]** Nada entra a `main` si deja en rojo un paso de `DEMO.md` que estaba en verde.
- **H2 [O]** Todo atajo deliberado lleva `HUECO: <qué falta>` en el código y va en **Atajos tomados** del handoff. Es la única excepción a L3.3.
- **H3 [O]** Lo simulado se etiqueta como simulado en los datos y en la interfaz.
- **H4 [O]** **Nada simulado aparece en el video.** Un paso de `DEMO.md` solo está en verde si funciona sin datos ni agentes simulados (los datos de ejemplo del seed sí valen, porque son entradas, no resultados).
- **H5 [O]** Cada tarea tiene timebox. Al vencerse se para y se reporta.
- **H6** Funciona > perfecto. Lo que no toca el video ni la seguridad se vuelve hueco, no reintento.
- **H7 [O]** Después del congelamiento solo entran arreglos de la ruta del video.
- **H8 [O]** Los contratos de `CONTRATOS.md` no se cambian por cuenta propia.
- **H9 [O]** `.team/` se sube al repo (menos `backups/`) y no se reescribe su historia: es evidencia y datos del dogfooding.
- **H10 [O]** El producto es para cualquier profesión: ninguna pantalla de la ruta principal exige saber qué es un agente, MCP o una terminal. Lo técnico vive en el apartado de agentes.

## L1. Estructura

- **L1.1 [O]** Respetar el monorepo de `docs/IDEA.md` §22. Carpeta nueva → justificar en el handoff.
- **L1.2 [O]** Cada builder escribe solo en su área.
- **L1.3 [H]** Un archivo, una responsabilidad; archivos de más de ~400 líneas se reportan.
- **L1.4 [H]** Separar dominio, datos y transporte.
- **L1.5 [O]** El código de terceros no se edita sin que la tarea lo pida.

## L2. Diseño

- **L2.1 [O]** El modelo de dominio (`docs/IDEA.md` §6) y `CONTRATOS.md` son la ley.
- **L2.2 [O]** Todo cambio de estado pasa por el bus de eventos y lleva su actor (persona, asistente, agente, regla, conexión).
- **L2.3 [O]** Los tipos compartidos se escriben en Rust y se generan a TypeScript; no se copian a mano.
- **L2.4 [O]** Las reglas de los oficios (festivos, vacancia, términos) son **datos** en `rules/`, no constantes en el código.
- **L2.5** Sin abstracciones especulativas.
- **L2.6 [O]** Un cambio no quita nada que ya funcionaba en la ruta del video.

## L3. Código

- **L3.1 [O]** Nombres en inglés; textos de interfaz en español vía i18n.
- **L3.2 [H]** Funciones cortas y legibles.
- **L3.3 [O]** Sin código muerto ni `console.log` / `println!` de depuración (salvo marcas `HUECO:`).
- **L3.4 [O]** Nada de `unwrap()`, pánicos ni errores tragados en la ruta del video.
- **L3.5 [O]** Dependencias: solo las preaprobadas sin preguntar.
- **L3.6** UTF-8 y LF. No reformatear archivos ajenos a la tarea.
- **L3.7 [O]** Archivos generados (tipos TS) no se editan a mano.

## L4. Seguridad (no se relaja)

- **L4.1 [O]** Cero secretos en el código ni en logs.
- **L4.2 [O]** Validar toda entrada externa: eventos de agentes, webhooks, llamadas MCP, archivos del puente, respuestas del LLM antes de convertirlas en acciones.
- **L4.3 [O]** Consultas parametrizadas; nunca concatenar SQL ni comandos de shell con datos de entrada.
- **L4.4 [O]** API y MCP solo en `127.0.0.1`, con token local, rechazando `Host` / `Origin` ajenos.
- **L4.5 [O]** Nada ejecuta comandos que vengan de agentes, del LLM o de datos sin aprobación explícita del usuario.
- **L4.6 [O]** Aprobaciones remotas (ntfy, Telegram) con token firmado, de un solo uso y con caducidad.
- **L4.7 [O]** Ningún dato personal del usuario ni de sus clientes en peticiones externas salvo al LLM elegido, y la app avisa cuando lo usa.
- **L4.8 [O]** El puente de archivos solo lee la carpeta configurada; rutas validadas, sin `..` ni enlaces fuera de ella.
- **L4.9 [O]** El puente solo escribe en el archivo de respuestas configurado, en modo agregar, y nunca ejecuta lo que dice una pregunta.
- **L4.12 [O]** Las claves de API del modelo de la persona se guardan solo en el llavero del sistema operativo, nunca se escriben en la base de datos, logs, handoffs ni `.team/`, y solo se envían al proveedor elegido. En la demo se usa una clave del equipo configurada igual que la de un usuario.
- **L4.11 [O]** Code Mode: el sandbox no tiene red, disco, procesos ni acceso a otra cosa que el objeto `orbit`; tiene límites de tiempo, memoria y operaciones; usa los permisos del actor; corre en modo ensayo por defecto; los scripts de agentes que superen el umbral se vuelven aprobación; todo script queda en el historial.
- **L4.10 [O]** La voz no lee nombres de clientes o pacientes ni datos sensibles salvo que la persona lo active; los avisos respetan las horas de silencio.

## L5. Pruebas

- **L5.1 [O]** El motor de vencimientos tiene pruebas por regla, incluidos los casos validados por un abogado. Un cambio de regla sin caso de prueba es `BLOQUEANTE`.
- **L5.2 [H]** Cada otro cambio de comportamiento tiene al menos una prueba; si no da el tiempo, hueco `falta-prueba`.
- **L5.3 [O]** Cada entrega se verifica contra los pasos de `DEMO.md` que toca.
- **L5.4 [O]** Ninguna prueba se borra, salta o debilita para que pase.
- **L5.5 [O]** La ruta del video se prueba sobre build fresco.

## L6. Git

- **L6.1** Commits pequeños, Conventional Commits, asunto ≤ 72 caracteres. Idioma: inglés.
- **L6.2 [O]** No subir builds, dependencias, `.env`, credenciales ni bases de datos.
- **L6.3 [O]** Con atribución a IA en commits (`Co-Authored-By` del modelo que escribió el cambio): es evidencia de uso de agentes.
- **L6.4 [O]** Nunca `--no-verify`, `push --force` ni reescribir historia de `main`.

## L7. Base de datos

- **L7.1 [O]** Una migración aplicada no se modifica; los cambios van en una nueva.
- **L7.2 [O]** Las migraciones corren sobre una BD vacía. Los datos de ejemplo van en el seed, con nombres claramente ficticios.

## L8. Interfaz

- **L8.1 [O]** Estados vacío, carga y error en las pantallas del video.
- **L8.2 [O]** Todo vencimiento calculado muestra cómo se calculó (norma, días contados, días excluidos).
- **L8.3 [H]** Contraste legible, foco visible y teclado en lo que se muestra.
- **L8.4 [H]** Sin desbordamiento en el ancho de la grabación: `<1280 / 1920 px>`.

## L9. Contenido de terceros

- **L9.1 [O]** Iconos, fuentes e imágenes con origen y licencia registrados.
- **L9.2 [O]** Tablas de festivos y vacancia con fuente citada en `rules/`.
- **L9.3 [O]** Se respetan los límites de las APIs (HTTP 429): se espera, no se elude.

## P. Reglas propias

> Crece durante la hackatón: `P1`, `P2`… con [O] o [H] y su motivo. Prevalece sobre L1-L9.

- **P1 [O]** Cada agente que cambia código trabaja en **su** git worktree persistente bajo `../orbit-wt/`, nunca en el árbol principal (integrador: el clon principal para merges). Un worktree por agente, no por tarea: cada tarea nueva es una rama nueva en ese mismo worktree (`git fetch && git switch -c <rama> origin/main`, o apilada sobre una rama pendiente). Hoy: builder-app → `t4b-app`, builder-nucleo → `t2-core` (y `t8-bridge` hasta que entre #10), builder-conexiones → `t5-assistant`, qa-demo → `qa` (checkout por commit). Al fusionarse una rama, su worktree sobrante se borra. No se comparte `CARGO_TARGET_DIR` (C10). Motivo: varios harnesses en paralelo, y cada worktree nuevo recompila Tauri desde cero (~7 min, ~2 GB, disco al 100 %; D30, C11). `.team/` se escribe siempre en el repo principal.
- **P3 [O]** Todo cambio entra a `main` por pull request en GitHub (`MarcozVD/orbit`, público): rama `feat/t<n>-<tema>`, `fix/t<n>-<tema>` o `docs/…` / `chore/…` → `git push -u origin <rama>` → `gh pr create` (título Conventional Commits, cuerpo con enlace al handoff) → QA `APROBADO` + `bash scripts/check.sh` verde en local → el integrador hace `gh pr merge --merge --delete-branch` (el CI de GitHub corre en cada PR pero no bloquea el merge, D29; si sale rojo después, se arregla de inmediato con un PR `fix/`). Nadie hace push directo a `main`. Motivo: decisión del usuario (D15); el historial de PR es evidencia para el jurado.
- **P2 [O]** Las entregas de builder-conexiones pasan, además de qa-demo, una revisión de seguridad (L4) por un subagente Claude de solo lectura. Motivo: qa-demo y builder-conexiones son la misma familia (DeepSeek); ver D2.
- **P4 [O]** Disco: cada vez que un PR se fusiona o se cierra, el integrador borra en el mismo paso la rama (local y remota), el `target/` de Rust del worktree que la construyó y el de `qa`, y cualquier worktree o copia temporal de QA de ese PR (`git worktree remove --force` + `git worktree prune`). Cualquier agente que vea menos de 15 GB libres en C: lo avisa en `canal.md` antes de compilar. Nunca se borra `node_modules` de un worktree activo ni nada fuera de `target/`, worktrees temporales y artefactos de build. Motivo: disco lleno (0 MB) el 2026-12-11 04:00 con ~46 GB en `target/`; decisión del usuario (D55).
