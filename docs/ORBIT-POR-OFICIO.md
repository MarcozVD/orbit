# Orbit por oficio

> **Para:** líder, T45 (menú por perfil), plantillas de Inicio, guion del video (D65) y R4 (agentes).
> **Fecha:** 11 dic 2026 · **Base:** `main` = `a7c5a3a` (leído, no ejecutado) · **Pedido:** D77/T51 — «cómo lo utilizaría un abogado, cómo lo utilizaría yo, ingeniero de sistemas… que no sea notas súper general, sino aterrizar más lo que se tiene».
> **Regla de este documento:** lo que dice «real» está en el código hoy y se cita con archivo; lo que dice «próx.» **no existe** y va al roadmap; `[?]` es lo que no pude verificar.

**Leyenda**

| Marca | Significado |
|---|---|
| **real** | Está en `main` y lo verifiqué por lectura del código. No implica que lo haya ejecutado. |
| **próx.** | Diseñado y no construido. Se puede decir en el pitch solo como «viene». |
| `[?]` | No verificado (norma, dato externo o comportamiento que no pude comprobar). |
| **>flujo** | Camino concreto: dato de entrada → qué hace Orbit → resultado. |

**Los oficios que se aterrizan aquí:** abogado, ingeniero de sistemas (el caso de la persona), estudiante, contador y médica —los cinco que aparecen en el catálogo, en el video o en el seed—, más una tabla corta de los demás perfiles de [`PERFILES.md`](PERFILES.md).

---

## 0. La base que comparten todos los oficios

Antes de entrar por oficio: esto es lo que **hoy** es igual para todos, porque es el motor y no el oficio.

| Pieza | Qué hace | Dónde | Estado |
|---|---|---|---|
| **Inicio** | Saludo con nombre, «ayer se trabajó en X», «vence Y mañana» y 2–3 acciones de un clic. Es el asistente en el centro. | `apps/desktop/src/views/HomeView.tsx`, `views/home.ts` | real |
| **Hoy** | Resumen (4 cifras, plan, vencimientos) + módulos de oficio en columna lateral y franja inferior. | `views/SummaryScreen.tsx`, `board/view-layout.ts:86-100` | real |
| **Bandeja** | Ítems sin clasificar, con detalle al lado. | `views/InboxView.tsx` | real |
| **Calendario** | Dos pestañas: Agenda (día) y Mes. | `views/CalendarAgenda.tsx`, `CalendarView.tsx` | real |
| **Espacios de trabajo** | Kanban + Lista + Vencimientos por espacio o proyecto. | `board/ViewScreen.tsx:196-207` | real |
| **Agentes (Equipo)** | Tareas abiertas de agentes, preguntas pendientes (se responden en la app) y agentes que reportan; filtros por proyecto/agente. | `board/AgentsModule.tsx:100-130` | real |
| **Flujos** | Pasos armados con las herramientas del asistente que se ejecutan en local, con grafo y estado por paso. | `assistant/WorkflowsModule.tsx` | real |
| **Asistente** | Chat y orbe. 10 herramientas: `find_project`, `create_item`, `compute_deadline`, `schedule_block`, `schedule_reminder`, `plan_blocks`, `list_spaces`, `list_today`, `run_workflow`, `navigate`. Pide confirmación antes de escribir. | `assistant/tools.ts` | real |
| **Voz de entrada** | Dictado a texto (Whisper vía `POST /api/assistant/transcribe`); el texto nunca se envía solo. | `App`/`HomeView.tsx:163-171`, `assistant/voice.ts` | real |
| **Motor de vencimientos** | Días hábiles, festivos 2026–2027, vacancia judicial, unidades; cada cálculo guarda regla, norma y días excluidos, y la UI lo muestra. | `crates/rules`, `rules/co/**` | real |
| **Fórmulas de oficio** | Tres fórmulas como datos con rastro de cálculo y fuente: OEE (industrial), caída de tensión (eléctrica), dosificación por peso (médica). | `apps/desktop/src/data/trade-formulas.json` | real |
| **Perfiles** | Cuatro paquetes: abogado, estudiante, contador, médica. Cambiar de perfil aplica espacios, vocabulario y módulos. | `crates/store/data/profiles.json` | real |
| **MCP** | Servidor por stdio: `leer_tablero`, `crear_item`, `mover_item`, `calcular_vencimiento`, `listar_hoy`, `preguntar_usuario`. | `crates/mcp/src/tools.rs` | real (sin pantalla de conexión) |
| **Puente de archivos** | Lee `.team/` y escribe `respuestas.md`: así aparece en Orbit el propio equipo de agentes que construyó la app. | `crates/bridge` | real |
| **Perfil propio, combinar perfiles, crear espacios** | La promesa de `IDEA.md` §3 y §7.3. | — | **próx.** (H112; sin paquete de desarrollador aún, H111) |
| **Menú por perfil y pre-acciones del oficio** | `default_menu` y `pre_actions` están declarados en `profiles.json` y **nadie los lee**. | `profiles.json:17-47` | **próx.** (H109, H110) |

**Módulos por defecto y módulos que se añaden.** El perfil trae sus módulos de Hoy (`trade_modules` en `profiles.json`); los transversales —semáforo, semana académica, matriz cliente × mes, calculadora de fórmulas, ficha 360— **se añaden** desde «Añadir módulo» (`view-layout.ts:61-62`). La calculadora de la médica, al añadirse, abre con la fórmula de dosificación ya elegida (`TradeModules.tsx:387`). En las listas de cada oficio lo marco cuando es así.

**Lo que esto significa para el pitch:** Orbit no es «Notion con IA». Es un motor de fechas y un asistente con herramientas, y encima de eso cada oficio trae su paquete (vocabulario, espacios, módulos, reglas). Eso es lo que se puede defender hoy; lo demás se dice «próximamente».

---

## 1. Abogado (perfil principal del video)

**Paquete real:** `profile:lawyer` — espacios **Procesos**, **Poderdantes**, **Audiencias**; vocabulario proceso / actuación / audiencia (`profiles.json:3-45`).
**Módulos reales:** **Radar de términos**, **Ficha de proceso**, **Audiencias y preparación** (`board/sections.ts:59-61`, `board/JudicialModules.tsx`).
**Reglas reales:** reposición 3 días hábiles (CGP art. 318), apelación de auto 3 (art. 322), ejecutoria 3 (art. 302), contestación en verbal 20 (art. 369) — con festivos y vacancia (`rules/co/lawyer/terms.json`, `rules/co/judicial-recess.json`).

### 1.1 Un día de trabajo

| Momento | Qué abre | Qué le avisa | Qué le pide al asistente |
|---|---|---|---|
| **Mañana (7:30)** | **Inicio**: «Buenos días; ayer trabajaste en Pérez vs. Gómez; esto es lo que viene». Luego **Hoy**. | Radar de términos ordenado por fecha y audiencias del día. | «Me notificaron por estado un auto que niega pruebas en el proceso Pérez.» |
| **Media mañana** | **Ficha de proceso**: próximo término pendiente + últimas actuaciones; **Ver cálculo** abre el desglose con días excluidos. | El semáforo de vencimientos por proceso (módulo que se añade) y el radar del perfil. | «Reserva dos horas mañana para el memorial.» → `schedule_block`. |
| **Tarde** | **Bandeja** y el expediente del proceso que toca; **Calendario → Agenda** para la audiencia de mañana. | Aviso de término que cae en vacancia (20 dic – 10 ene): el motor corre el conteo al día hábil siguiente. | «Marca audiencia el 12 a las 9.» → `create_item` tipo evento. |
| **Cierre (18:00)** | **Calendario → Mes** y el radar otra vez. | Qué vence en las próximas semanas, con la norma de cada término. | «¿Qué me vence esta semana?» → `list_today` / radar. |

### 1.2 Tres flujos propios

**>flujo 1 · Llega un auto notificado por estado → término → bloque → recordatorio**

1. **Entrada:** «Me notificaron por estado un auto que niega pruebas en el proceso Pérez».
2. Orbit: `find_project` («Pérez») → `compute_deadline` con `rule_id: reposicion` y calendario `co-judicial` → `create_item` (actuación con fecha) → `schedule_block` (bloque antes del vencimiento) → `schedule_reminder`.
3. **Resultado:** la actuación aparece en el radar y en la ficha del proceso; el bloque, en Hoy; el cálculo guardado se puede abrir y muestra la norma y los días excluidos (festivos, vacancia).

**Estado:** las cinco piezas existen y el motor es determinista, pero **la cadena completa no está verde**: la frase exacta del guion solo busca el proceso y pregunta (H96) y la cuarta llamada puede dar 429 (H103). Hoy se puede grabar lo que sí llega; no fingir el resto (ver `docs/DEMO-GUION.md`, paso 3).
**Falta para que sea cierto:** que el asistente lea la fecha de notificación del texto libre y no de una pregunta; que el aviso salga del reloj real y no de `tick` (H72).

**>flujo 2 · Audiencia de mañana → preparación**

1. **Entrada:** la audiencia del seed, mañana 09:00, con dos tareas `depends_on` («Revisar expediente y pruebas», «Confirmar citaciones y enlace») (`crates/cli/src/seed.rs:101-126`).
2. Orbit: **Audiencias y preparación** lista la audiencia con sus tareas de preparación; se marcan desde la propia tarjeta y se pueden **vincular** tareas nuevas del mismo proceso (`JudicialModules.tsx:87-147`).
3. **Resultado:** al cierre del día se ve qué falta para la audiencia sin abrir el expediente en otro lado.

**Estado:** real. Es el flujo más sólido del perfil: no depende del modelo.

**>flujo 3 · Cierre de semana: qué se mueve y qué se radica**

1. **Entrada:** el radar de términos y el calendario del mes.
2. Orbit: el radar agrupa por proceso y muestra días restantes y «sin cálculo guardado»; el asistente arma los bloques de la semana siguiente (`plan_blocks`) o crea actuaciones por chat.
3. **Resultado:** una lista corta de lo que hay que hacer antes del lunes, con cada término justificado por su norma.

**Estado:** radar y calendario, real. **Falta:** memoriales y plantillas, control de documentos con vigencia (poderes, certificados), honorarios y cobro, y lectura de estados de la Rama Judicial `[?]` (no hay API oficial; `PERFILES.md` §2.1 ya lo marca como frágil).

### 1.3 Pantallas y datos

- **Usa (real):** Inicio, Hoy (radar de términos + ficha de proceso + audiencias y preparación + chat), espacio Procesos en Kanban y Lista, Calendario, Bandeja, buscador (`Ctrl+K`); el semáforo por proceso y la ficha 360 se añaden como módulo. Agentes solo si trabaja con agentes.
- **Datos (real):** procesos, actuaciones con fecha, cálculos guardados con su solicitud y resultado, festivos y vacancia, audiencias con tareas vinculadas.
- **Específico del oficio:** el vocabulario (proceso/actuación/audiencia), las cuatro reglas con su norma y la vacancia judicial en el conteo.
- **Genérico:** todo lo demás (ítems, kanban, calendario, avisos, asistente).
- **Falta:** expediente documental, plantillas de memorial, intereses moratorios e indexación (`PERFILES.md` §7.15), «procesos sin movimiento en X días», clientes con honorarios. El paquete declara tres pre-acciones («Marcar audiencia», «Registrar auto», «Vence término») que hoy no aparecen en la interfaz (H110).

### 1.4 Agentes internos del oficio

| Agente | Qué haría | Hoy |
|---|---|---|
| **Lector de autos** | Recibe el texto del auto, identifica tipo de providencia, fecha y proceso; propone el término. | **próx.** El motor ya calcula si le das la regla; nadie clasifica el texto. Diseño de las 8 capas en R4/T51. |
| **Verificador de términos** | Recalcula y contrasta con la norma antes de guardar; avisa si el término cae en vacancia. | **real en parte:** el motor excluye festivos y vacancia y muestra el rastro; no hay agente que lo contraste (H4: validación jurídica pendiente). |
| **Redactor de memoriales** | Borrador a partir de la actuación y una plantilla. | **próx.** No hay plantillas ni Code Mode (`crates/sandbox` es placeholder). |
| **Radar de inactividad** | Detecta procesos sin movimiento y propone actuación. | **próx.** `PERFILES.md` §2.1 lo lista como widget. |

**Lo que vería en la app:** una tarjeta de pregunta del agente en **Agentes** («¿El auto es apelable?») que se responde ahí mismo y queda en `respuestas.md` (real, puente de archivos). Las demás filas, cuando existan, reportarían igual: por MCP o por el puente.

### 1.5 Propuesta de valor y qué mostrar hoy

> **«Los términos no se cuentan a mano: Orbit los calcula con el Código General del Proceso, los festivos y la vacancia, y te muestra por qué vence ese día.»**

**Se puede mostrar hoy, sin inventar:** onboarding → Procesos/Poderdantes/Audiencias; radar de términos con días; «Ver cálculo» con días excluidos y norma; audiencia de mañana con su checklist; cambio de perfil.
**No mostrar:** la cadena completa de voz del paso 3 como si funcionara (H96), ni avisos nativos no observados (H101).

---

## 2. Ingeniero de sistemas (el caso de la persona)

**Paquete real:** **no hay**. `profiles.json` trae abogado, estudiante, contador y médica; `IDEA.md` §3 promete «Desarrollador / quien usa agentes» y `PERFILES.md` §2.11 lo describe, pero no está construido (H111). El perfil «Estudiante de ingeniería de sistemas» es otra cosa: materias y entregas.
**Lo que sí tiene hoy:** el **apartado de Agentes**, **Flujos**, los espacios de cualquier perfil (para proyectos) y el asistente.

### 2.1 Un día de trabajo

| Momento | Qué abre | Qué le avisa | Qué le pide al asistente |
|---|---|---|---|
| **Mañana (8:00)** | **Inicio**, luego **Agentes → Equipo**. | Preguntas de agentes sin responder y tareas abiertas de los agentes; agente que dejó de reportar. | «¿Qué quedó pendiente de los agentes anoche?» / «Crea la tarea “revisar PR 42” en Proyectos». |
| **Media mañana** | **Flujos** (si tiene uno armado) y el espacio de proyectos en Kanban. | Aviso de pregunta nueva de un agente (tarjeta o toast de la app). | «Responde al agente que sí, que use la rama `fix/x`.» |
| **Tarde** | **Hoy**: vencimientos y el bloque reservado para revisar código. | Lo que vence hoy y los bloques que se cruzan. | «Reserva 15:00–16:00 para revisar el despliegue.» |
| **Cierre (18:30)** | **Agentes → Historial** y el tablero del proyecto. | Runs terminados, fallidos y en espera de aprobación. | «¿Qué hicieron los agentes hoy y qué falló?» |

### 2.2 Tres flujos propios

**>flujo 1 · Un orquestador (o un agente) reporta avance por MCP**

1. **Entrada:** el agente de código termina una tarea y llama `crear_item` o `mover_item` contra el servidor MCP de Orbit.
2. Orbit: escribe en el mismo SQLite que usa la app; el bus publica el evento y la UI se refresca (el módulo Agentes sondea cada 10 s, H61).
3. **Resultado:** el tablero del proyecto y **Hoy** reflejan el avance sin que la persona copie nada de la terminal.

**Estado:** el servidor MCP es real (`crates/mcp`, arranque `orbit mcp`, stdio). **Falta:** pantalla para conectar el orquestador (no hay UI de conexiones MCP), y el webhook `POST /api/agent-events` de `CONTRATOS.md` §5 **no existe** (H6), así que hoy la vía es MCP o el puente de archivos, no webhook.

**>flujo 2 · Un agente pregunta y la persona responde desde Orbit**

1. **Entrada:** el agente llama `preguntar_usuario` («¿Despliego a producción?») o escribe su pregunta en el puente.
2. Orbit: la pregunta entra en **Agentes → Preguntas**; avisa; si el agente llamó por MCP, espera la respuesta.
3. **Resultado:** se responde con botón o texto, el agente recibe la respuesta y, en el puente, queda en `respuestas.md`.

**Estado:** real de punta a punta en el código; en QA el flujo dentro de la app funcionó (18 tareas, 17 preguntas, 9 agentes). La notificación **nativa** no se observó (H101): mostrar el aviso de la app, no afirmar el de Windows.

**>flujo 3 · Incidente o PR antes de un despliegue**

1. **Entrada:** un agente reporta «CI rojo en el PR 42» como tarea o pregunta.
2. Orbit: aparece en Agentes y en el Kanban; el asistente reserva un bloque (`schedule_block`) y, al cerrar, `plan_blocks` reparte el resto del día.
3. **Resultado:** el incidente tiene dueño visible (agente o persona), hora y estado; no vive en un chat aparte.

**Estado:** las piezas reales son el tablero, las preguntas y los bloques. **Falta:** integración con repos/CI, severidad de incidentes, certificados y dominios por vencer, costos de nube (`PERFILES.md` §7.9) — todo **próx.**

### 2.3 Pantallas y datos

- **Usa (real):** Inicio, **Agentes** (Equipo: tareas, preguntas, runs; filtros por proyecto y agente), **Flujos**, espacios en Kanban/Lista, Calendario, Bandeja, Configuración (modelo y voz).
- **Datos (real):** ítems y proyectos escritos por la API o por agentes, runs, preguntas y respuestas, `.team/` leído por el puente.
- **Específico:** el apartado de Agentes y el puente de archivos; la idea de que el agente sea un actor más (`ActorKind::Agent`).
- **Genérico:** el resto del día (fechas, bloques, tablero).
- **Falta:** el paquete del oficio (H111), crear espacios propios (H112), repos/CI, costos, y que el menú muestre «Proyectos · Agentes · Flujos» como pedía T45 (H109).

### 2.4 Agentes internos del oficio

| Agente | Qué haría | Hoy |
|---|---|---|
| **Triage de incidentes** | Lee el error del CI, clasifica severidad y abre la tarea con el contexto. | **próx.** No hay conector de repos; el agente puede escribir el ítem por MCP si alguien se lo pide. |
| **Resumen de PR** | Sintetiza el diff y qué falta para fusionar. | **próx.** Sin RAG ni servicio de agentes (R4/T51). |
| **Guardián de certificados y dominios** | Vigila vencimientos y avisa con margen. | **próx.** Sería el motor M6 de `PERFILES.md` §6 sobre el motor de vencimientos que ya existe. |
| **Cronista del sprint** | Cierra el día con lo que hicieron los agentes y lo que quedó. | **real en parte:** el Historial de Agentes y el puente ya dan la materia prima; nadie la redacta. |

**Lo que vería en la app:** lo mismo que el abogado con sus agentes: tarjetas de pregunta, tareas con dueño agente y el historial de runs. Es la sección que el jurado ya vio en el paso 6 del video.

### 2.5 Propuesta de valor y qué mostrar hoy

> **«Tus agentes trabajan en la terminal; tú ves el avance, respondes sus preguntas y decides, en el mismo tablero donde está tu día.»**

**Se puede mostrar hoy:** Agentes con datos reales del equipo (18 tareas, 17 preguntas, 9 agentes en la última QA), responder una pregunta y verla en `respuestas.md`, el grafo de un flujo, y un ítem creado por MCP.
**No mostrar:** un perfil «desarrollador» en el catálogo (no existe), ni webhook, ni repos/CI.

---

## 3. Estudiante

**Paquete real:** `profile:student` — **Materias**, **Entregas**, **Personal**; vocabulario materia / entrega / parcial (`profiles.json:129-243`).
**Módulos reales:** **Carga y choques de la semana**, **Plan por bloques**, **Nota necesaria y promedio**; la **semana académica** (clases + plan de estudio) es un módulo real que se añade (`board/AcademicModules.tsx`, `board/TradeModules.tsx:218-298`).

### 3.1 Un día de trabajo

| Momento | Qué abre | Qué le avisa | Qué le pide al asistente |
|---|---|---|---|
| **Mañana (6:30)** | **Hoy**: entregas y evaluaciones que vencen y la carga de la semana. | Clases y entregas del día; lo que se cruza. | «Tengo parcial de cálculo el viernes.» |
| **Mediada la mañana** | **Carga y choques de la semana**: minutos en agenda, entregas y estimaciones, citas que se cruzan. | «2 citas o bloques se cruzan». | «Reparte el estudio del parcial en bloques que no choquen con clases.» → `plan_blocks`. |
| **Tarde** | **Plan por bloques** (sugerido / reservado) y el Kanban de Entregas. | Entregas de la semana y cuánto falta. | «Marca la entrega del prototipo como hecha.» |
| **Cierre** | **Nota necesaria y promedio** antes de la siguiente evaluación. | — | «Llevo 3,2 de 5 y el parcial vale 30 %: ¿cuánto necesito?» (hoy: se calcula en el módulo, no por chat). |

### 3.2 Tres flujos propios

**>flujo 1 · Parcial el viernes → plan sin choques**

1. **Entrada:** «Tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes».
2. Orbit: `create_item` de los dos pendientes → `plan_blocks` reparte bloques alrededor de clases, laboratorio y asesoría que ya están en la semana (el seed los trae: `seed.rs:218-253`).
3. **Resultado:** bloques «sugeridos» en la semana académica (módulo que se añade); al aceptarlos pasan a reservados y aparecen en Hoy.

**Estado:** el planificador y la semana son reales; **la cadena del paso 5 del video no está verde** (duplica el pendiente, fechas erróneas y no llega a `plan_blocks`, H97). El módulo **Plan por bloques** sí muestra lo que exista.

**>flujo 2 · Entrega con hitos → cerrar a tiempo**

1. **Entrada:** una entrega con fecha y estimación de minutos (el seed estima 60 min por ítem).
2. Orbit: entra en Entregas, aparece en la carga de la semana y en Hoy; se marca hecha desde el tablero o por chat.
3. **Resultado:** la carga de la semana baja y el plan de estudio se recalcula.

**Estado:** real. **Falta:** checklist de trabajo en grupo y recordatorios escalonados 7/3/1 días (`PERFILES.md` §2.3): el perfil no declara reglas (`rule_ids: []`), así que los avisos son los genéricos de vencimiento.

**>flujo 3 · «¿Cuánto necesito para pasar?»**

1. **Entrada:** nota máxima, nota para aprobar, evaluaciones con su peso y el peso que falta.
2. Orbit: **Nota necesaria y promedio** calcula promedio, acumulado y nota requerida; avisa si la meta es alcanzable (`AcademicModules.tsx:20-68`).
3. **Resultado:** la respuesta con la fórmula visible: acumulado = Σ nota×peso; necesaria = (objetivo − acumulado) ÷ peso pendiente.

**Estado:** real, pero **efímero**: no guarda notas ni promedios entre sesiones. Persistirlos es **próx.**

### 3.3 Pantallas y datos

- **Usa (real):** Inicio, Hoy (carga y choques + plan por bloques + nota necesaria), Materias, Entregas, Calendario, Bandeja; la semana académica y la ficha 360 se añaden como módulo.
- **Específico:** vocabulario materia/entrega/parcial y los tres módulos académicos.
- **Genérico:** todo lo demás.
- **Falta:** notas persistidas, horario importado (Moodle/Canvas/Teams), hábitos, checklists de grupo.

### 3.4 Agentes internos del oficio

| Agente | Qué haría | Hoy |
|---|---|---|
| **Planificador** | Reparte el estudio antes de cada parcial según peso y choques. | **real en parte:** `plan_blocks` + módulo de semana; no es un agente con modelo, es una herramienta determinista. |
| **Lector del aula virtual** | Trae fechas de Moodle/Canvas. | **próx.** Sin conector. |
| **Tutor de repaso** | Explica el tema y arma preguntas. | **próx.** El asistente no tiene RAG de apuntes. |

### 3.5 Propuesta de valor y qué mostrar hoy

> **«Tu semana, tus entregas y tu nota: Orbit reparte el estudio alrededor de tus clases y te dice cuánto necesitas para pasar.»**

**Se puede mostrar hoy:** semana académica con clases y bloques, carga con cruces, nota necesaria calculada en vivo con datos inventados, plan de estudio por materia. **No mostrar** el plan del paso 5 como armado por el asistente si no lo estuvo (H97).

---

## 4. Contador

**Paquete real:** `profile:accountant` — **Clientes**, **Obligaciones**, **Documentos**; vocabulario cliente / obligación / vencimiento (`profiles.json:245-347`).
**Módulos reales:** **Calendario de obligaciones DIAN** y **Semáforo por cliente** (`board/AccountingModules.tsx`).
**Datos reales:** tabla 2026 con tres obligaciones (IVA bimestral, IVA cuatrimestral, anticipo de régimen simple), 10 dígitos de NIT (`crates/store/data/dian-calendar-2026.json`, `reviewed_on: 2026-12-11`, `validated_by: pending-accountant`).

### 4.1 Un día de trabajo

| Momento | Qué abre | Qué le avisa | Qué le pide al asistente |
|---|---|---|---|
| **Mañana (8:00)** | **Hoy**: semáforo por cliente. | Qué cliente tiene el próximo vencimiento y cuántos días quedan. | «¿Qué vence esta semana de mis clientes?» |
| **Media mañana** | **Calendario DIAN**: cliente + obligación + período + último dígito del NIT → fecha. | La fecha que sale de la tabla, con la fuente y el aviso de validación pendiente. | «Registra el IVA bimestral 11–12 de Alfa, NIT termina en 7.» → hoy, el formulario; por chat, **próx.** (H110). |
| **Tarde** | **Obligaciones** en Kanban/Lista; tareas del cierre (conciliar, soportes). | Obligaciones vencidas y pendientes por cliente. | «Agrega a mi cliente Beta un pendiente de conciliación.» |
| **Cierre** | **Semáforo** + matriz de obligaciones por mes (módulo que se añade). | Qué queda sin registro y qué está cumplido. | «¿Qué clientes están al día?» |

### 4.2 Tres flujos propios

**>flujo 1 · Cliente nuevo con su NIT → sus fechas del año**

1. **Entrada:** cliente con último dígito de NIT, régimen y obligaciones.
2. Orbit: **Calendario DIAN** cruza obligación + período + dígito y devuelve la fecha; al registrar, crea la obligación en Obligaciones con etiqueta `dian:2026:iva-bimestral:11-12:<dígito>` y la fuente en la descripción (`AccountingModules.tsx:36-43`).
3. **Resultado:** el cliente aparece en el semáforo con su próximo vencimiento y la fecha se puede auditar contra la tabla.

**Estado:** real, con **una** tabla (2026, tres obligaciones). **Falta:** el resto de obligaciones y regímenes, la tabla 2027, y la validación por un contador (H108, H4). Hoy la app avisa «Validación profesional pendiente» y muestra la tabla como histórica después de enero de 2027.

**>flujo 2 · Cierre mensual por cliente**

1. **Entrada:** el cliente y sus pendientes del cierre (conciliar, soportes, borrador).
2. Orbit: ítems en Obligaciones con fecha; el Kanban muestra el avance; el semáforo dice si hay algo abierto.
3. **Resultado:** se ve qué clientes están listos y cuáles no, sin abrir el software contable.

**Estado:** real como flujo de tareas. **Falta:** checklist de cierre como plantilla, documentos que debe enviar cada cliente y recordatorio «no ha enviado a X días» (`PERFILES.md` §7.16).

**>flujo 3 · Semana de vencimientos**

1. **Entrada:** la semana.
2. Orbit: semáforo por cliente, ordenado por próximo vencimiento; matriz cliente × mes en Obligaciones (módulo que se añade).
3. **Resultado:** una lista de a quién apurar y qué presentar.

**Estado:** real (semáforo y matriz). **Falta:** aviso al cliente y honorarios/cartera.

### 4.3 Pantallas y datos

- **Usa (real):** Hoy (semáforo por cliente + calendario DIAN + obligaciones; la matriz cliente × mes se añade), espacio Clientes, Kanban/Lista de Obligaciones, Calendario.
- **Específico:** la tabla DIAN con dígito de NIT, la etiqueta `dian:` y el semáforo por cliente.
- **Genérico:** vencimientos, tareas, tablero, avisos.
- **Falta:** alta de cliente por chat (pre-acciones vacías, H110), tabla completa/2027, calculadoras de retención y UVT, documentos por cliente.

### 4.4 Agentes internos del oficio

| Agente | Qué haría | Hoy |
|---|---|---|
| **Lector de calendario DIAN** | Actualiza la tabla cada año desde el decreto/PDF y marca lo cambiado. | **próx.** La tabla está cargada a mano y sin validar (H108). |
| **Revisor de soportes** | Revisa que el cliente envió lo del cierre y reclama lo que falta. | **próx.** No hay adjuntos (H66). |
| **Preparador de borrador** | Arma el borrador del cierre con lo registrado. | **próx.** Sin plantillas ni Code Mode. |

### 4.5 Propuesta de valor y qué mostrar hoy

> **«Cada cliente tiene su calendario: Orbit cruza la tabla de la DIAN con el último dígito del NIT y te dice qué vence, con la fuente a la vista.»**

**Se puede mostrar hoy:** la tabla 2026 en vivo (cliente + obligación + período + dígito → fecha), el registro con su etiqueta, el semáforo por cliente, los dos clientes ficticios del seed (IVA 2027-01-18; anticipo RST 2027-01-26). **No ocultar:** «validación profesional pendiente» y que la tabla es de 2026.

---

## 5. Médica

**Paquete real:** `profile:doctor` — **Pacientes**, **Agenda**, **Controles**; vocabulario paciente / pendiente / cita (`profiles.json:348-450`).
**Módulos reales:** **Agenda de controles** y **Seguimiento de pacientes**, con aviso de privacidad visible: iniciales, sin nombres ni datos clínicos (`board/MedicalModules.tsx:10`).
**Fórmula real:** **dosificación por peso** (`trade-formulas.json:53-72`) con la advertencia «no reemplaza el criterio clínico».

### 5.1 Un día de trabajo

| Momento | Qué abre | Qué le avisa | Qué le pide al asistente |
|---|---|---|---|
| **Mañana (7:00)** | **Hoy**: agenda médica y controles. | Citas y controles del día (el seed trae dos mañana: 10:00 y 11:00). | «Agenda control de L. M. mañana a las 11.» |
| **Media mañana** | **Agenda de controles**: cada control con botón **Avisar 15 min antes**. | «Recordatorio registrado» o «sin margen para avisar». | «Recuérdame revisar la agenda antes de las 10.» |
| **Tarde** | **Seguimiento de pacientes**: pendientes por paciente, con iniciales. | Seguimientos por vencer. | «Marca como hecho el seguimiento de A. R.» |
| **Cierre** | **Dosificación por peso** si toca calcular, y la agenda de mañana. | — | «Calcula la dosis de 12 kg a 50 mg/kg/día en 3 tomas.» (hoy: módulo Calculadora, no chat). |

### 5.2 Tres flujos propios

**>flujo 1 · Control mañana → aviso interno**

1. **Entrada:** cita de control fechada (evento en Agenda).
2. Orbit: **Agenda de controles** calcula el recordatorio 15 min antes y crea un ítem tipo recordatorio en Controles con etiqueta de la cita (`MedicalModules.tsx:18-35`); evita duplicados si ya existe.
3. **Resultado:** el control queda en la agenda interna con aviso; no se avisa al paciente (eso no existe).

**Estado:** real como registro interno. Si el aviso **suena** depende del motor de avisos y de `tick` en demo/debug (H72): no prometer la notificación nativa.

**>flujo 2 · Seguimiento de pacientes**

1. **Entrada:** tareas de seguimiento por paciente en Controles.
2. Orbit: **Seguimiento** cuenta pendientes y completados por paciente, siempre en iniciales; se completa desde la tarjeta (`MedicalModules.tsx:58-92`).
3. **Resultado:** al final del día se sabe a quién le toca control y a quién le falta un seguimiento.

**Estado:** real, con casos ficticios.

**>flujo 3 · Dosificación por peso**

1. **Entrada:** peso, dosis indicada (mg/kg/día), tomas y concentración de la presentación.
2. Orbit: calcula dosis diaria → por toma → volumen, con cada paso y su fórmula a la vista.
3. **Resultado:** el volumen por toma con advertencia de que no reemplaza la ficha ni el criterio clínico.

**Estado:** real (aritmética verificable). **No guarda nada** y no debe guardar datos de pacientes: el texto del módulo lo dice.

### 5.3 Pantallas y datos

- **Usa (real):** Hoy (agenda de controles + seguimiento de pacientes; la calculadora de dosificación se añade y viene preset a esa fórmula), espacio Pacientes, Agenda en Calendario, Controles.
- **Específico:** vocabulario paciente/cita/control, iniciales en vez de nombres, y la dosificación como fórmula por defecto del perfil (`TradeModules.tsx:387`).
- **Genérico:** citas, vencimientos, avisos, bloques.
- **Falta:** autorizaciones de EPS, RIPS/facturación (marco normativo cambiante `[?]`, `PERFILES.md` §2.5), turnos de enfermería, recordatorio **al paciente**, inventario de insumos del consultorio.
- **Límite de diseño:** Orbit **no es historia clínica**; no guarda diagnósticos ni notas clínicas (`PERFILES.md` §2.5). Decirlo en el video, no esconderlo.

### 5.4 Agentes internos del oficio

| Agente | Qué haría | Hoy |
|---|---|---|
| **Preparador de agenda** | Revisa la agenda del día y prepara los pendientes de cada control, en iniciales. | **próx.** La agenda de controles ya lista; nadie la prepara. |
| **Guardián de autorizaciones** | Vigila vencimiento de autorizaciones de EPS. | **próx.** Motor M6 sin construir. |
| **Reclamador de seguimientos** | Detecta pacientes sin control en X días. | **próx.** |

**Lo que nunca haría:** leer ni resumir contenido clínico. Si un agente toca salud, es administrativo y con datos ficticios en la demo.

### 5.5 Propuesta de valor y qué mostrar hoy

> **«La agenda, los controles y los seguimientos en un solo lugar, con los nombres a la vista solo cuando tú quieras y el cálculo a la vista siempre.»**

**Se puede mostrar hoy:** agenda con dos controles ficticios, «Avisar 15 min antes», seguimiento por paciente en iniciales, dosificación con su rastro. **No mostrar:** RIPS, autorizaciones EPS ni historia clínica.

---

## 6. Los demás oficios (una línea cada uno)

Ninguno tiene paquete en `profiles.json`: se listan para el roadmap y para el catálogo de la landing (`apps/landing/src/sections/Trades.tsx` ya los marca como «próximamente»).

| Oficio | Dolor que ataca | Módulos que usaría | Hoy |
|---|---|---|---|
| **Docente** | planeación, notas y acudientes en tres sitios | Horario, Notas por curso, Checklists, Bitácora | **próx.** |
| **Ingeniero civil / obra** | cronograma vs. ejecutado, bitácora, licencias y pólizas | Cronograma con hitos, Bitácora, Documentos con vigencia | **próx.** (el motor de vencimientos ya sirve para licencias) |
| **Licitaciones** | hitos del pliego que no se mueven | Cronograma, Checklists de habilitantes, Vencimientos | **próx.** |
| **Freelancer creativo** | cobrar y aprobaciones | Clientes, Tiempo y cobro, Seguimientos | **próx.** |
| **Inmobiliario / ventas** | seguimiento a prospectos | Clientes, Seguimientos, Citas, Cronograma | **próx.** |
| **Emprendedor** | todo mezclado | Vencimientos, Clientes, Finanzas ligeras | **próx.** |
| **Psicólogo** | sesiones recurrentes y documentación | Citas recurrentes, Seguimientos (sin contenido clínico) | **próx.** |
| **Laboratorio / farmacia** | lotes, cadena de frío, calibraciones | Inventario M1, Mediciones M2, Documentos M6 | **próx.** |
| **Agronomía** | periodo de carencia y aplicaciones | Registro M7, Inventario M1, Costos M4 | **próx.** |
| **Personal** | pendientes, citas, renovaciones | Vencimientos (SOAT, pasaporte), Hábitos, Finanzas | **próx.** como perfil; el motor ya lo cubre |
| **Perfil propio** | lo que no cabe en un catálogo | los módulos que elija | **próx.** (H112) |

Los ocho motores genéricos (M1–M8) están descritos en `PERFILES.md` §6: la apuesta es **no** construir 23 apps, sino motores con paquete de datos por carrera.

---

## 7. Qué es genérico y qué es específico

| Capa | Genérico (una sola vez) | Específico del oficio (paquete) | Cómo está hoy |
|---|---|---|---|
| **Vocabulario** | ítem, proyecto, evento, espacio | proceso/actuación/audiencia; materia/entrega/parcial; cliente/obligación; paciente/cita | **real**, datos en `profiles.json` |
| **Espacios** | Kanban, Lista, Vencimientos, Calendario, Bandeja, Agentes | Procesos, Poderdantes, Audiencias; Materias, Entregas, Personal; Clientes, Obligaciones, Documentos; Pacientes, Agenda, Controles | **real**; no se pueden crear espacios nuevos (H112) |
| **Módulos de Hoy** | agenda, chat, vencimientos, plan, calculadora, matriz, semana | radar de términos, ficha de proceso, audiencias; carga, bloques, nota; calendario DIAN, semáforo; agenda de controles, seguimiento | **real**, pero el código de cada módulo está atado a los `space_id` del seed (`AccountingModules.tsx:10-11`) |
| **Reglas** | motor de días hábiles, festivos, vacancia, unidades | términos del CGP; tabla DIAN por NIT | **real**; estudiante y médica sin reglas propias (`rule_ids: []`) |
| **Pre-acciones** | «crear ítem», «reservar bloque» | «Registrar auto», «Marcar audiencia», «Nueva entrega» | **próx.**: declaradas y sin lector (H110) |
| **Calculadoras** | motor de fórmulas con rastro | OEE; caída de tensión; dosificación | **real** (3 fórmulas, no todas por perfil) |
| **Menú** | las seis secciones fijas | menú declarado por perfil (`default_menu`) | **próx.**: nadie lee `default_menu` (H109) |
| **Agentes** | MCP, preguntas, runs, puente `.team/` | agentes de oficio (lector de autos, triage, guardián de certificados) | **real** el sustrato; los agentes de oficio, **próx.** (R4/T51) |

**Conclusión honesta:** hoy lo específico es **datos y presentación** (vocabulario, espacios y módulos de lectura); lo genérico es **el motor**. Lo que falta para que «cualquier oficio» sea cierto de verdad es el paquete del oficio y la posibilidad de armarlo (H109–H112).

---

## 8. Lo que falta para que este documento sea verdad (huecos)

Registrados en `.team/HUECOS.md` en esta pasada:

| ID | Qué falta | Severidad |
|---|---|---|
| **H109** | `default_menu` declarado y sin lector: la barra lateral es igual para todos (T45 no entregado) | media |
| **H110** | `pre_actions` declaradas y sin lector: las acciones del oficio no aparecen ni las usa el asistente | media |
| **H111** | No hay paquete de «desarrollador / ingeniero de sistemas» pese a `IDEA.md` §3 y al caso de la persona | media |
| **H112** | No se pueden crear espacios propios ni combinar perfiles: solo los 12 espacios de los 4 paquetes | media |

Ya abiertos y directamente citados aquí: **H4** (validación jurídica y de festivos), **H108** (tabla DIAN 2026 y datos de oficio sin validar), **H96/H97/H103** (ruta del video), **H6** (webhook de agentes), **H63** (onboarding casa el oficio solo por nombre), **H69** (Deska sin probar), **H72** (tick de avisos), **H102** (avisos sin filtrar por perfil), **H66** (adjuntos y voz de salida), **H61** (Agentes sondea en vez de escuchar).

---

## 9. Frases para la landing y el video

Una por oficio, listas para el pitch de 2 minutos (D65: qué es, para quién, cómo funciona por dentro). La columna «Respaldo» dice qué pantalla existe hoy y qué queda como «próximamente».

| Oficio | Frase | Respaldo |
|---|---|---|
| **Abogado** | «Los términos se calculan con el CGP, los festivos y la vacancia, y te muestran por qué vence ese día.» | **sí**: radar + Ver cálculo |
| **Ingeniero de sistemas** | «Tus agentes construyen; tú ves el avance y respondes lo que preguntan, sin salir de tu día.» | **sí en la app**, no en el perfil |
| **Estudiante** | «Orbit reparte el estudio alrededor de tus clases y te dice cuánto necesitas para pasar.» | **sí**: semana + nota necesaria (el plan por chat, según H97) |
| **Contador** | «Cada cliente tiene su calendario: la tabla de la DIAN cruzada con su NIT, con la fuente a la vista.» | **sí**: calendario DIAN 2026 |
| **Médica** | «Agenda, controles y seguimientos juntos; los nombres ocultos y el cálculo a la vista.» | **sí**: agenda + seguimiento (aviso nativo según H72) |
| **Los demás** | «El mismo motor sirve para obra, licitaciones, freelancers y tu propio oficio.» | **próx.**: decirlo como roadmap |

**Regla para el pitch:** ninguna frase de esta tabla autoriza a decir que existe el perfil que no existe. «Orbit se arma según tu oficio» es cierto para los cuatro paquetes; para el resto, «viene».

---

## Para quien construya lo siguiente

- **T45 (menú por perfil):** los menús ya están escritos como datos y sin lector — `profiles.json` → `default_menu`. Abogado: Hoy, Procesos, Audiencias, Calendario. Estudiante: Hoy, Calendario, Materias, Entregas, Agentes, Flujos. Contador: Hoy, Clientes, Obligaciones, Calendario. Médica: Hoy, Pacientes, Agenda, Controles. Sale gratis convertirlos en la barra lateral; el trabajo es la transición y el «+ Añadir vista».
- **Plantillas de Inicio:** el brief de `views/home.ts` ya usa el vocabulario del perfil; las mismas tres frases (ayer, mañana, siguiente acción) funcionan para los cinco oficios cambiando el sustantivo.
- **R4 (agentes):** los agentes de oficio de §1.4, §2.4, §3.4, §4.4 y §5.4 son el caso de uso concreto de las 8 capas: leer (RAG del expediente/aula/tabla), clasificar (tipo de auto, severidad), proponer (término, plan, borrador) y preguntar (tarjeta en Agentes).
