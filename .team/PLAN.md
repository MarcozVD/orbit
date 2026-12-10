# Plan

## Alcance
- Producto: `docs/IDEA.md` · Ruta de demo: `DEMO.md` · Contratos: `CONTRATOS.md`
- Entregables (usuario, 2026-12-10 14:00): **1. producto** (prioridad), **2. video**, **3. landing**. Cada uno con su sesión de grill antes de construirse.
- Hackatón: jue 10 dic 14:00 → sáb 12 dic 14:00 (48 h). Entrega: sáb 14:00 (D8; por confirmar frente a la revisión del jurado 12:00–13:45).
- Duración del video: `<2 o 3 min: por confirmar con las reglas>`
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
| B5 Cierre | sáb 08:00–14:00 | QA como jurado (clon limpio) | Grabación sobre `demo-ok-video`, edición | Publicación + enlace al video | Entrega antes de las 12:00 si el jurado empieza a esa hora; margen hasta 14:00 |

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
| T0 | Repo público `orbit` + README básico (qué es, estado, stack, cómo correr) | huecos + líder | docs/t0-readme | — | 30 min | 7 | ⏳ |
| T1 | Esqueleto Tauri + Rust compilando, CONTRATOS.md, tipos generados, scripts/check.sh, seed, comando demo, CI de GitHub Actions | integrador | feat/t1-base | — | 120 min | todos | ⏳ |
| T2 | Store + eventos + API local | builder-nucleo | t2-store | T1 | <…> | 2-6 | ⏳ |
| T3 | Motor de vencimientos + reglas abogado + pruebas | builder-nucleo | feat/t3-rules | — (crate aislado) | 150 min | 3 | ⏳ |
| T4 | Vistas base: Hoy, kanban, lista, calendario, proyectos | builder-app | t4-vistas | T1 | <…> | 2-5 | ⏳ |
| T5 | Asistente texto → acción (LLM + herramientas) con **conexión de modelo propio** (clave en el llavero, probar conexión, Ollama) y modo sin modelo que no rompe la app | builder-conexiones | t5-asistente | T2 | <…> | 2-3 | ⏳ |
| T6 | Perfiles y onboarding conversacional | builder-app + builder-conexiones | t6-perfiles | T4, T5 | <…> | 2, 5 | ⏳ |
| T7 | Google Calendar dos vías + feed ICS | builder-conexiones + builder-nucleo | t7-calendario | T2 | <…> | 4 | ⏳ |
| T8 | Puente de archivos `.team/` + apartado de agentes | builder-nucleo + builder-app | t8-puente | T2, T4 | <…> | 6 | ⏳ |
| T9 | Aprobaciones ntfy/Telegram con token | builder-conexiones + builder-nucleo | t9-aprobar | T8 | <…> | 6 | ⏳ |
| T10 | Voz (Whisper) | builder-conexiones | t10-voz | T5 | <…> | 3 | ⏳ |
| T11 | Segundo perfil | builder-app + builder-nucleo | t11-perfil2 | T6 | <…> | 5 | ⏳ |
| T12 | MCP (si alcanza), incluida `preguntar_usuario` | builder-nucleo | t12-mcp | T2 | <…> | 6 | ⏳ |
| T13 | Avisos proactivos: resumen diario y alertas con horas de silencio; respuesta desde el celular crea el bloque | builder-nucleo + builder-conexiones | t13-proactivo | T3, T7, T9 | <…> | 4 | ⏳ |
| T14 | Preguntas de agentes en dos vías: detectar `→ @usuario` en el puente, bandeja "Preguntas", archivo de respuestas, envío al celular | builder-nucleo + builder-app + builder-conexiones | t14-preguntas | T8, T9 | <…> | 6 | ⏳ |
| T16 | Code Mode: API tipada `orbit` (.d.ts generado), sandbox QuickJS en el núcleo, `ejecutar` en modo ensayo con vista previa y confirmación; usado por el asistente y luego por MCP (`buscar_api`, `ejecutar`) (si alcanza) | builder-nucleo + builder-conexiones | t16-codemode | T2, T5 | <…> | 2-3, 6 | ⏳ |
| T15 | Respuesta hablada (voz del sistema) con interruptores de privacidad (si alcanza) | builder-nucleo + builder-app | t15-voz-salida | T5 | <…> | 3-4 | ⏳ |
| … | | | | | | | |

Estados: ⏳ pendiente · 🔄 en curso · 🧪 en QA · 🔀 integrado · ✅ hecho · 🕳️ aceptado con hueco · ✂️ recortado · ⛔ bloqueado

## Puntos de control
| Momento | Debe funcionar | Plan B si no |
|---|---|---|
| Hora 0–1 | T1: Tauri + Rust compilando, contratos escritos | Todos ayudan al integrador |
| Hora 6 | T2: núcleo Rust sirviendo ítems a la interfaz | API en TypeScript dentro de Tauri; Rust solo para motor de vencimientos y puente |
| Hora 12 | Paso 3 de DEMO.md de punta a punta | Se congela todo lo demás hasta que funcione |
| Congelamiento | Ruta del video en verde | Solo arreglos de la ruta |
| Cierre | README verificado, video grabado sobre `demo-ok-video` | — |

Tags: `demo-ok-<n>` en cada checkpoint verde; `demo-ok-video` para la grabación.

## Riesgos
- …

## Punto de reanudación
<qué estaba en curso, qué sigue, qué no tocar>
