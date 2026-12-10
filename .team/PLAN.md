# Plan

## Alcance
- Producto: `docs/IDEA.md` · Ruta de demo: `DEMO.md` · Contratos: `CONTRATOS.md`
- Congelamiento: `<hh:mm>` · Cierre: `<hh:mm>` · Entrega: `<hh:mm>`
- Segundo perfil: `<estudiante | contador>`
- Suposiciones: <…>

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
| T1 | Esqueleto Tauri + Rust compilando, CONTRATOS.md, tipos generados, scripts/check.sh, seed, comando demo | integrador | t1-base | — | <…> | todos | ⏳ |
| T2 | Store + eventos + API local | builder-nucleo | t2-store | T1 | <…> | 2-6 | ⏳ |
| T3 | Motor de vencimientos + reglas abogado + pruebas | builder-nucleo | t3-rules | T1 | <…> | 3 | ⏳ |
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
