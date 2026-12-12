# Huecos

> Pasada **T46** (documentación y cierre), 2026-12-11 11:15. Base `main` @ **`a7c5a3a`** (local = `origin`; `check.sh` EXIT 0, desktop **157/157**, shared 3/3, Rust ok; integrador 09:58). Ya dentro: **#21** `9c60e8e` (squash D47), **#22** `0273d00` (H70 corregido en `867ed77`), **#23** `75bf60b`, **#25** `7841e6e`, **#26** (MCP/T12), **#27/#30**, **#32**, **#33/#34**, **#36–#40** y **#35**. Pendientes de merge: **#42** (T44), **#43** (T37, 167/167) y **#44** (T41, apilado sobre #43).
> Fuentes: handoffs **T29, T34, T35, T37, T41, T44**; `canal.md` hasta 11:15; `DECISIONES.md` (D65); `.team/log.md`; y revisión de `main` por lectura (`rg`/lectura de archivos). Lo verificado por lectura **no está ejecutado** salvo que se diga.
> Pasada **R5** (Orbit por oficio, D77/T51), 2026-12-11: añade **H109–H112** desde `docs/ORBIT-POR-OFICIO.md`; nada tapado ni descartado en esta pasada.
> Pasada **T59** (README «Futuro», D89), 2026-12-12: base `main` @ **`bd474b2`** (verificado por lectura de archivos; `check.sh` no se ejecutó en esta pasada). Añade **H113** (nube sin despliegue ni integración); actualiza **H66** (Dictar/Hablar ya están en `main`; falta adjuntar) y **H83** (la salida hablada ya existe; quedan Code Mode y onboarding conversacional).
> Pasada **T58** (11 huecos de la demo, D89), 2026-12-12: base `main` @ **`bd474b2`**. Cierra con evidencia H71, H72, H96, H97, H98, H99, H100 y H103 (pruebas nuevas, `check.sh` EXIT 0 y los pasos 3/5 ejecutados con el modelo real). H102 queda parcial (motor, aviso con `space_id` y filtro puro hechos; falta cableado de interfaz, Opus). H101 y H69 siguen abiertos: NO EJECUTADO en el entorno del builder (Deska 2.10.0 sí localizado).
> Rondas anteriores: `huecos-r1` y `huecos-r2` (base `75bf60b`). IDs `H1…H113`; ninguno se reutiliza.

## Resumen
| Severidad | Abiertos | ¿Afectan la demo? |
|---|---|---|
| alta | 2 | 1 |
| media | 27 | 2 |
| baja | 37 | 0 |
| **Total** | **66** | **3** |

Tapados: 26 · Descartados: 11.

## Prioridad post-hackatón
> Criterio: seguridad → lo simulado o ausente que el producto real necesita → lo que vería un usuario → deuda y mejoras; dentro de cada grupo, menor esfuerzo primero.
> **Bloqueaba la grabación (D65/D89); estado al 12 dic tras T58:** cerrados **H96, H97, H100, H103, H99, H98, H71 y H72**. Quedan en la ruta del video **H101** (toast nativo sin observar: NO EJECUTADO, requiere build instalado y captura manual), **H102** (falta cablear el filtro por perfil en la interfaz, Opus) y **H69** (Deska 2.10.0 localizado, falta probar el panel dentro de Deska). Decisión de la persona: H78 (rama de Telegram).

1. H55 — Respuesta del asistente como texto, sin prueba con HTML (media, S) — seguridad
2. H9 — CSP del shell Tauri en `null` (media, S) — seguridad
3. H75 — El toast de pregunta muestra el texto completo del agente (media, S) — seguridad
4. H12 — Límite de frecuencia en `/api/assistant/*` (media, M) — seguridad
5. H78 — Id personal de chat en el historial de la rama `feat/t9-telegram` (media, S) — seguridad; decide la persona
6. H4 — Validación jurídica de los 7 casos de términos y de la tabla de festivos (alta, M) — datos del producto
7. H96 — Paso 3: la frase del guion no dispara la cadena (alta, M) — demo
8. H97 — Paso 5: duplica el pendiente, fechas erróneas y no llega a `plan_blocks` (alta, M) — demo
9. H100 — Seed caducado para grabar después del 10-12 (alta, S) — demo
10. H103 — El 429 de Groq corta las cadenas; #43 sin fusionar (alta, M) — demo

Fuera del top 10, en la ruta del video: H101, H72, H99, H98, H102, H71, H69 (solo 6b). Producto sin demo: H80 (Google/ICS), H83 (Code Mode/onboarding conversacional), H60 (landing), H113 (nube de cuentas), H66 (adjuntos), H107 (fallback), H108 (datos de oficio), H109 (menú por perfil), H110 (pre-acciones), H111 (paquete de ingeniero de sistemas), H112 (espacios y perfiles propios).

## Abiertos

### H1 · La calculadora del tablero envía `amount`/`unit` con `rule_id` y el motor rechaza los términos de otra pareja
- **Tipo:** bug-conocido · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/modules.tsx:121` (`main`: `{ start_date, amount: n, unit, calendar: "co-judicial", rule_id }`) · `crates/rules/src/calendar.rs:172-175` (`RuleMismatch`) · `rules/co/lawyer/terms.json:28-54` · T19
- **Qué falta:** el asistente ya no envía cantidad ni unidad junto a `rule_id` (D40), pero la calculadora del tablero sí; `contestacion-verbal` (20 días) o «Cómputo por meses» devuelven 422 si la pareja no casa.
- **Cómo taparlo:** al elegir regla, enviar solo `start_date` + `rule_id`, o rellenar cantidad y unidad desde la regla. Probar `contestacion-verbal` y meses.
- **Esfuerzo:** S
- **Origen:** handoff T5 y T19, QA T5, D40
- **Estado:** abierto (asistente tapado en #14; calculadora sin tapar en `main`)

### H4 · Los 7 casos de términos siguen `pending-lawyer`
- **Tipo:** falta-prueba · **Severidad:** alta · **¿Afecta la demo?:** no
- **Dónde:** `rules/tests/cgp-business-days.json:5` · `rules/tests/calendar-units.json:2` · `crates/rules/tests/fixtures.rs:50` (marca `HUECO:`) · `rules/co/**` · T3, T44
- **Qué falta:** validación por un abogado colombiano de fechas, exclusiones, norma y festivos (posible festivo faltante: Nuestra Señora del Rosario de Chiquinquirá, 2026-07-13 / 2027-07-12). T44 añade la misma deuda para la tabla DIAN (`pending-accountant`) y los módulos médicos. Toda la tabla de vacancia y festivos sigue sin validar.
- **Cómo taparlo:** revisión externa y sustituir `validated_by` por nombre y fecha de quien valida.
- **Esfuerzo:** M
- **Origen:** handoff T3 y QA T3; handoff T44
- **Estado:** abierto

### H6 · `POST /api/agent-events` (§5) no existe
- **Tipo:** deuda (contrato sin implementar) · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `CONTRATOS.md` §5 · `crates/api/src/lib.rs:122-160` (sin la ruta; verificado en `main`) · T18
- **Qué falta:** el webhook genérico para orquestadores que no hablan MCP. El puente, el MCP y el WebSocket cubren la demo; el contrato lo promete.
- **Cómo taparlo:** implementar la ruta con la validación de §5 (actor agente, `events[]`, idempotencia) y una prueba HTTP.
- **Esfuerzo:** M
- **Origen:** T18 (`NO EJECUTADO`) y `CONTRATOS.md` §5
- **Estado:** abierto

### H7 · La forma real de `rules/` no es la de `CONTRATOS.md` §7
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `rules/co/holidays/2026.json` · `rules/co/judicial-recess.json` · `rules/co/lawyer/terms.json` · `rules/tests/*.json` frente a §7 · T3
- **Qué falta:** §7 documenta arrays `[{date,label,source}]` / `[{from,to,…}]`; los archivos usan `{source,data:{…}}` y `{source,cases:[…]}`. Funciona, pero el siguiente consumidor (Deska, Code Mode) leerá §7.
- **Cómo taparlo:** actualizar §7 a la forma real (o migrar los JSON) antes de que otro consumidor los lea.
- **Esfuerzo:** S
- **Origen:** QA T3
- **Estado:** abierto

### H8 · `UpdateItem` omite `calculation_id` y `estimated_minutes`, y la API no lo usa
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/core/src/item.rs:119-120` y `:133-149` · `crates/api/src/routes/items.rs:90-101` · `crates/store/src/items.rs:11` · T1/T2
- **Qué falta:** una sola verdad del PATCH (L2.3): hoy hay tres formas y el tipo compartido perdería dos campos editables.
- **Cómo taparlo:** añadir los dos campos a `UpdateItem` y hacer que la API y el store lo consuman.
- **Esfuerzo:** S-M
- **Origen:** QA #9
- **Estado:** abierto

### H9 · CSP del shell Tauri en `null`
- **Tipo:** seguridad · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src-tauri/tauri.conf.json:29` (`"csp": null`, verificado) · T1
- **Qué falta:** política de contenido; con el shell local el riesgo es bajo, pero no hay defensa si la webview carga algo inesperado.
- **Cómo taparlo:** CSP mínima (`default-src 'self'`; `connect-src` a `127.0.0.1` y `tauri.localhost`) y probar la app empaquetada.
- **Esfuerzo:** S
- **Origen:** QA T1
- **Estado:** abierto

### H10 · `calculation_id` nulo si el vencimiento se calcula antes de crear el ítem
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/assistant/tools.ts` (`compute_deadline`/`create_item`; marca HUECO: sí) · T5
- **Qué falta:** la calculadora pura no devuelve el `Calculation` persistido; si el modelo llama `compute_deadline` antes de `create_item`, el ítem queda sin vínculo.
- **Cómo taparlo:** forzar el orden «crear ítem → calcular» en el prompt/herramientas, o que la ruta pura devuelva un borrador enlazable.
- **Esfuerzo:** S
- **Origen:** handoff T5 (atajos)
- **Estado:** abierto

### H11 · `schedule_block` no envía `source_item_id`
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/assistant/tools.ts` (`schedule_block`; T37 dejó de anunciar `source_item_id` al modelo) · T5, T37
- **Qué falta:** el bloque creado no queda ligado al ítem que lo origina; `block.scheduled` sí lleva `source_item_id` (§11), pero `CreateItem` no.
- **Cómo taparlo:** ruta específica de bloque o campo en el contrato; o emitir `block.scheduled` con el vínculo desde el asistente.
- **Esfuerzo:** S
- **Origen:** handoff T5 (atajos) y T37
- **Estado:** abierto

### H12 · Sin límite de frecuencia en `/api/assistant/chat` y `/api/assistant/test`
- **Tipo:** seguridad · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/llm/src/routes.rs` (verificado: sin límite en `crates/llm/src`) · T5-seguridad, T41
- **Qué falta:** con el token válido, la webview puede gastar la cuota de Groq sin tope. T41 añade una **cola en el cliente** (`rateLimit.ts`), que no protege a la API de un cliente malicioso.
- **Cómo taparlo:** token bucket por ejecución/minuto en el servidor, con un límite amplio que no corte la demo.
- **Esfuerzo:** M
- **Origen:** T5-seguridad (MENOR) y handoff T41
- **Estado:** abierto

### H13 · `CreateProject` no tiene campos en §3
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/api/types.ts:14` (marca HUECO: sí) · `crates/core` sin `CreateProject` · T4b
- **Qué falta:** se envía `{name, space_id, description?, status?}` sin contrato; el tipo generado no existe.
- **Cómo taparlo:** fijar los campos en §3, escribirlos en `orbit-core` y usarlos desde la app.
- **Esfuerzo:** S
- **Origen:** T4b y QA T4b
- **Estado:** abierto

### H14 · §11 no dice cómo se guarda un bloque sugerido
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/lib/today.ts:20,42` (marca HUECO: sí) · `packages/ui/src/types.ts:21` · T4b
- **Qué falta:** sugerido/aceptado/descartado se codifican como `backlog/todo/cancelled`, reutilizando estados de tarea.
- **Cómo taparlo:** definir en §11 (campo o estado propio) y alinear app y API.
- **Esfuerzo:** S
- **Origen:** T4b y QA T4b
- **Estado:** abierto

### H15 · Textos de `packages/ui` embebidos, fuera de i18n (L3.1)
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/src/today/AssistantBar.tsx:34-35,43` · `packages/ui/src/shell/Sidebar.tsx:159,186` · `packages/ui/src/today/DeadlineCard.tsx:54` · `packages/ui/src/today/TodayHeader.tsx:2-4` · `packages/ui/src/today/TodayScreen.tsx:67` · T4a
- **Qué falta:** `apps/desktop/src/i18n.ts` existe, pero el paquete de UI escribe español literal en varios componentes (L3.1 es [O]).
- **Cómo taparlo:** recibir los textos por props desde la app o crear un i18n del paquete.
- **Esfuerzo:** M
- **Origen:** QA T4a
- **Estado:** abierto

### H17 · La calculadora de T19 fija `co-judicial` y lista reglas por id
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/modules.tsx:121,149` (calendario fijo; reglas desde `profile.rule_ids`) · T19
- **Qué falta:** no hay endpoint que liste reglas con nombre; el calendario va fijo y las reglas salen de `profile.rule_ids`.
- **Cómo taparlo:** endpoint `GET /api/rules` (calendario, nombre, norma, amount/unit) y usarlo en el módulo.
- **Esfuerzo:** M
- **Origen:** T19 (atajos)
- **Estado:** abierto

### H19 · `docs/IDEA.md:394` todavía usa `proyecto.creado`
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `docs/IDEA.md:394` (verificado) · T1/D25
- **Qué falta:** el ejemplo del workflow usa el nombre viejo en español; el catálogo (D25) está en inglés. `IDEA.md` es fuente: lo decide el líder.
- **Cómo taparlo:** cambiar el ejemplo a `item.created` (o el evento correcto).
- **Esfuerzo:** S
- **Origen:** T1, QA T1 y canal
- **Estado:** abierto

### H20 · `rules` se declara por `path` en vez de `{ workspace = true }`
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/api/Cargo.toml:21` · `crates/cli/Cargo.toml:23` (`rules = { path = "../rules" }`) · falta `rules` en `[workspace.dependencies]` · T2
- **Qué falta:** §0 pide dependencias por workspace; funciona, pero el crate no se declara en la raíz.
- **Cómo taparlo:** añadir `rules = { path = "crates/rules" }` a `[workspace.dependencies]` y cambiar los dos consumidores.
- **Esfuerzo:** S
- **Origen:** QA T2 («Para huecos»); no declarado en T2 (aviso de H2)
- **Estado:** abierto

### H21 · Listados y `/api/events` sin paginar
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/api/src/lib.rs:119` (marca HUECO: sí) · `crates/api/src/routes/mod.rs:179` · T2
- **Qué falta:** los listados y el log de eventos devuelven todo; con datos reales crecerá sin límite.
- **Cómo taparlo:** `limit`/`cursor` en los listados y en `/api/events`.
- **Esfuerzo:** M
- **Origen:** handoff T2 y QA T2
- **Estado:** abierto

### H22 · `ApiError::bad_request()` degrada 422→400 en `PATCH`/`move`/`projects`
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/api/src/routes/items.rs:95,100,120` · T2
- **Qué falta:** el contrato no fija el código exacto para algunos errores y se fuerza 400; coherente con §3, pero conviene documentarlo.
- **Cómo taparlo:** anotar el criterio en §3 (400 vs 422) o unificar el mapeo.
- **Esfuerzo:** S
- **Origen:** QA T2
- **Estado:** abierto

### H23 · El código de éxito de los `POST` no está en §3
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `CONTRATOS.md` §3 · `crates/api/src/routes/items.rs` (`POST /api/items` → 201) · T2
- **Qué falta:** §3 solo lista errores; los `POST` devuelven 201.
- **Cómo taparlo:** añadir la columna «éxito» a la tabla de §3.
- **Esfuerzo:** S
- **Origen:** QA T2
- **Estado:** abierto

### H24 · `playwright` como devDependency fuera de la lista aprobada
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/package.json:34` (verificado) · T4a
- **Qué falta:** el brief lo autorizaba («Playwright o playwright-cli»), pero no está en D18/D26.
- **Cómo taparlo:** anotarlo en Dependencias o quitarlo del paquete (solo se usa para capturas).
- **Esfuerzo:** S
- **Origen:** QA T4a
- **Estado:** abierto

### H25 · Iconos sintéticos generados desde un PNG
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src-tauri/icons` · T1
- **Qué falta:** identidad visual; Tauri 2 en Windows exige `icon.ico` para compilar.
- **Cómo taparlo:** `pnpm --filter desktop tauri icon <png>` con los assets definitivos.
- **Esfuerzo:** S
- **Origen:** handoff T1 (atajos)
- **Estado:** abierto

### H26 · `unused_dependencies` y `unused_workspace_dependencies` en `allow`
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `Cargo.toml:45-46` (`[workspace.lints.cargo]`) · T1
- **Qué falta:** los crates stub aún no usan sus deps; el `allow` tapa deps muertas en todo el workspace.
- **Cómo taparlo:** quitar el `allow` cuando los crates tengan cuerpo y limpiar las deps sin uso.
- **Esfuerzo:** S
- **Origen:** handoff T1 y QA T1
- **Estado:** abierto

### H27 · En navegador, los eventos se leen con sondeo cada 3 s en vez de WebSocket
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/notify/useOrbitEvents.ts:7,38` (`POLL_MS = 3000`) · T18
- **Qué falta:** un WebSocket de navegador no puede enviar `X-Orbit-Token`; dentro de Tauri sí se usa el evento.
- **Cómo taparlo:** aceptar el token por subprotocolo o query en `/ws` (CONTRATO) y usar WebSocket también en navegador.
- **Esfuerzo:** M
- **Origen:** T18 (atajos)
- **Estado:** abierto

### H28 · Tipos `OrbitEvent` y `Notice` escritos a mano
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/api/types.ts:25` (marca HUECO) · `apps/desktop/src/notify/mapping.ts:102` (marca HUECO) · T18
- **Qué falta:** `Event` y `Notice` no están en los tipos generados; el mapeo los lee de forma defensiva.
- **Cómo taparlo:** publicar `Event` y `Notice` en `orbit-core`/TS y sustituir los tipos manuales.
- **Esfuerzo:** S-M
- **Origen:** T18 (atajos)
- **Estado:** abierto

### H29 · Sileo muestra un aviso por posición: uno nuevo reemplaza al anterior
- **Tipo:** ux · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/notify/notify.tsx` (PR #13, en `main`) · T18
- **Qué falta:** una pregunta persistente puede quedar tapada por un aviso posterior en la misma esquina.
- **Cómo taparlo:** apilar avisos con otro componente o reservar una posición para preguntas.
- **Esfuerzo:** M
- **Origen:** T18 (preguntas abiertas)
- **Estado:** abierto

### H30 · `ErrorBoundary` solo hace `console.error` (sin reporte)
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/components/ErrorBoundary.tsx:14` (marca HUECO: sí) · T18
- **Qué falta:** si la UI falla en la máquina de la persona, no queda rastro más allá de la consola.
- **Cómo taparlo:** registrar en un archivo de log local o en el servicio que se elija.
- **Esfuerzo:** S
- **Origen:** T18 (atajos)
- **Estado:** abierto

### H32 · `TodayData`/`ScreenState` quedan sin uso tras el tablero
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/src/types.ts:39-50` · T19
- **Qué falta:** el tablero no usa esos tipos; se dejan para no tocar más de lo pedido.
- **Cómo taparlo:** borrarlos.
- **Esfuerzo:** S
- **Origen:** T19 (atajos)
- **Estado:** abierto

### H34 · La propuesta de bloques usa una franja fija de 08:00 a 18:00
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/notify/src/plan.rs:72` · `crates/notify/src/lib.rs:126` y `:54` (silencio 22:00–07:00 fijo) · T13
- **Qué falta:** la jornada y el silencio están fijos; no hay preferencia de la persona ni por perfil. Sin marca `HUECO:` (aviso de H2).
- **Cómo taparlo:** preferencias por persona/perfil (horario, fines de semana) y contrato. Ver H73.
- **Esfuerzo:** M
- **Origen:** T13
- **Estado:** abierto

### H38 · El token de la UI en modo navegador viaja por `VITE_ORBIT_TOKEN` en `.env.local`
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/api/config.ts:26` · T4b
- **Qué falta:** es un token efímero en un archivo gitignored y la API escucha en `127.0.0.1`; aceptable para la demo, pero la UI no debe servirse en otro host con este mecanismo.
- **Cómo taparlo:** mantener el comando `api_config` de Tauri como única vía o servir la UI solo en local.
- **Esfuerzo:** S
- **Origen:** QA T4b
- **Estado:** abierto

### H50 · La calculadora del tablero muestra un `Calculation` que no existe en la API
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/modules.tsx:125` (`id: ""`, `item_id: ""`) · T19
- **Qué falta:** el endpoint puro devuelve `DeadlineResult` y el módulo lo envuelve en un `Calculation` con ids vacíos para pintar `DeadlineExplanation`. La explicación es real, pero el objeto no está persistido. No figura en la tabla de atajos de T19.
- **Cómo taparlo:** usar el endpoint por ítem cuando haya ítem, o separar el tipo de presentación del `Calculation` persistido.
- **Esfuerzo:** S
- **Origen:** lectura del código (T19), no declarado — aviso de H2
- **Estado:** abierto

### H52 · `RulesError` lleva los mensajes en español embebidos
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/rules/src/lib.rs:11-40` · T3
- **Qué falta:** si esos mensajes llegan a la interfaz, no pasan por i18n (L3.1). Hoy la API los devuelve y la UI los muestra tal cual.
- **Cómo taparlo:** mapear a códigos estables y traducir en la capa de presentación.
- **Esfuerzo:** M
- **Origen:** QA T3 («Para huecos»)
- **Estado:** abierto

### H53 · §1/§11 declaran siete `NoticeKind` y el motor solo emite dos
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/core/src/notice.rs:11-18` · `crates/notify/src/lib.rs` · `CONTRATOS.md` §1/§11 · T13, T22
- **Qué falta:** `calendar_clash`, `block_lost`, `pending_question` y `pending_approval` no tienen emisor. `reminder` ya está en `main` (#22). El contrato no dice cuáles están implementados.
- **Cómo taparlo:** emitirlos en sus tareas o anotar en §11 cuáles están implementados.
- **Esfuerzo:** S
- **Origen:** QA T13; D43/T22
- **Estado:** abierto (actualizado: `reminder` ya en `main` tras #22)

### H55 · No está verificado que la respuesta del asistente se pinte como texto
- **Tipo:** seguridad · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/components/AssistantHost.tsx` y `packages/ui/src/assistant/animated-ai-chat.tsx` · `crates/llm` devuelve el contenido del modelo
- **Qué falta:** verificado por lectura en `main`: no hay `innerHTML` ni `dangerouslySetInnerHTML` en `apps/` ni `packages/` (grep). Falta la **prueba** con HTML en la respuesta del modelo y comprobarlo en la ventana Tauri. Tampoco hay prueba del aviso de privacidad (aunque H3 ya está pintado).
- **Cómo taparlo:** añadir una prueba con HTML en la respuesta y confirmar que se muestra literal.
- **Esfuerzo:** S
- **Origen:** T5-seguridad (MENOR abierto, ronda 2)
- **Estado:** abierto (parcial: sin `innerHTML`; falta prueba)

### H60 · «Cambiar plan» sigue desactivado: la landing existe pero no está publicada
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/config.ts:1-5` (marca HUECO: sin URL) · `apps/desktop/src/views/PageViews.tsx:155,173-176` · `apps/landing/` (T28, con `dist/` compilado) · T23, T28
- **Qué falta:** D49 fijó Gratis 0 USD, Pro 10 USD/mes, Equipos 7 USD/persona/mes, la app los muestra en Cuenta y la landing está construida en `apps/landing`; falta **publicarla** y fijar `VITE_ORBIT_LANDING_URL`. Mientras no haya URL, el botón queda desactivado y lo dice. Abrir el navegador desde Tauri usa `window.open` (no el plugin opener).
- **Cómo taparlo:** publicar `apps/landing/dist` y fijar la variable en el build; comprobar que el botón abre la página real.
- **Esfuerzo:** M
- **Origen:** D49, brief T23 y `PLAN.md`
- **Estado:** abierto

### H61 · El módulo Agentes sondea en vez de escuchar eventos
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/AgentsModule.tsx` (`POLL_MS`; verificar en `main`) · T20
- **Qué falta:** no escucha `run.*`/`question.*` del bus; una pregunta o un avance tardan en verse. Declarado sin marca `HUECO:` (QA T20).
- **Cómo taparlo:** engancharlo a `useOrbitEvents` con el sondeo como respaldo.
- **Esfuerzo:** M
- **Origen:** handoff T20 (atajos) y QA T20
- **Estado:** abierto

### H62 · Las tarjetas de Agentes no tienen tope de alto
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/AgentsModule.tsx` · T20
- **Qué falta:** con muchas preguntas la lista crece sin límite; no se pidió colapsar las respondidas. Declarado sin marca (QA T20). T35 añade filtros e historial, pero no un tope general.
- **Cómo taparlo:** colapsar o paginar las respondidas y dar un alto máximo con desplazamiento.
- **Esfuerzo:** S
- **Origen:** handoff T20 y QA T20
- **Estado:** abierto

### H63 · El onboarding casa el oficio solo contra el nombre del perfil
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/lib/trade.ts:22-33` (sin marca `HUECO:`) · T20
- **Qué falta:** «soy abogada litigante» funciona por prefijo de palabra, pero sin sinónimos («jurista», «derecho») ni vocabulario del perfil; cualquier frase que no comparta una palabra de 4+ letras falla. Declarado sin marca (QA T20).
- **Cómo taparlo:** campo de sinónimos/palabras clave en los datos del perfil y ampliar la coincidencia.
- **Esfuerzo:** S
- **Origen:** handoff T20 y QA T20
- **Estado:** abierto

### H64 · `Board.buildInView` deja `loading` si el tablero por defecto tiene 0 módulos
- **Tipo:** bug-conocido · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/ViewScreen.tsx` / `view-layout.ts` (antes `Board.tsx:141-153`) · T20
- **Qué falta:** el `forEach` que arma los módulos no corre con una lista vacía y `loading` se queda en `true`. Hoy no es alcanzable, pero un perfil o sección sin módulos lo destapa. Hallazgo de QA T20; verificar con el motor de T33.
- **Cómo taparlo:** marcar `loading = false` también cuando no hay módulos, y una prueba con lista vacía.
- **Esfuerzo:** S
- **Origen:** QA T20 (SUGERENCIA por lectura)
- **Estado:** abierto (revisar con `ViewScreen`)

### H65 · `notify/mapping.ts` vigila `question.created`, que no está en §2
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/notify/mapping.ts:78-79,129-130` · `apps/desktop/src/board/NoticeBridge.tsx:55` · `.team/CONTRATOS.md` §2 (`question.received`) · T18, T22
- **Qué falta:** la rama `question.created` es muerta; el evento real es `question.received`. `main` mantiene ambos nombres; no rompe, pero contrato y código divergen.
- **Cómo taparlo:** quedarse con el nombre del contrato y una prueba con el evento real.
- **Esfuerzo:** S
- **Origen:** QA T18/T19; brief T22
- **Estado:** abierto

### H66 · El chat no adjunta archivos; «Dictar»/«Hablar» ya están en `main`
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/src/assistant/animated-ai-chat.tsx:317-318` (adjuntar `disabled`, marca `HUECO:`) · `apps/desktop/src/shell/AssistantPanel.tsx:379-395` (Dictar/Hablar) · T41 (#44, en `main`), T21, T55
- **Qué falta:** adjuntar archivos sigue desconectado del asistente y se muestra deshabilitado. Dictar (texto a la caja, no envía) y Hablar (conversación por voz) de T41 ya están en `main`, y T55 añadió la respuesta hablada con la voz local del sistema.
- **Cómo taparlo:** conectar adjuntos al asistente (leer el archivo y pasarlo como texto al modelo); mantener la marca `HUECO:` hasta entonces.
- **Esfuerzo:** M
- **Origen:** handoff T21, QA T21, handoff T41 y T55
- **Estado:** abierto (solo adjuntos; voz de entrada y salida ya en `main`)

### H67 · T21 queda sin la animación de la barra (1075), y T20/T23 sin sus componentes de 21st.dev
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/src/shell/sidebar-nav.tsx` (sin animación 1075) · formulario 5689 · Pricing 6247 · D39/D44/D45 · T21, T23
- **Qué falta:** el plegado a íconos con apertura al pasar el ratón llega con la animación 1075 (MIT), que se descarga el viernes 19:00. Igual el formulario de inicio y la sección de precios. `NO EJECUTADO` en T21/T23.
- **Cómo taparlo:** integrar 1075, 5689 y 6247 cuando el cupo lo permita; si no llegan, dejarlo así (no bloquea).
- **Esfuerzo:** S
- **Origen:** handoff T21/T23 y D45
- **Estado:** abierto

### H69 · Deska: la instalación no se localiza y el panel no está probado en Deska real (paso 6b)
- **Tipo:** falta-prueba · **Severidad:** media · **¿Afecta la demo?:** sí (solo 6b)
- **Dónde:** `apps/deska/` (en `main`) · PR #25 @ `cf5e3ba` (mergeado `7841e6e`) · `.team/handoffs/T17-builder-nucleo.md` · T17
- **Qué falta:** los community panels exigen Deska ≥ 1.26.0; el 12 dic T58 localizó **Deska 2.10.0** en `%LOCALAPPDATA%\Programs\deska\Deska.exe`, así que el bloqueo de instalación ya no existe. Falta cargar `apps/deska/dist/` en Deska real, probar `compute_deadline` por su MCP y guardar captura. QA aprobó #23 con 2 MAYOR: 6b sin evidencia en Deska real. El SDK simulado de Edge no está declarado en atajos.
- **Cómo taparlo:** construir `apps/deska/dist`, cargarlo en Deska 2.10.0, probar `compute_deadline` por el MCP de Deska y guardar captura.
- **Esfuerzo:** L
- **Origen:** handoff T17, QA T17, canal 00:11 y log 00:05; T58 (instalación localizada)
- **Estado:** abierto (instalación localizada el 12 dic; falta la prueba manual en Deska real)

### H71 · El toast de Windows sale como «Windows PowerShell» en un build sin empaquetar
- **Tipo:** ux · **Severidad:** media · **¿Afecta la demo?:** sí, si se graba en modo dev (`cargo run` / `tauri dev`); paso 4
- **Dónde:** `apps/desktop/src/notify/desktop.ts:65-67` (HUECO declarado) · handoff T22 · T29
- **Qué falta:** el AUMID de Windows solo queda registrado al instalar; en desarrollo la notificación sale con el nombre de la consola. T29 confirmó el HUECO. El contenido y el clic son de Orbit.
- **Cómo taparlo:** grabar el paso 4 con el build instalado (`tauri build`, MSI/NSIS) o registrar el AUMID del binario; decidirlo antes de grabar.
- **Esfuerzo:** S
- **Origen:** handoff T22, QA T29 y marca en código
- **Estado:** cerrado por decisión el 12 dic (T58): se graba con el **build instalado** (MSI/NSIS), que registra el AUMID; el HUECO del código sigue solo para dev. Documentado en `docs/DEMO-GUION.md` y `README.md`.

### H72 · El paso 4 depende de un tick de demo que solo existe en build de desarrollo o con modo demo
- **Tipo:** atajo · **Severidad:** alta · **¿Afecta la demo?:** sí (paso 4)
- **Dónde:** `POST /api/notices/tick` (`crates/api/src/lib.rs`: montado solo con `demo || cfg!(debug_assertions)`) · `CONTRATOS.md` §3 · T13, T22
- **Qué falta:** el aviso de las 07:30 del paso 4 solo sale si alguien dispara el tick con una hora forzada. Un build instalado sin modo `demo` responde 404 y el aviso dependería del reloj real. T29 usó el tick real y funcionó. Va en la lista de lo simulado del pitch.
- **Cómo taparlo:** decidir el build de grabación (instalado con `orbit demo`, o dev) y escribirlo en `docs/DEMO-GUION.md`; o disparar el aviso con un recurso que venza al día siguiente grabado a la hora buena.
- **Esfuerzo:** S (decidir); M si hay que cambiar el disparador
- **Origen:** handoff T22, T9-seguridad, H48
- **Estado:** cerrado el 12 dic (T58): el tick se monta también si `ORBIT_DEMO=1` (`crates/api/src/lib.rs`, `demo_hooks`), `orbit demo` lo exporta y el guion explica abrir el build instalado con esa variable. Build normal sigue con 404 (prueba de release intacta).

### H73 · Configuración sin preferencias de avisos ni horas de silencio
- **Tipo:** mejora · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/views/PageViews.tsx` (Configuración) · handoff T23 · H34 y `crates/notify/src/lib.rs:54,126` (silencio 22:00–07:00 fijo)
- **Qué falta:** Configuración no muestra ni cambia avisos de escritorio, horas de silencio ni jornada: la API no los expone (salvo `QuietHours` de T31; revisar si `main` ya lo pinta).
- **Cómo taparlo:** exponer preferencias con contrato y pintarlas en Configuración.
- **Esfuerzo:** M
- **Origen:** handoff T23 y H34
- **Estado:** abierto

### H74 · Pruebas en vivo del LLM con `#[ignore]`: no corren en `check.sh`
- **Tipo:** falta-prueba · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/llm/tests/live.rs:21,28,55` (`#[ignore]`, con la clave real o un audio local) · handoff T5
- **Qué falta:** el camino real de Groq y de Whisper solo se prueba a mano (`-- --ignored`). Sin `GROQ_API_KEY` en el llavero (`orbit`/`groq_api_key`) o en `.env`, el paso 3 sale 503 por entorno.
- **Cómo taparlo:** documentar el comando manual en el README (sin secretos) y verificar la clave en la máquina que graba antes de empezar.
- **Esfuerzo:** S
- **Origen:** handoff T5 y QA T5; QA T21
- **Estado:** abierto

### H75 · El toast de Windows de una pregunta muestra el texto completo del agente
- **Tipo:** seguridad · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/NoticeBridge.tsx:57` (`body = text(question?.text)`) · `T22-seguridad.md` (MENOR, L4.10)
- **Qué falta:** la pregunta del agente sale completa en la notificación, visible en la pantalla de bloqueo o en el centro de notificaciones. Los avisos (`notice.message`) sí salen sin nombres por defecto.
- **Cómo taparlo:** truncar el texto, o usar un texto genérico («Un agente te pregunta») salvo que la persona active la opción.
- **Esfuerzo:** S
- **Origen:** `T22-seguridad.md` (MENOR)
- **Estado:** abierto (sigue en `main` tras #22)

### H77 · Permisos de notificación más amplios de lo necesario
- **Tipo:** seguridad · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src-tauri/capabilities/default.json:18` (`notification:default`) · `T22-seguridad.md` (MENOR)
- **Qué falta:** `notification:default` incluye canales, listar, cancelar y registrar acciones. No hay permisos nuevos de shell, fs ni http.
- **Cómo taparlo:** listar solo `notification:allow-notify`, `allow-is-permission-granted`, `allow-request-permission` y `allow-register-listener`; comprobar que el clic sigue funcionando.
- **Esfuerzo:** S
- **Origen:** `T22-seguridad.md` (MENOR)
- **Estado:** abierto (sigue en `main`)

### H78 · El id personal de chat de Telegram sigue en el historial de la rama `feat/t9-telegram`
- **Tipo:** seguridad · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** rama local `feat/t9-telegram`: commits `fd41e28`, `cba3a83`, `cf0b89a` contienen el id (`git log --all -S`; ninguno en `main`, verificado 00:00) · `T9-seguridad.md` (MENOR, L4.1/L4.7) · D42, D43, D44
- **Qué falta:** T9 corrigió el id en la cabecera (`cf0b89a`), pero el historial de la rama lo conserva. `main` está limpio. El estado de la rama remota no se pudo verificar en esta pasada (`git ls-remote` falló; sin shell).
- **Cómo taparlo:** decisión de la persona: borrar la rama remota `feat/t9-telegram` (D44 lo autorizó) y no mergearla. No hace falta reescribir `main`. Ningún agente imprime el id.
- **Esfuerzo:** S
- **Origen:** `T9-seguridad.md`, D42, D43, D44
- **Estado:** abierto (decisión de la persona)

### H79 · El README presentaba Telegram como canal de la app (contradice D43)
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `README.md` (reescrito en T46: ya no cita Telegram como conexión) · `docs/DEMO-GUION.md` («Qué no decir») · `docs/IDEA.md` (menciones históricas en 280, 324, 328, 332, 372, 387, 418, 471, 476, 497; fuente del producto) · D43
- **Qué falta:** el README y el guion ya separan Telegram (canal del equipo) del producto (D43); queda `IDEA.md`, que es fuente y no lo edita `huecos`. Falta el commit de T46 (en esta sesión no hay shell).
- **Cómo taparlo:** commit del líder con el README/docs; el líder decide si actualiza `IDEA.md`.
- **Esfuerzo:** S
- **Origen:** D43 y revisión del README
- **Estado:** en curso (T46: README y guion corregidos; falta commit)

### H80 · Google Calendar (T7) y el feed ICS no existen; D48 ya los saca del guion
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no (D48: el paso 3 se recorta a «bloque en Hoy»)
- **Dónde:** `.team/PLAN.md` (T7) · `.team/DECISIONES.md` D48 · `.team/DEMO.md:28` (el paso 3 aún cita «el calendario de prueba de Google») · `apps/desktop/src/views/PageViews.tsx:72` («Google Calendar — próximamente», HUECO) · no hay rama `t7-calendario`
- **Qué falta:** no hay integración con un calendario externo; el bloque solo existe en el calendario y en Hoy internos. D48 decide no construirlo para el video. `DEMO.md` sigue citando Google (dueño: líder); `docs/DEMO-GUION.md` de T46 ya usa «bloque en Hoy».
- **Cómo taparlo:** actualizar `DEMO.md` paso 3 (líder); construir T7 y el ICS después de la hackatón. No mostrar Google como hecho.
- **Esfuerzo:** L (construir) · S (actualizar el guion)
- **Origen:** `PLAN.md` (T7), `DEMO.md`, D48
- **Estado:** abierto (producto; fuera del video; `DEMO.md` sin actualizar)

### H83 · Code Mode y onboarding conversacional sin construir; la voz natural sigue diseñada
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/sandbox/src/lib.rs:1-7` («Placeholder») · `crates/voice/src/lib.rs:1-5` (placeholder sin uso) · `apps/desktop/src/components/Onboarding.tsx` (botones y texto, no conversación) · `docs/IDEA.md` §13.5 y §11.1 · T55
- **Qué falta:** el sandbox de Code Mode y el onboarding conversacional siguen sin construir (el de T20 es por botones y texto). La **salida hablada** ya existe desde T55: `useAgentVoice` reproduce un resumen con la voz local del sistema, sin nombres ni notas; la **voz natural** (más humana) sigue diseñada y no sale en el guion.
- **Cómo taparlo:** Code Mode según §13.5 (QuickJS, ensayo y confirmación); onboarding conversacional con el asistente; voz natural como tarea aparte.
- **Esfuerzo:** L
- **Origen:** `PLAN.md`; revisión de `crates/sandbox`; handoff T55; T59
- **Estado:** abierto (salida hablada hecha en T55; quedan Code Mode, onboarding conversacional y voz natural)

### H91 · Deska: el título del pendiente viaja dentro de la clave de almacenamiento
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/deska/src/actions.ts:87` (`today:<fecha>:<orden>:<id>:<título>`, hasta ~220 de 256 caracteres) · QA T17 (SUGERENCIA 6)
- **Qué falta:** medido: no falla, pero es deuda de diseño y no hay acción para completar o borrar pendientes (fuera de #25).
- **Cómo taparlo:** guardar el título en el valor/metadata y usar una clave corta por id; añadir completar/borrar.
- **Esfuerzo:** S
- **Origen:** QA T17 y seguimiento T17
- **Estado:** abierto

### H92 · Deska: los festivos solo cubren 2026–2027
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `rules/co/holidays/2026.json` y `2027.json` · `apps/deska/src/deadline.ts` (error claro para 2028) · QA T17
- **Qué falta:** un término que cruce a 2028 devuelve error; es un límite de datos. La tabla sigue pendiente de validación jurídica (H4).
- **Cómo taparlo:** añadir tablas de años siguientes y validarlas; documentar el horizonte en el README.
- **Esfuerzo:** M
- **Origen:** QA T17 y H4
- **Estado:** abierto

### H93 · La cola de silencio notifica al salir de la franja aunque la ventana esté en primer plano
- **Tipo:** ux · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/NoticeBridge.tsx:96-106` (vacía la cola cada 30 s) · QA T22 ronda 2
- **Qué falta:** al pasar de las 07:00 se lanza el toast de las preguntas encoladas sin comprobar `shouldNotifyDesktop`: si la persona ya está usando Orbit, igual le salta el aviso nativo. Fuera de la cola, las preguntas sí respetan foco y visibilidad.
- **Cómo taparlo:** aplicar `shouldNotifyDesktop` también al vaciar la cola; si la ventana está en primer plano, dejar solo la tarjeta en la app.
- **Esfuerzo:** S
- **Origen:** QA T22 ronda 2
- **Estado:** abierto (sigue en `main`)

### H94 · Varias preguntas en la franja de silencio llegan como varios toasts seguidos a las 07:00
- **Tipo:** ux · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/notify/quiet.ts:40-44` y `apps/desktop/src/board/NoticeBridge.tsx:95-106` · QA T22 ronda 2
- **Qué falta:** no hay agrupación: N preguntas nocturnas producen N toasts al salir de la franja. En la demo es una sola pregunta.
- **Cómo taparlo:** emitir un único resumen («Tienes N preguntas de agentes») que abra el módulo Agentes.
- **Esfuerzo:** S
- **Origen:** QA T22 ronda 2
- **Estado:** abierto

### H95 · La cola de silencio vive en memoria: si la app se cierra en la franja, no hay aviso al reabrir
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/notify/quiet.ts` (cola en memoria) · QA T22 ronda 2
- **Qué falta:** las preguntas siguen en el módulo Agentes, pero la notificación diferida se pierde si la app no está abierta a las 07:00. Aceptable para la demo; debe anotarse como limitación.
- **Cómo taparlo:** persistir la cola (o recalcular las preguntas pendientes al arrancar) y notificar una vez.
- **Esfuerzo:** M
- **Origen:** QA T22 ronda 2
- **Estado:** abierto

### H96 · Paso 3: la frase exacta del guion solo busca el proceso y pregunta
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (paso 3)
- **Dónde:** `apps/desktop/src/assistant/prompts.ts:42` (modelo real) · handoff `T29-qa-demo.md` hallazgo 1 · `DEMO.md:28`
- **Qué falta:** «me notificaron por estado un auto en el proceso Pérez» hace **3/3** solo `find_project` y responde «¿Quieres que registre una nota o una tarea…?»: no crea ítem, no calcula CGP art. 318, no agenda ni programa aviso. Con «…, tengo tres días» sí encadena `find → compute → create → schedule_block`, pero la 4.ª llamada da 429 (H103). Es el paso de 30 puntos.
- **Cómo taparlo:** builder-nucleo: deducir el plazo de «notificación de estado» o resolver la fecha sin preguntar (prompt/planner). Alternativa: el líder añade el plazo a la frase del guion.
- **Esfuerzo:** M
- **Origen:** QA T29 (BLOQUEANTE 1)
- **Estado:** cerrado el 12 dic (T58): con el modelo real (`tokenharbor2/deepseek-v4.1-flash`) y el prompt de `main`, la frase exacta encadena `find_project → compute_deadline → create_item → schedule_block → schedule_reminder` sin preguntar. Contrato fijado en `apps/desktop/src/assistant/demo.test.mjs`.

### H97 · Paso 5: duplica «Parcial de cálculo», pone fechas erróneas y no llega a `plan_blocks`
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (paso 5)
- **Dónde:** `apps/desktop/src/assistant/tools.ts` (`create_item`/`plan_blocks`) · `apps/desktop/src/assistant/schemas.ts:127` · handoff `T29-qa-demo.md` hallazgo 3
- **Qué falta:** «…parcial de cálculo el viernes y entrega del proyecto el lunes» crea **dos** «Parcial de cálculo» con `due_date` **2026-12-13** (domingo) y **2026-12-16** (miércoles); la entrega del lunes (2026-12-14) sí es correcta. `plan_blocks` existe pero el modelo nunca lo alcanza; la 4.ª llamada da 429.
- **Cómo taparlo:** builder-nucleo: resolver de fechas determinista (no confiar la aritmética al modelo) y antiduplicado en `create_item`; después, re-QA con #43/#44.
- **Esfuerzo:** M
- **Origen:** QA T29 (BLOQUEANTE 3)
- **Estado:** cerrado el 12 dic (T58): `apps/desktop/src/assistant/dates.ts` resuelve los días de la semana en local y corrige el desfase del modelo (incluido el mismo día de la semana una o dos semanas después); `create_item` no duplica título+espacio y `plan_blocks` recibe las fechas corregidas. Pruebas `dates.test.mjs` y `dedupe.test.mjs`; modelo real: una sola llamada a `plan_blocks`, sin duplicados.

### H98 · La línea de tiempo se acumula entre pedidos y rompe las claves de React
- **Tipo:** bug-conocido · **Severidad:** media · **¿Afecta la demo?:** sí
- **Dónde:** `apps/desktop/src/assistant/useAssistantRun.ts:121` (no limpia `steps`), `:237` (`[...previous.steps, step]`) · `apps/desktop/src/assistant/loop.ts:79` (ids `step-N` reinician) · handoff T29 hallazgo 4
- **Qué falta:** la consola muestra `Encountered two children with the same key, step-1`/`step-2`; en el paso 5 la tarjeta arranca con «Buscando el proceso o proyecto» del paso 3 (abogado). Se ve en el video y confunde.
- **Cómo taparlo:** limpiar `steps` al iniciar cada pedido y usar ids únicos por ejecución.
- **Esfuerzo:** S
- **Origen:** QA T29 (IMPORTANTE)
- **Estado:** cerrado el 12 dic (T58, verificado por lectura): `useAssistantRun.run()` reinicia `steps: []` al empezar (`useAssistantRun.ts:138`) y `finish` siempre recibe los `steps` de la ejecución; los ids `step-N` se reinician por ejecución (`loop.ts:75`), lo que es seguro porque la lista se reemplaza completa. Sin prueba automática del hook (requiere render de React); QA puede confirmarlo en la ventana.

### H99 · El aviso enseña el protocolo crudo al usuario
- **Tipo:** ux · **Severidad:** media · **¿Afecta la demo?:** sí (paso 4)
- **Dónde:** `crates/notify/src/messages.rs:97-108` · `apps/desktop/src/notify/mapping.ts` · handoff T29 hallazgo 5 · captura `T29-paso5-hoy-oscuro.png`
- **Qué falta:** el toast muestra «Responde: SÍ block:… NO block:… OTRA block:…». La tarjeta del paso 4 debe leerse como una frase humana; los tokens deben quedar solo en la respuesta.
- **Cómo taparlo:** quitar el sufijo del texto visible y conservar los tokens en el canal de respuesta.
- **Esfuerzo:** S
- **Origen:** QA T29 (IMPORTANTE)
- **Estado:** cerrado el 12 dic (T58, verificado por lectura y pruebas): `cardMessage` recorta desde `Responde:` y lo usan el aviso del popover, el toast nativo y la tarjeta Sí/No/Otra hora (`notify/quiet.ts`, `mapping.ts`, `AnswerCards.tsx`); la prueba «the answer card hides the internal reply line» lo fija. El `message` crudo de la API conserva el protocolo a propósito (contrato §11).

### H100 · El seed sigue con el cálculo del recurso Pérez anclado a 2026-12-04
- **Tipo:** hardcode · **Severidad:** alta · **¿Afecta la demo?:** sí (paso 4)
- **Dónde:** `crates/cli/src/seed.rs:243` (`start_date: "2026-12-04"` para `item:auto-perez`) · handoff T29 hallazgo 6 · `DEMO.md:32`
- **Qué falta:** las tareas del seed ya son relativas a `Utc::now()` (`seed.rs:77-80`: hoy/mañana/semana), pero el cálculo guardado del recurso Pérez usa una fecha fija de diciembre: el aviso sale «Venció ayer»/digest, no «Mañana vence… ¿Te reservo 9–11?». Grabando el 11 o 12, el paso 4 no muestra el aviso narrado.
- **Cómo taparlo:** derivar `start_date` de `today` (p. ej. `today + 3 días hábiles` para vencer mañana) en `seed.rs`; o el líder ajusta el guion.
- **Esfuerzo:** S
- **Origen:** QA T29 (IMPORTANTE)
- **Estado:** cerrado el 12 dic (T58): el seed busca la fecha de inicio cuyo art. 318 caiga más cerca de mañana (el lunes siguiente en fin de semana) y rehace el cálculo si el guardado no coincide, así que un seed viejo no queda vencido. Prueba `seed::tests::the_saved_deadline_stays_relative_to_the_demo_day`; el seed sigue siendo idempotente.

### H101 · El toast nativo de Windows no se observó en la ruta de QA
- **Tipo:** falta-prueba · **Severidad:** alta · **¿Afecta la demo?:** sí (pasos 4 y 6)
- **Dónde:** `apps/desktop/src/notify/desktop.ts:65-67` · handoff `T29-qa-demo.md` hallazgo 7 · `T35-builder-nucleo.md` (toast fuera de silencio NO EJECUTADO)
- **Qué falta:** con la ventana minimizada y avisos reales creados, 50 s de sondeo UIAutomation no vieron ningún toast (`ShellExperienceHost`/`Toast`). Sin verlo, los pasos 4 y 6 no pueden estar 🟢 (H4). El HUECO de H71 explica además el nombre de PowerShell en dev.
- **Cómo taparlo:** build instalado, notificación con la ventana minimizada y captura del Centro de notificaciones; después, QA de la ruta.
- **Esfuerzo:** M
- **Origen:** QA T29 y handoff T35
- **Estado:** abierto — **NO EJECUTADO** en T58 (12 dic): el entorno de este builder no puede observar el Centro de notificaciones. Procedimiento: build instalado + `ORBIT_DEMO=1`, seed del día, `POST /api/notices/tick`, minimizar, captura del toast y del Centro de notificaciones. Decisión del build en H71/H72.

### H102 · Los avisos no se filtran por perfil
- **Tipo:** bug-conocido · **Severidad:** media · **¿Afecta la demo?:** sí
- **Dónde:** `apps/desktop/src/board/NoticeBridge.tsx` / motor de avisos · handoff T29 hallazgo 8
- **Qué falta:** tras cambiar a Estudiante, siguen visibles el toast y la tarjeta del proceso Pérez (datos del abogado) en Hoy; en el video parece que el estudiante tiene un proceso.
- **Cómo taparlo:** filtrar avisos por espacio/perfil (o decidir que son globales y no mostrarlos en la grabación).
- **Esfuerzo:** M
- **Origen:** QA T29 (IMPORTANTE)
- **Estado:** parcial el 12 dic (T58). Hecho: el motor estampa `space_id` en el aviso de vencimiento (`crates/notify/src/messages.rs`, prueba en `crates/api/tests/notices.rs`) y `apps/desktop/src/notify/profileScope.ts` decide si un evento pertenece al perfil activo (`inActiveScope`, con prueba). **Falta el cableado de interfaz** (lista para Opus): en `apps/desktop/src/App.tsx` pasar al `NoticeBridge` los `space_id` de los espacios del perfil activo y descartar eventos con `inActiveScope(...) === false` antes de `notify.show`, `addPendingNotice` y el toast; al cambiar de perfil, limpiar las tarjetas pendientes del perfil anterior.

### H103 · El 429 de Groq corta las cadenas de los pasos 3 y 5; #43/#44 sin fusionar
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (pasos 3 y 5)
- **Dónde:** `crates/llm/src/provider.rs:153-196` · `apps/desktop/src/assistant/budget.ts` · PR #43 @ `da328b3` (T37, 167/167) · PR #44 @ `cb4ace6` (T41, 183/183) · QA T29 hallazgo 2
- **Qué falta:** la 4.ª llamada al modelo devuelve 429 y la cadena queda a medias (paso 3 con plazo y paso 5). T37 reduce el nominal de pasos 3+5 de 25 267 a 12 694 y las primeras vueltas a 2 426; con caché estima ~3 500 facturados. T41 añade cola, espera visible, reintento y reanudación sin repetir escrituras. **Ninguno está en `main`**: sin #43/#44, los pasos 3 y 5 no caben en el mismo minuto. La cuota Free de Groq es 8 000 TPM / 1 000 RPD (verificado por T37).
- **Cómo taparlo:** QA y merge de #43 y luego #44; o plan Developer de Groq antes de grabar. Decisión del líder.
- **Esfuerzo:** M
- **Origen:** QA T29 (BLOQUEANTE 2), handoffs T37/T41
- **Estado:** cerrado el 12 dic (T58): #43 (`d05df79`) y #44 (`10e8099`) están en `main`; `crates/llm` reintenta 429/5xx y corta solo la cuota diaria (`RETRY_DELAYS_MS`, `is_daily_quota`), y `rateLimit.ts` hace cola y reanuda sin repetir escrituras. `cargo test -p llm` 17/17 y `rateLimit.test.mjs` verdes. Paso 3 y 5 ejecutados con el modelo real sin 429.

### H104 · `missed 72 live events` en cada arranque
- **Tipo:** falta-prueba · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** stderr de `orbit-desktop` · handoff T29 hallazgo 9
- **Qué falta:** no rompió el recorrido (los avisos posteriores llegaron), pero conviene confirmar que no se pierdan eventos al abrir.
- **Cómo taparlo:** revisar el cursor del bus al arrancar y añadir una prueba de recuperación.
- **Esfuerzo:** S
- **Origen:** QA T29 (SUGERENCIA)
- **Estado:** abierto

### H105 · C19: dos instancias de Orbit comparten el perfil WebView2 y la segunda no abre
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no (entorno de desarrollo/QA)
- **Dónde:** `%LOCALAPPDATA%\app.orbit.desktop\EBWebView` · `apps/desktop/src-tauri/tauri.conf.json:5` (`identifier: app.orbit.desktop`) · `CONOCIDOS.md` C19 · log 10:33
- **Qué falta:** con otra instancia viva (p. ej. la de QA), Tauri aborta con `WebView2 error: WindowsError(HRESULT(0x8007139F))`. No es un bug de producto, pero bloquea la grabación si hay dos ventanas.
- **Cómo taparlo:** cerrar la otra instancia antes de grabar; a futuro, un identificador/perfil por build o un chequeo de instancia única.
- **Esfuerzo:** S
- **Origen:** integrador (log 10:33), QA T29
- **Estado:** abierto (entorno, C19)

### H106 · T37: selección de herramientas por palabras clave, estimador de tokens y dependencia del caché
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/assistant/tools.ts` (`selectTools`, marca `HUECO:`) · `apps/desktop/src/assistant/budget.ts` (`estimateTokens` ≈ 3 caracteres/token) · `crates/llm/src/provider.rs` (`reasoning_effort: "low"` solo GPT-OSS) · handoff T37
- **Qué falta:** la elección de herramientas es por palabras clave, no por modelo; el estimador no es el tokenizador real; el margen depende del caché automático de Groq (no determinista al 100 %). Todo está declarado en el handoff de T37.
- **Cómo taparlo:** calibrar con `usage.prompt_tokens` real o añadir un tokenizador con aprobación; si una cadena no termina, reintentar con `ASSISTANT_TOOLS` completas; plan Developer si se quiere margen garantizado.
- **Esfuerzo:** M
- **Origen:** handoff T37 (atajos y preguntas abiertas)
- **Estado:** abierto (en #43, sin merge)

### H107 · T41: capturas y 429 simulados fuera de Tauri; fallback del LLM en área ajena
- **Tipo:** falta-prueba · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** handoff T41 (atajos) · `apps/desktop/src/assistant/rateLimit.ts` · `crates/llm/src/provider.rs` (`ORBIT_LLM_FALLBACK_MODEL`, ~117 líneas) · PR #44
- **Qué falta:** las capturas `T41-*` son de Chromium con micrófono falso, no de la ventana Tauri; el 429 de `T41-espera-429` está simulado con `page.route` (etiquetado); el fallback toca `crates/llm`, área de builder-nucleo, y hay un `ESCALA` de área sin respuesta. Falta QA/P2 de #44.
- **Cómo taparlo:** pasada en la ventana Tauri con voz real y 429 real; el líder decide si builder-conexiones asume `crates/llm` o lo mueve a builder-nucleo.
- **Esfuerzo:** M
- **Origen:** handoff T41 y canal 11:15 (ESCALA)
- **Estado:** abierto (en #44, sin merge)

### H108 · T44: tabla DIAN limitada a 2026 y tres obligaciones; datos de oficio sin validar
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/TradeModules.tsx` / `apps/desktop/src/lib/trade-catalog.ts` · `crates/store/data/profiles.json` (`trade_modules`, `default_menu`) · handoff T44 · PR #42 @ `c9bdd17`
- **Qué falta:** la tabla DIAN cubre solo 2026 y tres obligaciones (IVA bimestral, IVA cuatrimestral, anticipo de régimen simple), con `validated_by: pending-accountant`; el seguimiento médico usa pacientes ficticios del seed; la validación por profesionales de cada oficio sigue pendiente (H4). #42 tiene 164/164 y falta QA/merge.
- **Cómo taparlo:** ampliar la tabla con datos publicados y validados; QA de #42; validación profesional.
- **Esfuerzo:** M
- **Origen:** handoff T44 (atajos y preguntas abiertas)
- **Estado:** abierto (en #42, sin merge)

### H109 · `default_menu` está declarado en los perfiles y nada lo lee: la barra lateral es igual para todos
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/store/data/profiles.json:47,163,266,369` (`default_menu`) · `apps/desktop/src/App.tsx:113-140` (barra fija) · brief T45 (sin handoff ni código) · sin marca `HUECO:`
- **Qué falta:** T45 no se entregó: cada perfil declara su menú (abogado → Hoy, Procesos, Audiencias, Calendario; estudiante → Hoy, Calendario, Materias, Entregas, Agentes, Flujos…) y la barra lateral sigue siendo la misma para los cuatro (Inicio, Hoy, Bandeja, Flujos, Calendario, Agentes + espacios + Configuración). `default_menu` no lo lee ningún archivo `.ts/.tsx/.rs`. Hallazgo de R5 al escribir `docs/ORBIT-POR-OFICIO.md`.
- **Cómo taparlo:** leer `default_menu` al aplicar el perfil y mapear sus ids (`today`, `calendar`, `agents`, `workflows`, `space:space:<id>`) a entradas de la barra, con transición; después, el «+ Añadir vista» de T45.
- **Esfuerzo:** M
- **Origen:** R5 (lectura de `profiles.json` y `App.tsx`); D64/T45
- **Estado:** abierto

### H110 · Las pre-acciones del oficio están declaradas y ningún consumidor las lee
- **Tipo:** atajo · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/store/data/profiles.json:17-36,144-157` (`pre_actions`) · `crates/core/src/profile.rs:66` · `crates/store/src/bridge.rs:82` (el perfil propio se aplica con `pre_actions: []`) · sin marca `HUECO:`
- **Qué falta:** acciones como «Registrar auto», «Marcar audiencia», «Vence término», «Nueva entrega» o «Marcar parcial» no aparecen en la interfaz ni las conoce el asistente; el tipo existe y se serializa, pero no hay botón, prompt ni herramienta que lo consuma. Contador y médica se aplican con la lista vacía, así que su oficio no tiene acciones propias ni como dato.
- **Cómo taparlo:** consumirlas en Inicio/Hoy como botones de un clic que prellenan el chat con la frase correcta, o quitarlas del contrato si no se van a usar (no dejar datos muertos).
- **Esfuerzo:** S
- **Origen:** R5 (`docs/ORBIT-POR-OFICIO.md` §7)
- **Estado:** abierto

### H111 · No hay paquete de «desarrollador / ingeniero de sistemas» pese a lo que promete `IDEA.md`
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/store/data/profiles.json` (solo lawyer, student, accountant, doctor) · `docs/IDEA.md:79,173` · `docs/PERFILES.md` §2.11 y §7.9 · `apps/desktop/src/lib/trade.ts` (el onboarding casa contra los disponibles, H63) · D77/T51
- **Qué falta:** el caso que la persona pidió aterrizar (ingeniero de sistemas) no tiene paquete: sin espacios de proyectos/incidentes, sin módulos de repos, CI, certificados ni costos, y sin menú propio. Lo que sí existe para él es el sustrato de agentes (MCP, preguntas, runs, puente `.team/`) y Flujos, disponibles para cualquier perfil. «Estudiante de ingeniería de sistemas» es el perfil de materias, no el de trabajo.
- **Cómo taparlo:** quinto paquete en `profiles.json` (espacios Proyectos/Incidentes/Despliegues; módulos por construir) o habilitar el perfil propio (H112). Los motores M6/M8 de `PERFILES.md` §6 cubren certificados y costos.
- **Esfuerzo:** M
- **Origen:** R5 (`docs/ORBIT-POR-OFICIO.md` §2); D77
- **Estado:** abierto

### H112 · No se pueden crear espacios propios ni combinar perfiles: solo los 12 espacios de los 4 paquetes
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/api/src/lib.rs:132` (`GET /api/spaces` únicamente) · `crates/api/src/routes/mod.rs:106-124` (`apply_profile`) · `apps/desktop/src/App.tsx:123-131` (espacios de la barra) · `docs/IDEA.md` §3 y §7.3 · sin marca `HUECO:`
- **Qué falta:** no hay forma de crear un espacio ni de combinar perfiles: los espacios solo aparecen al aplicar uno de los cuatro paquetes (`apply_profile` es la única vía) y el onboarding solo elige entre los disponibles. «Orbit se arma sola según tu oficio» vale hoy para esos cuatro oficios y para ninguno más; el perfil propio que promete `IDEA.md` no existe.
- **Cómo taparlo:** `POST /api/spaces` con UI (o que el asistente cree espacio y columnas), y decidir si combinar perfiles suma o reemplaza espacios antes de construirlo.
- **Esfuerzo:** L
- **Origen:** R5 (`docs/ORBIT-POR-OFICIO.md` §0 y §9)
- **Estado:** abierto

### H113 · La nube de cuentas existe en `apps/cloud` pero no tiene despliegue funcional ni integración con la app
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/cloud/**` (13 pruebas) · `.team/handoffs/T48-builder-nucleo.md:37` (`NO EJECUTADO`) · `.team/log.md` 22:25 y 22:55 · D87 · sin marca `HUECO:` (el `NO EJECUTADO` está en el handoff)
- **Qué falta:** el despliegue de producción en Vercel respondió 500 (`ERR_MODULE_NOT_FOUND src/config.ts` en el bundle de la función); el hotfix quedó en el PR #53 sin desplegar y D87 congeló la infraestructura. Tampoco se ejecutó el sandbox de Stripe ni existe integración de derechos/planes con escritorio y landing. El código y sus pruebas están; el servicio no está en uso.
- **Cómo taparlo:** reanudar T48, desplegar #53, comprobar `/v1/plans` y repetir la suite PostgreSQL antes de fusionar; después conectar `GET /v1/entitlements` en la app y la landing.
- **Esfuerzo:** L
- **Origen:** handoff T48, log 22:25/22:55, D87 y T59
- **Estado:** abierto

## Tapados

### H2 · Avisos de escritorio y recordatorios programados: no existían en `main` hasta T22
- **Tipo:** mock · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `apps/desktop/src/assistant/tools.ts` (`schedule_reminder`), `crates/notify`, `apps/desktop/src-tauri`
- **Qué falta:** nada; #22 trae `tauri-plugin-notification`, `NoticeKind::Reminder`, `schedule_reminder` con pruebas, tarjeta Sí/No/Otra hora y clic que abre Agentes.
- **Estado:** tapado (T22, PR #22 @ `867ed77`, merge `0273d00`; QA ronda 3 APROBADO)

### H3 · El aviso de privacidad existe como texto y no se pintaba (L4.7)
- **Tipo:** seguridad · **Severidad:** alta · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/views/HomeView.tsx:171` (`assistantText.privacyNotice`) · `apps/desktop/src/components/AssistantHost.tsx`
- **Qué falta:** nada; `HomeView` pinta el aviso antes del envío y `AssistantHost` monta el asistente en `App.tsx:351`.
- **Estado:** tapado (T34, merge `3e79619`; verificado en `main`)

### H56 · El asistente no estaba cableado en la interfaz de `main`
- **Tipo:** atajo · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `apps/desktop/src/App.tsx:351` (`AssistantProvider`) · `apps/desktop/src/components/AssistantHost.tsx` (`useAssistantRun`) · `apps/desktop/src/views/HomeView.tsx:36` (`useAssistant`)
- **Qué falta:** nada; el chat y la línea de tiempo están montados en Inicio y el orbe. #21 conectó el chat (respuesta real `openai/gpt-oss-120b`) y T34 lo movió a Inicio.
- **Estado:** tapado (T21 merge `9c60e8e`; T34 merge `3e79619`; verificado en `main`)

### H57 · La barra lateral 14941 no declaraba licencia; su código estaba en #21
- **Tipo:** seguridad · **Severidad:** alta · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/src/shell/sidebar-nav.tsx` (código propio) · `packages/ui/CREDITS.md` (solo Get Started y Animated AI Chat) · D47
- **Qué falta:** nada; #21 entró con `--squash` (`9c60e8e`) y `main` no contiene la barra 14941 (grep: solo aparece en `.team/`). `CREDITS.md` no la cita.
- **Estado:** tapado (T21, merge squash `9c60e8e`; verificado en `main`)

### H68 · El contraste del chat de #21 no estaba medido
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `packages/ui/src/assistant/animated-ai-chat.tsx` · `packages/ui/src/styles.css`
- **Qué falta:** nada; T27 midió AA en ventana Tauri: peor **4,76:1** en claro y **5,62:1** en oscuro; `--accent-soft` oscuro 3,96 → **4,56**. #32 está en `main` antes de `a7c5a3a`. T29 volvió a pasar 157/157 sin regresión.
- **Estado:** tapado (T27/#32; medición en `T27-qa-demo.md`, en `main`)

### H70 · Regresión en #22: el asistente volvía a enviar `amount` y `unit` con `rule_id`
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `apps/desktop/src/assistant/tools.ts` (`compute_deadline`) · `crates/rules/src/calendar.rs:172-175`
- **Qué falta:** nada; `867ed77` deja `compute_deadline` con `{ calendar, rule_id, ...args }` y una prueba en `loop.test.mjs` comprueba que con solo `rule_id` no viajan `amount`/`unit`. El integrador verificó el diff antes del merge.
- **Estado:** tapado (T22, `867ed77`, merge `0273d00`)

### H76 · Selector sin escapar en `AgentsModule` (rama #22)
- **Tipo:** bug-conocido · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/board/AgentsModule.tsx` (`main`: sin `querySelector`; `App.tsx:90` usa `CSS.escape`)
- **Qué falta:** nada; el módulo de `main` (T35) no usa el selector con `questionId` y el único `querySelector` de la app escapa el valor.
- **Estado:** tapado (#22 en `main`; verificado por lectura)

### H81 · El MCP de Orbit (T12) no existía
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `crates/mcp/src/lib.rs:8` (`serve_stdio`) · `crates/mcp/src/tools.rs` · `CONTRATOS.md` §4 · T12
- **Qué falta:** nada; el MCP por stdio está en `main` (PR #26, T12) y expone leer tablero, crear/mover ítems, Hoy, calcular vencimiento y preguntar. El líder lo probó con un cliente JSON-RPC real (6 herramientas).
- **Estado:** tapado (T12, PR #26; log 03:10; verificado en `main`)

### H82 · Bandeja de preguntas (T14) para el paso 6
- **Tipo:** falta-prueba · **Severidad:** media · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `apps/desktop/src/board/NoticeBridge.tsx` · `AgentsView` · `DEMO.md:31` (aún dice «bandeja»)
- **Qué falta:** nada en el flujo real: T29 verificó `POST /api/questions` → toast en la app → Agentes → respuesta → `.team/respuestas.md` (§12). D56 convirtió Bandeja en Flujos; `DEMO.md` debe dejar de decir «en la bandeja» (dueño: líder).
- **Estado:** tapado (T29; D56; `DEMO.md` pendiente del líder)

### H85 · La barra de #21 no seguía el módulo activo (`activeId="board"` fijo)
- **Tipo:** ux · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/App.tsx:275` (`activeId={section}`)
- **Qué falta:** nada; la barra resalta la sección activa.
- **Estado:** tapado (T33/T34, en `main`)

### H87 · Deska: no había script de empaquetado (`pack`)
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** sí (solo 6b)
- **Dónde:** `apps/deska/scripts/package.mjs` · `apps/deska/package.json` (`package`) · PR #25
- **Qué falta:** nada; #25 añade `package` y el builder verificó el zip byte a byte contra `dist/` (seis archivos).
- **Estado:** tapado (T17/#25, merge `7841e6e`; QA de PR no hubo por D53)

### H88 · Deska: `add_item` usaba códigos de error distintos
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/deska/src/actions.ts` · PR #25
- **Qué falta:** nada; #25 unifica los errores de escritura con el resto de acciones.
- **Estado:** tapado (T17/#25, merge `7841e6e`)

### H89 · Deska: `list_today` fallaba si el SDK llamaba sin `input`
- **Tipo:** bug-conocido · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/deska/src/actions.ts` · PR #25
- **Qué falta:** nada; #25 usa `input === undefined ? {} : input` y sigue rechazando `null`/claves extra, con prueba.
- **Estado:** tapado (T17/#25, merge `7841e6e`)

### H90 · Deska: si `deska.ready()` rechazaba, el panel quedaba en blanco
- **Tipo:** bug-conocido · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/deska/src/main.tsx` · PR #25
- **Qué falta:** nada; #25 pinta un estado de error y deja la calculadora operativa.
- **Estado:** tapado (T17/#25, merge `7841e6e`)

### H84 · Las preguntas de agente disparaban toast nativo sin horas de silencio
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `apps/desktop/src/notify/quiet.ts` · `NoticeBridge.tsx`
- **Qué falta:** nada; en silencio las preguntas se encolan y se vacían al salir; fuera de la franja solo notifican en segundo plano. 59/59 tests desktop en su momento.
- **Estado:** tapado (T22, QA APROBADO; merge `0273d00`)

### H86 · La tarjeta y el toast de #22 mostraban ids internos
- **Tipo:** ux · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/notify/AnswerCards.tsx:67` (`cardMessage()`)
- **Qué falta:** nada; la tarjeta usa el texto humano y reserva la gramática de respuesta para el canal.
- **Estado:** tapado (T22; merge `0273d00`)

### H5 · Un `.env.local` huérfano impedía arrancar `demo --ui`
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `crates/cli/src/main.rs:165-187`
- **Qué falta:** nada; el `.env.local` de demo se reemplaza de forma atómica y una configuración manual se conserva.
- **Estado:** tapado (T2/H5, PR #20, merge `54eaed2`)

### H16 · El tablero de T19 no se había visto dentro de la ventana Tauri
- **Tipo:** falta-prueba · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `apps/desktop/src/board/Board.tsx` (hoy `ViewScreen`)
- **Qué falta:** nada en su momento; QA abrió `tauri dev` y el tablero renderizó con el seed. Con T33, repetir la pasada del motor nuevo (cubierta por T29).
- **Estado:** tapado (T19, PR #16, merge `67a72e6`)

### H58 · El gancho de Hermes y su archivo de token seguían instalados
- **Tipo:** seguridad · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `%LOCALAPPDATA%\hermes\profiles\equipo\hooks\orbit-telegram\` · `%LOCALAPPDATA%\orbit\hermes-hook.json`
- **Qué falta:** nada; T22 desinstaló el gancho y borró el archivo. `main` no contiene código de Hermes/Telegram.
- **Estado:** tapado (T22; verificado en la máquina)

### H18 · `respuestas.md` se escribía en UTC con nanosegundos
- **Tipo:** bug-conocido · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/bridge/src/folder.rs:69-96`
- **Qué falta:** nada; hora local con offset y segundos, deduplicación por instante.
- **Estado:** tapado (T8/H18, PR #19, merge `54eaed2`)

### H39 · `pnpm lint` era un script Node propio, no ESLint
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `package.json` · `scripts/lint-repo.mjs`
- **Qué falta:** nada; ESLint + `lint-repo.mjs` (D26).
- **Estado:** tapado (T1, PR #7)

### H40 · El seed escribía `data/seed.json` directo en disco
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/cli/src/seed.rs`
- **Qué falta:** nada; pasa por `store::Store`.
- **Estado:** tapado (T2, `37578ff`)

### H41 · La ventana Tauri sin barra nativa no se había verificado
- **Tipo:** falta-prueba · **Severidad:** media · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src-tauri`
- **Qué falta:** nada; T18 arrancó `tauri dev` sin marco blanco.
- **Estado:** tapado (T18, en `main` desde #13)

### H42 · `sync_log` emitía solo `run.*` y §6 decía `item.moved`
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `crates/store/src/runs.rs:97` · `CONTRATOS.md` §6
- **Qué falta:** nada; §6 se alineó con la implementación.
- **Estado:** tapado (T1, integrador)

### H43 · `crates/rules` redefinía los tipos de §7 y se llamaba `orbit-rules`
- **Tipo:** bug-conocido · **Severidad:** alta · **¿Afecta la demo?:** sí (antes del arreglo)
- **Dónde:** `crates/rules/src/lib.rs` · `Cargo.toml`
- **Qué falta:** nada; consume `orbit_core::deadline`, snake_case, `name = "rules"`.
- **Estado:** tapado (T3, `047c64b`)

### H35 · Dependencias de UI declaradas y sin uso
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `packages/ui/package.json`
- **Qué falta:** nada; T19 limpió las deps sin uso (salvo las que T21 reintrodujo con aprobación).
- **Estado:** tapado (T19, merge `67a72e6`)

## Descartados

### H45 · `crates/core` se empaqueta como `orbit-core`
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada; es la solución al choque con la stdlib (C7), no deuda.
- **Estado:** descartado (C7)

### H46 · Contador y Médica aparecían como «próximamente»
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada; T26a los activó (`profiles.json`, `available:true`) y T26/T44 les dieron módulos.
- **Estado:** descartado (D6; resuelto por T26a/T26)

### H47 · Se compartió `CARGO_TARGET_DIR` entre worktrees
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada; cada worktree usa su `target/` desde C10.
- **Estado:** descartado (C10)

### H48 · `POST /api/notices/tick` devuelve 404 en release regular
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada para el producto; es un gancho de demo/QA. El riesgo de grabación vive en H72.
- **Estado:** descartado (por diseño, §11; riesgo en H72)

### H49 · La skill `impeccable` no se ejecutó en T19
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada para el producto; el entorno no la tenía.
- **Estado:** descartado (proceso)

### H51 · El playground de `packages/ui` usa cálculos de ejemplo sin validar
- **Tipo:** mock · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada para el producto: datos rotulados «ejemplo», solo del playground; T19 lo retiró.
- **Estado:** descartado (dev-only; T19)

### H33 · La vista Hoy no mostraba el nombre ni la norma resumida
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/views/TodayView.tsx` (ya no existe)
- **Qué falta:** nada por ahora; T19/T33 la sustituyeron. Si vuelve una vista Hoy propia, se decide allí.
- **Estado:** descartado (T19; D56)

### H37 · La vista Hoy no pasaba por `gate(...)`
- **Tipo:** deuda · **Severidad:** baja · **¿Afecta la demo?:** no
- **Dónde:** `apps/desktop/src/App.tsx`
- **Qué falta:** nada; no hay segunda vista Hoy con estado propio.
- **Estado:** descartado (obsoleto con T19/T33)

### H31 · Módulos en pestañas por debajo de 1024 px
- **Tipo:** atajo · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada; D56/T33 sustituyen el tablero por vistas de huecos fijos.
- **Estado:** descartado (D56; T33)

### H36 · Arrastrar un módulo no verificado
- **Tipo:** falta-prueba · **Severidad:** baja · **¿Afecta la demo?:** no
- **Qué falta:** nada; D56 elimina arrastrar/redimensionar libre.
- **Estado:** descartado (D56)

### H59 · Pérdida de pestañas y acoplado al pasar a `react-grid-layout`
- **Tipo:** deuda · **Severidad:** media · **¿Afecta la demo?:** no
- **Qué falta:** nada; D56 decide vistas con tema y huecos fijos. Volver a acomodar libremente sería una tarea nueva.
- **Estado:** descartado (D56; T33)

---

### Atajos no declarados detectados (aviso para el líder, H2)
- **H106** nace de atajos **sí declarados** en T37; **H107** de T41 (declarados) y **H108** de T44 (declarados).
- **H50**, **H34**, **H61**, **H62** y **H63** siguen siendo atajos declarados en el cuerpo del handoff pero **sin marca `HUECO:` en el código**; ya estaban registrados en rondas anteriores. No hay atajos nuevos sin declarar en T29, T34, T35, T37, T41 ni T44: sus tablas de atajos cubren lo que se dejó.
