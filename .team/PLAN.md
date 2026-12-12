# Plan

## Alcance
- Producto: `docs/IDEA.md` · Ruta de demo: `DEMO.md` · Contratos: `CONTRATOS.md`
- Entregables (usuario, 2026-12-10 14:00): **1. producto** (prioridad), **2. video**, **3. landing**. Cada uno con su sesión de grill antes de construirse.
- Hackatón: jue 10 dic 14:00 → sáb 12 dic **13:00** (D65). Entrega y cierre: sáb 13:00; la revisión del jurado es 12:00–13:45, así que hay que entregar antes de las 12:00 si se puede.
- Duración del video: **2 minutos** (D65): en 2 minutos se entiende qué es, para quién es y cómo funciona por dentro.
- Segundo perfil: estudiante (D6) · Asistente: Groq (D10) · Telegram: Hermes (D12, D14)
- Repo: público en GitHub `MarcozVD/orbit`. Flujo: rama `feat/…` o `fix/…` → PR → QA + CI verde → merge a `main` (D15, P3)
- Suposiciones: la dirección visual la da el usuario (assets) en el grill del producto; T4+ esperan a ese grill.

## Plan general (bloques)
| Bloque | Horario | Producto | Video | Landing | Salida verificable |
|---|---|---|---|---|---|
| B0 Arranque | jue 14:00–16:00 | Plan general; grill del producto + assets; T0 repo + README; T1 base; T3 motor de vencimientos | — | — | Repo público con README; `check` verde; CI corriendo |
| B1 Núcleo | jue 16:00–00:00 | T2 store/API, T4 vistas con el diseño, T5 asistente Groq, T3 cerrado | — | — | **Control 1 (20:00, hora 6):** núcleo sirve ítems a la interfaz |
| B2 Ruta principal | vie 00:00–12:00 | Paso 3 de punta a punta, T6 perfiles + onboarding, T8 puente, T9 Telegram | — | Grill de la landing (cuando el producto tenga identidad visual estable) | **Control 2 (02:00, hora 12):** paso 3 de DEMO.md en verde |
| B3 Completar | vie 12:00–22:00 | T7 calendario + ICS, T13 avisos, T14 preguntas, T11 estudiante; pulido visual | Grill del video; guion final y lista de tomas | Construcción de la landing | Pasos 2–6 en verde; landing en preview |
| B4 Congelamiento | vie 22:00 → sáb 08:00 | Solo arreglos de la ruta (H7); README con capturas, `docs/AGENTES.md` | Ensayo de tomas | Landing con capturas reales | Tag `demo-ok-video` |
| B5 Cierre | sáb 08:00–13:00 | QA como jurado (clon limpio) | Grabación sobre `demo-ok-video`, edición | Publicación + enlace al video | Entrega antes de las 12:00 si el jurado empieza a esa hora; margen hasta 14:00 |

Si un bloque termina antes: extras en este orden (suman al video): T15 voz de salida → T16 Code Mode → T12 MCP → paleta Ctrl+K.

## Tareas previas (antes de la hackatón)
- [ ] Preguntar a la organización: ¿agentes pueden escribir la mayor parte del código? ¿Se permite trabajo previo?
- [ ] Prueba de concepto: un orquestador real (herdrapp o Claude Code) actualizando un tablero mínimo por MCP o por el puente de archivos
- [ ] Verificar competencia local de vigilancia judicial (Monolegal, Lupa Jurídica, Litigio Virtual…)
- [ ] 5 casos de términos validados por un abogado → `rules/tests/` (si se permite trabajo previo)
- [ ] Tablas de festivos y vacancia con fuente → `rules/`
- [ ] Credenciales de Google Calendar (modo prueba) y un calendario de prueba con eventos
- [ ] ntfy o bot de Telegram para aprobaciones
- [ ] Revisar el perfil de Pasho (técnico o de producto)
- [x] Elegir modelos y relevos en `LINEAMIENTOS.md` (D1)
- [ ] Elegir el segundo perfil (estudiante o contador; ver `docs/PERFILES.md` §4); si es contador, cargar y validar la tabla 2026 de la DIAN
- [ ] Acordar con el orquestador real el formato de preguntas al usuario (`→ @usuario`) y el archivo de respuestas

## Tareas
| ID | Tarea | Agente | Rama | Depende de | Timebox | Paso de demo | Estado |
|---|---|---|---|---|---|---|---|
| T0 | Repo público `orbit` + README básico (qué es, estado, stack, cómo correr) | huecos + líder | docs/t0-readme | — | 30 min | 7 | ✅ |
| T1 | Esqueleto Tauri + Rust compilando, CONTRATOS.md, tipos generados, scripts/check.sh, seed, comando demo, CI de GitHub Actions | integrador | feat/t1-base | — | 120 min | todos | ✅ |
| T2 | Store + eventos + API local + arranque en Tauri | builder-nucleo | feat/t2-core | T1, T3 | 180 min | 2-6 | ✅ |
| T3 | Motor de vencimientos + reglas abogado + pruebas | builder-nucleo | feat/t3-rules | — (crate aislado) | 150 min | 3 | ✅ |
| T4a | Sistema de diseño `packages/ui` (D17) + Hoy abogado en playground, capturas claro/oscuro | builder-app | feat/t4-ui | — (paquete aislado) | 150 min | 2-5 | ✅ |
| T4b | App real: shell + Hoy, Bandeja, Kanban, Lista, Calendario, Proyectos conectados a la API (D28) | builder-app | feat/t4b-app | T1, T4a (T2 en paralelo) | 180 min | 2-5 | ✅ |
| T5 | Asistente que encadena herramientas (Groq LLM + Whisper), `crates/llm` con clave en llavero, línea de tiempo, modo sin modelo | builder-conexiones | feat/t5-assistant | T1 (contrato §3) | 180 min | 2, 3, 5 | ✅ #14 (main b3c72ab) |
| T6 | Perfiles y onboarding conversacional | builder-app + builder-conexiones | t6-perfiles | T4, T5 | <…> | 2, 5 | ⏳ |
| T7 | Google Calendar dos vías + feed ICS | builder-conexiones + builder-nucleo | t7-calendario | T2 | <…> | 4 | ⏸️ post-hackatón (D48); en app solo "próximamente" |
| T8 | Puente de archivos `.team/` + preguntas (núcleo); el apartado de agentes (UI) va en T8b | builder-nucleo | feat/t8-bridge | T2 | 150 min | 6 | ✅ |
| T9 | Aprobaciones ntfy/Telegram con token | builder-conexiones + builder-nucleo | t9-aprobar | T8 | <…> | 6 | ⛔ fuera de la app (D43); #18 no se mergea |
| T10 | Voz (Whisper) — incluida en T5 | builder-conexiones | feat/t5-assistant | T5 | — | 3 | ✂️ fusionada en T5 |
| T11 | Segundo perfil | builder-app + builder-nucleo | t11-perfil2 | T6 | <…> | 5 | ⏳ |
| T12 | MCP (si alcanza), incluida `preguntar_usuario` | builder-nucleo | t12-mcp | T2 | <…> | 6 | 🔄 builder-nucleo (D51) |
| T13 | Avisos proactivos: resumen diario y alertas con horas de silencio; respuesta desde el celular crea el bloque | builder-nucleo + builder-conexiones | t13-proactivo | T3, T7, T9 | <…> | 4 | ✅ #12 (main 3b100df) |
| T14 | Preguntas de agentes en dos vías: detectar `→ @usuario` en el puente, bandeja "Preguntas", archivo de respuestas, envío al celular | builder-nucleo + builder-app + builder-conexiones | t14-preguntas | T8, T9 | <…> | 6 | ⏳ |
| T16 | Code Mode: API tipada `orbit` (.d.ts generado), sandbox QuickJS en el núcleo, `ejecutar` en modo ensayo con vista previa y confirmación; usado por el asistente y luego por MCP (`buscar_api`, `ejecutar`) (si alcanza) | builder-nucleo + builder-conexiones | t16-codemode | T2, T5 | <…> | 2-3, 6 | ⏳ |
| T15 | Respuesta hablada (voz del sistema) con interruptores de privacidad (si alcanza) | builder-nucleo + builder-app | t15-voz-salida | T5 | <…> | 3-4 | ⏳ |
| T17 | Panel "Orbit Lite" para Deska: web estática con @orbit/ui, motor en JS con los JSON y casos de `rules/`, acciones `compute_deadline`, `list_today`, `add_item` (D22) | builder-nucleo | feat/t17-deska | T3, T4a | 300 min | 6b | ✅ #23 (main 75bf60b); falta prueba en Deska real |
| T18 | Ventana de escritorio fiable (sin marco blanco, barra propia) + notificaciones Sileo con posición por ancho (D31) | builder-app | feat/t18-notify | T4b | 150 min | todos, 3, 4, 6 | ✅ #13 |
| T19 | Tablero de módulos con dockview + estilo sólido (radio 3/2 px), riel de íconos, módulos conectados, distribución por perfil (D34, D35); T19b suma Agentes, Asistente y Avisos | builder-app | feat/t19-board | T18 | 180 min | 2–6 | ✅ #16 (main 67a72e6) |
| T20 | Módulo Agentes (puente T8) + onboarding que arma el tablero por oficio + ajustes del tablero | builder-app | feat/t20-agents-onboarding | T19, T8 | 150 min | 2, 6 | ✅ #17 (main 6fe7bb9) |
| T21 | Estilo de las referencias de 21st.dev (D37): botón y esquinas 8/6 px, barra lateral, chat con orbe y atajos de Orbit, claro/oscuro | builder-app | feat/t21-style | T20 | 180 min | todos | 🧪 #21 (8d5de1c; animación 1075 → T23 el viernes) |
| T22 | Avisos en el escritorio: notificación nativa de Windows + respuesta en la app; recordatorios; preguntas de agentes (D43) | builder-conexiones | feat/t22-desktop-notices | T13, T18 | 120 min | 3, 4, 6 | ✅ #22 (main 0273d00) |
| T23 | Secciones como antes, cada una tablero de cajas (react-grid-layout); Chat como módulo; Configuración, Sobre mí, Cuenta (planes informativos → landing) (D46) | builder-app | feat/t23-section-boards | T21 | 240 min | 2, 3, 5, 6 | ⏳ tras la barra de T21 |
| T24 | Flujos: escribir en lenguaje natural, aprender de lo que hizo el asistente, ejecutar, módulo Flujos (D51) | builder-conexiones | feat/t24-workflows | T5 | 240 min | 3 | 🔄 |
| T25 | Voz en la app: micrófono → transcripción → asistente (D51) | builder-conexiones | feat/t25-voice | T24 | 90 min | 3 | ⏳ |
| T26 | 5 módulos de oficio (R1) + tableros de contador y médica (D52) | builder-app | feat/t26-trade-modules | T23, T26a | 240 min | 2, 5 | ✅ #27 (main 358b349) |
| T26a | Activar contador y médica + seed (D52) | builder-nucleo | feat/t26a-profiles | — | 45 min | 2 | ✅ #30 (main 2a34950) |
| T28 | Landing con planes D49 (Próximamente en lo que no existe); precios 21st 6247 a las 19:00 | builder-conexiones | feat/t28-landing | — | 180 min | — | ✅ #33 (main 6a2f028); falta bloque de precios 21st |
| T30 | H-sec-1: mutates obligatorio, bloqueo fail-closed en flujos | builder-conexiones | fix/t30-tool-mutates | T24b | 45 min | 3 | ✅ #34 (main e47bb31) |
| T31 | Horas de silencio configurables en Configuración | builder-conexiones | feat/t31-quiet-hours | T22 | 90 min | 4, 6 | 🧪 #35 (P2 ✅; falta UI) |
| T32 | Rediseño A: barra superior tipo Spotify, sistema sólido, scroll y menú propios, espaciado (D56) | builder-app | feat/t32-shell | T27 recortado | 180 min | todos | ⏳ |
| T33 | Rediseño B: vistas con tema único, huecos de módulo, Calendar shadcn (D56) | builder-app | feat/t33-views | T32 | 240 min | 2-5 | ⏳ |
| T34 | Rediseño C: Inicio con asistente que navega y actúa; voz en vivo (D56) | builder-conexiones | feat/t34-home-agent | T31 | 240 min | 2-3 | 🧪 #39 |
| T35 | Rediseño D: Agentes por feed/proyecto/agente; Bandeja → Flujos en grafo (D56, D57) | builder-nucleo | feat/t35-agents-flows | — | 180 min | 6 | ⏳ |
| T36 | Paso 5: herramienta plan_blocks (plan de estudio sin choques) | builder-conexiones | feat/t36-study-plan | T34 | 150 min | 5 | 🧪 #40 |
| T37 | Presupuesto de tokens para no chocar con 8000 tokens/min de Groq | builder-conexiones | fix/t37-token-budget | T36 | 90 min | 3, 5 | 🔄 |
| T40 | shadcn real, plano, transiciones fluidas (D62) | builder-app | feat/t40-shadcn-motion | #36–#38 | 240 min | todos | 🔄 |
| T41 | Dictar vs Hablar, orbe, asistente sin cortes por límites (D62) | builder-conexiones | feat/t41-dictate-talk | T37 | 150 min | 3, 5 | ⏳ |
| T42 | Refactorización completa del frontend con Opus 5.5 (D63), desde las 13:00 | builder-app (Opus 5.5) | feat/t42-frontend-refactor | T40 | 360 min | todos | ⏳ 13:00 |
| T43 | Conectar tu propio LLM (BYO) (D64) | builder-conexiones | feat/t43-byo-llm | T41 | 150 min | — | ⏳ |
| T44 | Módulos y motores propios por oficio (D64) | builder-nucleo | feat/t44-trade-engines | R2 | 240 min | 2, 5 | ⏳ |
| T45 | Menú por perfil y vistas añadibles (D64), dentro de T42 | builder-app | feat/t42-frontend-refactor | T42 | — | 2 | ⏳ 13:00 |
| T48 | Nube de cuentas y planes Gratis/Pro/Equipos lista para Vercel (apps/cloud; D69) | builder-nucleo | feat/t48-cloud | — | 300 min | P2 | ⏸ en pausa hasta que empiece la landing (D71) |
| T49 | Todo funcional: guardar, voz, asistente, controles muertos (D70) | builder-nucleo (2.ª instancia) | feat/t49-funcional | — | 240 min | P2 si toca claves/micrófono | 🔨 en curso |
| R2 | Investigación: módulos y menú por perfil (D64) | investigador | — | — | 90 min | — | 🔄 |
| T29 | Recorrido completo de la demo (pasos 2–6) en escritorio sobre main | qa-demo | — | #27, #30 | 90 min | 2–6 | 🔄 |
| R1 | Investigación: módulos característicos por carrera | investigador | — | — | 120 min | — | 🔄 |
| H5 | `demo --ui` recupera `.env.local` huérfano tras cierre sucio | builder-nucleo | fix/t2-demo-stale-env | — | 30 min | arranque | ✅ #20 |
| H18 | `respuestas.md` en hora local con offset (CONTRATOS §12) | builder-nucleo | fix/t8-answers-local-time | — | 30 min | 6 | ✅ #19 |
| … | | | | | | | |

Estados: ⏳ pendiente · 🔄 en curso · 🧪 en QA · 🔀 integrado · ✅ hecho · 🕳️ aceptado con hueco · ✂️ recortado · ⛔ bloqueado

> **Landing (entregable 3, D38):** apartado de pagos con el aspecto de la Pricing Section de 21st.dev (id 6247), rehecho a mano sin su código (D44), y el estilo de D37. Falta su grill (B2) y elegir quién la construye.

## Puntos de control
| Momento | Debe funcionar | Plan B si no |
|---|---|---|
| Hora 0–1 | T1: Tauri + Rust compilando, contratos escritos | Todos ayudan al integrador |
| Hora 6 | T2: núcleo Rust sirviendo ítems a la interfaz | API en TypeScript dentro de Tauri; Rust solo para motor de vencimientos y puente |
| Hora 12 | Paso 3 de DEMO.md de punta a punta | Se congela todo lo demás hasta que funcione |
| Congelamiento | Ruta del video en verde | Solo arreglos de la ruta |
| Cierre | README verificado, video grabado sobre `demo-ok-video` | — |

Tags: `demo-ok-<n>` en cada checkpoint verde; `demo-ok-video` para la grabación.

## Riesgos (actualizado 2026-12-11 11:00)
- **Cuota del proveedor del asistente** (Groq gpt-oss-120b: 1000 req y 8000 tokens/min): la cadena del paso 3 + 5 en el video puede chocar con 429. Mitigación: T37 (presupuesto de tokens), T41 (cola y reanudación), T43 (modelo propio como respaldo).
- **Cuotas de agentes** (Claude renueva a las 08:00 y a las 13:00; Codex limitado hasta las 9:53; cuentas tokenharbor, ver CONOCIDOS C19): relevos por LINEAMIENTOS.
- **Rediseño grande tarde** (T40/T42 a las 13:00): puede romper pasos 2–6 de DEMO. Mitigación: T29 sobre `main` antes y después; QA en ventana de escritorio.
- **Disco** (C: ~30 GB; target/ de Rust 10 GB por worktree): P4 en cada merge.
- **Windows Update reinicia el PC** (C18): se pierden terminales; relanzar según log.
- **Reglas legales sin validar** (`pending-lawyer`, H4): no presentar como asesoría; mostrar fuente y fecha.

## Punto de reanudación (2026-12-11 03:38)

- **main = 8b926e7.** Dentro: T13 avisos, T19/T20 perfiles y onboarding, T5 asistente con herramientas, T17 panel Deska + empaquetado (#25), T21 estilo 21st (#21), T22 avisos de escritorio (#22), T23 secciones como tableros sin temblor (#24), T12 MCP (#26), T24 flujos (#28) + T24b confirmación en código (#31, P2 aprobado), T25 voz (#29).
- **En curso:** T26a contador y médica (builder-nucleo, rama feat/t26a-profiles) · T26 cinco módulos de oficio (builder-app, #27 borrador) · T28 landing (builder-conexiones) · T27 pase de diseño (builder-app, tras T26).
- **Política D54:** el líder decide sin preguntar; QA por agentes también en ventana de escritorio; integrador fusiona con QA APROBADO (+P2 si builder-conexiones) y check.sh verde, y borra la rama.
- **Orden D53/D54:** funciones principales → frontend recomendado (T27) + landing (T28) → refactor de frontend que la persona indicará.
- **19:00 (vie):** cupo 21st.dev: CLI 1075 (animación barra) + 5689 (contacto); web Copy prompt 6247 (precios, para T28).
- **Pendientes conocidos:** H-sec-1 (lista MUTATING fija); avisos/horas de silencio no expuestos en Configuración; "Cambiar plan" sin URL hasta que exista la landing; video sin grabar; contraste AA sin medir.
- **Probar en escritorio:** `pwsh .team/probar.ps1 <rama>` (worktree orbit-wt/t23-preview, target compartido, copia .env).
- **Agentes (hc):** orbit-app (Claude Sonnet), orbit-nucleo (Codex), orbit-conexiones (OpenCode tokenharbor DeepSeek), orbit-qa e orbit-integrador (TokenRouter DeepSeek), orbit-huecos (Zen; gratis agotado), orbit-investigador (TokenRouter, libre), revisor-seguridad y QA Haiku como subagentes de Claude.

## Punto de reanudación (2026-12-11 05:30)
- **main = e47bb31** (+ #33 landing, #34 T30). Persona ausente hasta que avise; el líder sigue solo (D54).
- **En curso:** QA de #30/#27 (qa-demo) → T29 ruta completa · #35 T31 corrigiendo P2 (CORS PUT) → re-P2 + QA Haiku · builder-app T27 recortado → T32 → T33 · builder-nucleo (Codex) T35 · builder-conexiones T34 tras #35.
- **Rediseño:** D56 (qué), D57 (avanzar ya; 21st a las 19:00), D58 (impeccable principal + gsap/genjutsu), D59 (R-app-objetivo manda). Referencias en `.team/referencias/`.
- **Cuotas:** Codex renovada 05:00; Claude se renueva 08:00 (si builder-app se corta, Codex toma lo que quede).
- **19:00:** 21st.dev CLI 1075 + 5689, web 6247 → T32 barra plegable, landing precios.

## Programado
- **Hoy (D66):** terminar funciones; ~13:00 todos los agentes idle → la persona pasa el prompt → Opus 5.5 rehace el frontend de la **app** y luego el de la **landing** (tres referencias de Behance). **Mañana 07:00–12:30: video; entrega 13:00.**
- **2026-12-11 13:00 — T42 refactorización completa del frontend** (`.team/briefs/T42-builder-app.md`, D63). A esa hora: relanzar `orbit-app` con `claude --agent builder-app --model opus --effort high --add-dir C:/Users/mvale/Documents/orbit/.team` en `orbit-wt/t4b-app`, enviarle el brief. No antes.
- **2026-12-11 19:00** — 21st.dev (CLI 1075 + 5689, web 6247).
