# Orbit (nombre provisional): el organizador que se arma según tu profesión

> Documento de producto, versión 2. Recoge la visión completa y las decisiones tomadas para la hackatón. La parte A es el producto a largo plazo; la parte B es lo que se construye y se muestra en la hackatón. El reparto de tiempos lo hace el equipo.

---

## Índice

**Parte A — Producto**
1. Qué es
2. El problema
3. Para quién
4. Diferencial frente a lo que ya existe
5. Principios
6. Modelo de dominio
7. Perfiles por profesión
8. Hoy: el plan del día
9. Proyectos
10. Vistas
11. Asistente de voz y texto
12. Pre-acciones
13. Apartado de agentes (para quien trabaja con agentes)
14. Conexiones: calendarios y otras apps
15. Workflows
16. Widgets, mods y PhoneBox
17. Plataformas
18. Sync y colaboración
19. Seguridad y privacidad
20. Insights
21. Arquitectura técnica
22. Stack y estructura del repositorio
23. Modelo de negocio
24. Roadmap por fases

**Parte B — Hackatón**
25. Reglas y rúbrica
26. Alcance de la hackatón
27. Guion del video
28. README y evidencia en el repositorio
29. Tareas antes de la hackatón
30. Puntos de control
31. Riesgos
32. Decisiones tomadas y abiertas

**Anexo** — Trazabilidad: de dónde sale cada requisito

---

# Parte A — Producto

## 1. Qué es

**Orbit es un organizador de escritorio que se arma según tu profesión.** Calendario, tareas y proyectos en un solo lugar, sincronizado con el calendario que ya usas. Cada perfil trae las reglas de su oficio (por ejemplo, el cálculo de términos para un abogado o las entregas para un estudiante). Un asistente de voz y texto te ayuda a capturar y ordenar. Y si trabajas con agentes de IA, cualquier orquestador se conecta y actualiza tus proyectos mientras avanza.

**Frase corta:** *Tu trabajo, organizado como lo organiza tu oficio.*

**Lo que NO es:**
- No es una herramienta de desarrolladores. Los desarrolladores tienen su apartado, pero el producto es para cualquier profesión.
- No es una app manejada por un agente. La IA es una ayuda: el asistente de voz y texto para todos, y el apartado de agentes para quien los use.

---

## 2. El problema

- Cada profesión se organiza distinto, pero las apps de productividad dan una hoja en blanco (Notion) o están pensadas para un solo tipo de usuario (Linear para ingeniería).
- Lo que más duele de cada oficio no lo resuelve ninguna app genérica. Un abogado cuenta términos a mano en días hábiles, descontando festivos y vacancia judicial; si se le pasa uno, pierde el recurso. Un estudiante cruza horarios, entregas y parciales. Un contador vive del calendario tributario.
- El calendario, las tareas y los proyectos están en apps distintas.
- Quien trabaja con agentes de IA (equipos de agentes, orquestadores como el de herdrapp con varios agentes, Hermes, OpenClaw) no tiene un lugar donde ver cómo avanzan sus proyectos sin abrir terminales.

---

## 3. Para quién

| Perfil | Qué gana |
|---|---|
| **Abogado** | Procesos con sus actuaciones, términos calculados con la norma, audiencias en el calendario, Hoy con lo que vence |
| **Estudiante** | Materias, horario, entregas y parciales, Hoy con lo que toca estudiar |
| **Contador** | Clientes, vencimientos tributarios, cierres |
| **Desarrollador / quien usa agentes** | Proyectos que se actualizan solos mientras sus agentes trabajan |
| **Personal / otro** | Pendientes, hábitos, rutinas, lo que la persona quiera organizar |

La persona puede elegir un perfil, combinarlos o crear uno propio.

---

## 4. Diferencial frente a lo que ya existe

**Lo que ya existe y no conviene presentar como novedad:**
- **Notion** convirtió su IA en agentes: Custom Agents (v3.3, febrero de 2026) que corren solos y se conectan por MCP, y una External Agents API (mayo de 2026, beta privada) para agentes externos como Claude Code o Codex. Funciona con créditos desde mayo de 2026.
- **Linear** trata a los agentes como miembros del equipo: se les asignan issues y su agente propio escribe código con Claude Code y Codex.
- **Kanbans para agentes de código** (Cline Kanban, Claude Code Kanban, Agent Kanban, Vibe Kanban, que anunció cierre): tableros donde cada tarjeta es una tarea de un agente de código.

**Lo que Orbit hace distinto:**

| | Notion | Linear | Kanbans de agentes | **Orbit** |
|---|---|---|---|---|
| Para quién | Equipos, documentos | Equipos de ingeniería | Desarrolladores | **Una persona, cualquier profesión** |
| Configuración | Lienzo en blanco | Pensado para devs | Pensado para devs | **Se arma sola según tu oficio, conversando con el asistente** |
| Reglas del oficio | Tú armas fórmulas | No | No | **Vienen en el perfil (términos, entregas, vencimientos)** |
| Tu día | Calendario aparte | No | No | **Hoy: tu calendario real + vencimientos + bloques de trabajo** |
| Agentes | Los suyos en su nube | De código, en la nube | De código | **Apartado abierto a cualquier orquestador, local** |
| Dónde viven los datos | Nube | Nube | Local | **Local, en tu máquina** |

**Los tres diferenciales que se defienden en el video:**
1. **Perfiles con reglas, no plantillas.** El perfil de abogado no solo renombra cosas: calcula términos con la norma y los festivos y lo muestra.
2. **El asistente arma tu app.** Le cuentas qué haces y construye tu espacio; luego capturas por voz o texto y el asistente aplica las reglas de tu oficio.
3. **Cualquier equipo de agentes reporta aquí.** Un orquestador (como el de herdrapp con 5 agentes) actualiza el kanban mientras construye, por MCP, API o leyendo sus archivos.

**Pendiente de verificar:** servicios colombianos de vigilancia judicial (se mencionaron Monolegal, Lupa Jurídica, Litigio Virtual, sin verificar). Si ya alertan términos, el diferencial del perfil de abogado debe apoyarse en que está integrado al día completo de la persona (Hoy, calendario, proyectos) y en que muestra el cálculo y la norma.

---

## 5. Principios

1. **Para cualquier profesión.** Nada técnico es obligatorio; todo lo técnico se puede esconder.
2. **Local-first.** Los datos viven en tu máquina; la nube es opcional.
3. **Una sola fuente de verdad, muchas vistas.** Todo es un ítem que se ve como kanban, lista, calendario, etc.
4. **La IA ayuda, no manda.** El asistente propone; la persona decide.
5. **Los agentes son una opción, no el centro.** Quien los usa tiene su apartado; quien no, ni lo ve.
6. **Auditable.** Cuando la app calcula algo (un término, un vencimiento), muestra cómo lo calculó.
7. **Extensible.** Perfiles, widgets, mods, workflows e integraciones los puede crear cualquiera.

---

## 6. Modelo de dominio

| Entidad | Qué es |
|---|---|
| **Usuario** | La persona, con uno o varios perfiles |
| **Perfil** | Paquete de profesión: vistas, vocabulario, categorías, pre-acciones, reglas, prioridades de Hoy |
| **Espacio** | Categoría o nicho: Procesos, Clientes, Materias, Casa, Agentes… |
| **Proyecto** | Cualquier cosa con objetivo y avance: un proceso judicial, una tesis, una obra, un software |
| **Ítem** | Unidad básica con `tipo`: tarea, evento, vencimiento, nota, hito, recordatorio, bloque de tiempo |
| **Regla** | Lógica de un perfil que genera ítems: "auto notificado → vencimiento en N días hábiles" |
| **Cálculo** | Rastro de cómo se obtuvo una fecha: norma, días contados, días excluidos |
| **Vista** | Kanban, lista, calendario, timeline, tabla, Hoy, con filtros guardables |
| **Actor** | Quién hizo algo: persona, asistente, agente u orquestador, workflow, integración |
| **Agente / Orquestador** | Sistema externo conectado a un proyecto (herdrapp, Claude Code, Hermes, OpenClaw…) |
| **Run** | Una ejecución reportada por un agente: progreso, logs, aprobaciones |
| **Evento** | Todo cambio queda registrado con su actor; es la columna vertebral |
| **Conexión** | Calendario u otra app sincronizada |
| **Workflow** | Disparador → condiciones → acciones |
| **Widget / Mod** | Extensión instalada con manifiesto y permisos |

**Campos mínimos de un ítem:** `id, tipo, titulo, descripcion, estado, espacio_id, proyecto_id, responsable (actor), fecha_inicio, fecha_fin, vence_el, calculo_id, duracion_estimada, prioridad, etiquetas, dependencias, recurrencia, origen (manual | asistente | regla | agente | conexión), creado_por, actualizado_por`.

**Por qué Actor + Evento:** como cada cambio queda firmado, salen solos el historial ("lo movió el tester del equipo"), la actividad en vivo, la sincronización y la auditoría.

---

## 7. Perfiles por profesión

### 7.1 Cómo se arma
- **Onboarding conversacional:** el asistente pregunta, por voz o texto, a qué te dedicas y qué quieres organizar. Ejemplo: *"Soy abogado, llevo procesos civiles y laborales y tengo audiencias casi todas las semanas."*
- Con eso aplica el **paquete** de la profesión y crea espacios, columnas, pre-acciones y los primeros proyectos.
- **Alternativa rápida:** elegir el perfil de una lista.
- Se pueden tener varios perfiles ("Modo trabajo", "Modo U", "Personal") y cambiar con un clic.
- **Adaptación continua:** lo que no usas se esconde; lo que usas mucho sube.

### 7.2 Qué trae cada paquete

Cada perfil es una **combinación de módulos compartidos** (Vencimientos, Expedientes, Clientes, Seguimientos, Citas, Tiempo y cobro, Checklists, Bitácora, Cronograma, Horario académico, Notas, Hábitos, Finanzas ligeras) + un **paquete de reglas** + **vocabulario** + **widgets**. Así, diez módulos alcanzan para docenas de perfiles y la persona puede armar el suyo.

**Segunda capa: herramientas del oficio.** Además de organizar, cada carrera trabaja con cosas propias: el ingeniero industrial con precios y costos de la empresa, el químico con reactivos y mediciones, el agrónomo con aplicaciones y periodos de carencia. Para eso hay **ocho motores de oficio** genéricos (inventario con lotes y vencimientos, registro de mediciones con límites, calculadoras con trazabilidad, precios/costos/recetas, mantenimiento por uso, documentos con vigencia, registros con plantilla e indicadores) que cada carrera usa con su **paquete de datos** (catálogos, unidades, fórmulas, plantillas). Cada paquete es un mod (§16). El perfil de estudiante hereda una versión reducida de las herramientas de su carrera.

**El catálogo completo, con 14 perfiles investigados (abogado, contador, estudiante, docente, salud, psicólogo, construcción, licitaciones, freelancer, inmobiliario, desarrollador, emprendedor, personal y perfil propio), está en `docs/PERFILES.md` (Parte 1), y las herramientas de 23 carreras —ingenierías industrial, química, de alimentos, civil, eléctrica, electrónica, mecánica, ambiental, de sistemas, agronomía, farmacia, laboratorio, administración, economía, derecho, contaduría, salud, psicología, comunicación, diseño, veterinaria, docencia y estudiantes— en la Parte 2.** Resumen de los principales:

| Perfil | Vocabulario | Espacios de arranque | Reglas | Pre-acciones | Vista inicial |
|---|---|---|---|---|---|
| **Abogado** | Proyecto → *proceso*; tarea → *actuación* | Procesos, Clientes, Audiencias | Cálculo de términos en días hábiles | Marcar audiencia, Registrar auto, Vence término | Hoy + Calendario |
| **Estudiante** | Proyecto → *materia*; tarea → *entrega* | Materias, Entregas, Personal | Recordatorios antes de entregas y parciales; bloques de estudio | Nueva entrega, Marcar parcial | Hoy + Calendario |
| **Contador** | Proyecto → *cliente* | Clientes, Obligaciones | Vencimientos tributarios por calendario y NIT | Nueva obligación | Hoy + Lista |
| **Desarrollador** | — | Proyectos, Agentes | Avance desde orquestadores conectados | Conectar orquestador, Nueva tarea | Kanban + Agentes |
| **Personal** | — | Casa, Hábitos, Pendientes | Recurrencias | Nueva tarea, Nuevo hábito | Hoy + Lista |
| **Propio** | Lo define la persona | Lo define la persona | Opcional | Lo define la persona | Lo define la persona |

### 7.3 Motor de vencimientos (base de las reglas)
Un solo motor sirve a todos los perfiles:
- **Entrada:** fecha de inicio, cantidad, unidad (días hábiles, calendario, meses), calendario de exclusiones (festivos, vacancia judicial, cierres), regla aplicada.
- **Salida:** fecha de vencimiento + **cálculo explicado**: norma, días contados, días excluidos y por qué.
- **Determinista y con pruebas:** cada regla tiene casos de prueba validados por alguien del oficio.
- Las tablas de festivos y vacancia son datos configurables por año, no código.

**Ejemplo (perfil abogado):** "Auto notificado por estado el lunes → recurso de reposición: 3 días hábiles (art. 318 CGP) → vence el jueves; se excluye el festivo del…". Las reglas jurídicas concretas se validan con un abogado antes de publicarlas.

---

## 8. Hoy: el plan del día

La vista central para todos los perfiles. Cada mañana cruza:
- tu calendario real (Google u otro conectado): reuniones, audiencias, clases;
- lo que vence hoy y en los próximos días (manual o calculado por reglas);
- tus pendientes y prioridades;
- (si usas agentes) lo que tus agentes están haciendo o necesita tu aprobación.

Y propone un plan con **bloques de tiempo** en tus huecos libres:
> "Tienes libre de 9 a 11. Te sugiero preparar el recurso del proceso Pérez (vence el jueves). De 3 a 4, revisar el informe de la materia de Software."

Puedes aceptar, mover o descartar. Lo aceptado se vuelve bloque en el calendario y, si hay conexión, aparece también en tu Google Calendar.

**Planificación hacia atrás:** para cada vencimiento, Hoy reserva el bloque de trabajo **antes** de la fecha límite y con margen (por ejemplo, preparar el recurso un día antes de que venza), no el mismo día.

### 8.1 Tiempo y foco
- Cronómetro por ítem (iniciar y detener) y registro de horas por proyecto o cliente.
- Modo enfoque (pomodoro) desde una pre-acción.
- Reporte semanal: en qué se fue el tiempo (ver §20).

---

## 9. Proyectos, tareas, notas y bandeja de entrada

**Tareas:** subtareas, dependencias ("no empieza hasta que termine X"), prioridades, etiquetas y recurrencias.

**Notas:** en markdown, ligadas a un ítem o a un proyecto.

**Bandeja de entrada:** lo que entra sin clasificar (voz, texto rápido, agentes, conexiones, compartido desde otra app) cae aquí y el asistente propone dónde va.

**Proyectos:**

Registro de proyectos de cualquier tipo: un proceso judicial, una tesis, una obra, un cliente o un software.
- Avance automático (% de ítems hechos), hitos, próxima fecha clave, responsables.
- Se abre en cualquier vista.
- Historial con actor: qué hizo la persona, qué hizo el asistente, qué hizo un agente.
- **Conectar agentes es una opción del proyecto**, no un tipo de proyecto.

---

## 10. Vistas

| Vista | Uso |
|---|---|
| **Hoy** | Plan del día |
| **Kanban** | Flujo por columnas configurables por espacio |
| **Lista / To-do** | Lo rápido |
| **Calendario** (día, semana, mes) | El tiempo; arrastrar un ítem lo agenda |
| **Timeline / Gantt** | Proyectos con fechas y dependencias |
| **Tabla** | Filtrar, ordenar, editar en masa |
| **Agentes** | Runs y aprobaciones (solo si se usan) |
| **Dashboard** | Widgets y métricas |

Todas leen el mismo modelo y se pueden guardar con filtros.

---

## 11. Asistente de voz y texto

Es la IA que usan todos los perfiles. **No es un agente que maneja la app:** es una ayuda que propone y pide confirmación.

- **Captura:** *"Me notificaron ayer un auto en el proceso Pérez, tengo tres días"* → crea la actuación, aplica la regla, calcula el vencimiento y lo pone en Hoy.
- **Agenda:** *"Audiencia el martes a las 9 en el Juzgado 3"*, *"Parcial de cálculo el 15"*.
- **Ordenar:** *"Pasa todo lo de Clientes de mañana al viernes"*, *"¿Qué tengo esta semana?"*.
- **Armar la app:** el onboarding conversacional (§7.1).
- **Activación:** botón, atajo global (Ctrl+Espacio desde cualquier app) y cuadro de texto.
- **Voz:** grabación + transcripción con Whisper (API o local con `whisper-rs`). La Web Speech API no funciona de forma fiable dentro de la vista web de Tauri.
- **Confirmación:** antes de acciones masivas o destructivas muestra lo que va a hacer.
- **Herramientas:** el asistente usa las mismas operaciones que la API/MCP de la app. Para acciones compuestas (onboarding, órdenes masivas, planear Hoy) escribe un script contra la API tipada de Orbit y lo ejecuta en el sandbox local en modo ensayo (§13.5): menos viajes al modelo, menos latencia en la voz.
- **Modelo:** API en la nube o modelo local (Ollama) para quien quiera privacidad total. Si se usa la nube, se dice claramente.

### 11.2 Trae tu propio modelo (plan gratis)
En el plan gratis, **el asistente se activa solo si conectas un modelo al que ya tengas acceso.** Orbit no pone ni paga el LLM.
- **Opciones:** tu propia clave de API (Anthropic, OpenAI, Google u otro proveedor compatible, o un intermediario como OpenRouter) o un modelo local (Ollama, LM Studio).
- **Asistente de conexión:** pasos guiados con capturas para conseguir y pegar la clave, botón de "probar conexión" y opción de un clic para instalar un modelo local. Pensado para alguien que no es técnico.
- **La clave vive en el llavero del sistema operativo**, nunca en la base de datos ni en los logs, y solo se envía al proveedor elegido.
- **La app avisa** que el costo del modelo lo cobra el proveedor, no Orbit, y muestra un estimado de uso.
- **Sin modelo conectado, Orbit funciona igual en lo esencial:** onboarding eligiendo el perfil de una lista, vistas, Hoy, motor de vencimientos, calculadoras, pre-acciones con formularios, calendario, avisos y el apartado de agentes (los agentes traen su propio modelo). Lo que se apaga es lo que necesita lenguaje natural: el cuadro de texto libre, la voz de entrada con interpretación, el onboarding conversacional, el plan del día redactado y Code Mode para el asistente.
- **Según el modelo:** si el modelo conectado es pequeño o local y no escribe bien TypeScript, el asistente usa herramientas directas en vez de Code Mode.
- **Pro** incluye el modelo de Orbit en la nube, sin configurar nada, y la voz natural; quien tenga Pro también puede seguir usando su propio modelo.
- **Memoria de preferencias:** "no me pongas nada antes de las 8".

### 11.1 El asistente también te habla
La conversación va en los dos sentidos.

**a) Responde con voz.** Si le preguntas "¿qué tengo mañana?", contesta hablando además de escribir.
- Síntesis de voz del sistema operativo desde el núcleo Rust (Windows, macOS y Linux), sin costo; voz más natural con un servicio en la nube (Pro).
- Interruptores: "solo con audífonos" y "no leer nombres de clientes ni pacientes".

**b) Te habla primero (proactivo).**
- **Resumen del día** a la hora que elijas: *"Buenos días. Hoy tienes audiencia a las 9 y mañana vence el término del proceso Pérez. ¿Te reservo una hora para el recurso?"*. Respondes sí o no, por voz, texto o desde el celular.
- **Alertas que importan:** vencimientos cercanos, choques de agenda, un bloque que se va a perder, una pregunta de un agente sin responder.
- **Canales:** notificación nativa del escritorio, ntfy o Telegram al celular, y voz si la app está abierta.
- **Reglas para no molestar:** horas de silencio, máximo de avisos por día, agrupar avisos y nunca leer datos sensibles en voz alta por defecto.

**c) Te pregunta cuando le falta algo.** Si capturas *"audiencia el martes"* sin hora ni proceso, pregunta lo que falta en vez de adivinar.

---

## 12. Pre-acciones

- **Botones por perfil:** "Marcar audiencia", "Registrar auto", "Nueva entrega", "Marcar fecha", "Iniciar foco 25 min".
- **Cuadro de texto en cada pre-acción:** escribes como hablas ("entrega de ética el 10 a las 6 pm") y el asistente lo convierte en la acción.
- **Paleta de comandos** (Ctrl+K): todo desde el teclado.

---

## 13. Apartado de agentes (para quien trabaja con agentes)

Solo aparece si la persona lo activa. Es una **puerta abierta a cualquier sistema de agentes**, no a uno en particular.

### 13.1 Qué permite
- Conectar uno o varios orquestadores o agentes a un proyecto: herdrapp con su equipo, Claude Code, OpenCode, Hermes, OpenClaw, Codex o un script propio.
- Ver cómo avanza el proyecto en el kanban mientras los agentes trabajan: el orquestador crea, mueve y comenta tarjetas.
- Ver los runs (qué agente, qué tarea, progreso, logs).
- **Aprobaciones:** cuando un agente pide permiso, la persona aprueba desde la app o desde el celular.
- Lanzar trabajo a un agente desde una tarjeta (roadmap).
- **Monitor de procesos** (roadmap): el núcleo Rust detecta procesos de agentes en segundo plano y lee sus logs aunque el agente no reporte por sí mismo.
- Costos por agente y proyecto (roadmap).

### 13.2 Tres formas de conectarse

| Vía | Para quién | Cómo |
|---|---|---|
| **MCP** | Orquestadores que hablan MCP | Pocas herramientas directas para lo común (`leer_tablero`, `crear_item`, `mover_item`, `reportar_progreso`, `pedir_aprobacion`, `preguntar_usuario`) + **Code Mode**: `buscar_api` y `ejecutar` (§13.5) |
| **API local / webhook / CLI** | Cualquier herramienta o script (herdrapp, bots propios) | `POST /api/agent-events` o `orbit mover T3 hecho` |
| **Puente de archivos** | Equipos que escriben su estado en archivos | La app vigila una carpeta (por ejemplo la `.team/` del kit de agentes: `PLAN.md`, `log.md`, handoffs) y la refleja en el kanban, con cada agente como actor |

El puente de archivos permite que un equipo de agentes aparezca en Orbit **sin cambiar nada en su forma de trabajar**.

### 13.3 Agentes que te preguntan (dos vías)
Los kanbans de agentes muestran lo que hace el agente, pero sus preguntas siguen atrapadas en la terminal. En Orbit, cuando un agente u orquestador necesita una decisión, **la pregunta te llega a ti** y tu respuesta vuelve al agente.

- **Por MCP:** herramienta `preguntar_usuario(pregunta, opciones?, urgencia)` que espera la respuesta (o devuelve "pendiente" si el agente prefiere seguir con otra cosa).
- **Por el puente de archivos:** Orbit detecta en la carpeta vigilada los mensajes dirigidos al usuario (por ejemplo, `ESCALA` o `PREGUNTA … → @usuario` en `.team/canal.md`) y los muestra. Tu respuesta se escribe **solo** en un archivo de respuestas definido (por ejemplo `.team/respuestas.md`), con fecha, pregunta original y tu texto. El orquestador lo lee.
- **Por API / CLI:** `POST /api/questions` y `orbit responder <id> "texto"`.
- **Desde el celular:** la pregunta llega por ntfy (con botones si hay opciones) o por Telegram, y se responde ahí mismo.
- **En la app:** bandeja "Preguntas" con lo pendiente, quién pregunta, desde cuándo y en qué proyecto; widget de preguntas sin responder.
- **Seguridad:** Orbit nunca ejecuta lo que dice una pregunta; solo entrega texto. Escribe únicamente en el archivo de respuestas configurado. Cada respuesta queda en el historial con su actor.

Encaja con el kit de agentes del usuario, que ya usa `ESCALA` hacia el orquestador y un comunicador por Telegram vía Hermes.

### 13.4 Aprobaciones desde el celular
Sin app móvil propia en la primera versión:
- **Telegram** (vía el bot o Hermes que la persona ya use), o
- **ntfy**, que manda notificaciones push con botones "Aprobar / Rechazar" a Android e iOS.
- Toda aprobación lleva un token firmado y de un solo uso. Nadie puede aprobar sin él.

### 13.5 Code Mode: la API de Orbit como código
Inspirado en Code Mode de Cloudflare y en la llamada programática de herramientas de Anthropic: en vez de que un modelo llame herramientas una por una, **escribe un pequeño script que las llama** y solo el resultado vuelve al modelo. Cloudflare reporta un 81 % menos de tokens al presentar un servidor MCP como API de TypeScript; Anthropic, un flujo que bajó de unos 150.000 a unos 2.000 tokens.

**Cómo funciona en Orbit:**
- **API tipada:** los tipos que ya se generan desde Rust a TypeScript (§21) se publican como `.d.ts` del objeto `orbit` (ítems, proyectos, perfiles, vencimientos, motores de oficio, calendario, agentes). Esa es la descripción que lee el modelo.
- **Herramientas de Code Mode:**
  - `buscar_api(tema)` devuelve solo los tipos que hacen falta;
  - `ejecutar(codigo, modo)` corre el script.
- **Modo ensayo por defecto:** el script corre dentro de una transacción que no se guarda; Orbit muestra el cambio ("se moverán 12 tareas al viernes, se crearán 3 bloques") y se aplica solo con confirmación. Para un agente externo, si el script toca más de N ítems o hace algo destructivo, se convierte en una **aprobación** que llega al celular.
- **Quién lo usa:** el asistente (onboarding conversacional, órdenes masivas, planear Hoy, consultas a los motores de oficio) y los orquestadores externos por MCP.

**Sandbox local en el núcleo Rust:**
- Motor de JavaScript liviano embebido (QuickJS con `rquickjs`).
- Sin red, sin disco, sin procesos: solo el objeto `orbit`, con los permisos de quien ejecuta (la persona, el asistente o un agente concreto).
- Límite de tiempo, de memoria y de cantidad de operaciones por script.
- Todo cambio pasa por el bus de eventos con su actor; el script completo queda en el historial.
- El mismo sandbox sirve después para los mods (§16).

**Por qué local y no solo el de Anthropic:**
- Con la llamada programática de Anthropic el código corre en su contenedor, así que los datos intermedios salen de la máquina (y la función no es elegible para retención cero de datos).
- No funciona con todos los modelos (Claude Haiku 4.5 no la soporta) ni con otros proveedores u Ollama.
- El Code Mode local funciona con cualquier modelo que escriba TypeScript y mantiene el principio local-first.
- **La llamada programática de Anthropic queda como opción** para quien use la API de Claude y prefiera no ejecutar nada en su equipo.

**Base mínima:** si el sandbox no está, las herramientas directas siguen funcionando igual.

---

## 14. Conexiones: calendarios y otras apps

| Conexión | Qué hace | Prioridad |
|---|---|---|
| **Feed ICS de suscripción** | La app publica un enlace `.ics` que se agrega en Google, Apple u Outlook: vencimientos y bloques aparecen allá | Hackatón |
| **Google Calendar en dos vías** | Leer tus eventos (Hoy sabe cuándo estás libre) y escribir los bloques de la app | Hackatón |
| **Importar ICS** | Traer un calendario existente | Hackatón si alcanza |
| **Outlook / CalDAV / iCloud** | Igual que Google | Roadmap |
| **Telegram** | Avisos, captura y aprobaciones | Hackatón (aprobaciones) |
| **ntfy** | Push con botones | Hackatón (aprobaciones) |
| **GitHub, Linear, Jira, Trello, Notion, Todoist** | Importar y sincronizar | Roadmap |
| **Gmail, Slack, WhatsApp** | Crear ítems desde mensajes | Roadmap |
| **Spotify** | Widget de música | Roadmap |
| **Home Assistant / domótica, Stream Deck** | Widgets y acciones | Roadmap |
| **TRM (datos.gov.co)** | Costos y precios en dólares para industrial, alimentos, electrónica, economía | Roadmap (fácil) |
| **IPC, UVT, tasas vigentes** | Indexaciones, calculadoras de derecho y contaduría (dato con fuente y fecha) | Roadmap |
| **Portal de la Rama Judicial** | Leer estados automáticamente (sin API oficial; frágil) | Roadmap, solo si se verifica |

---

## 15. Workflows

- **Disparadores:** hora, evento de la app, regla de perfil, webhook, comando de voz, correo, fin de un run.
- **Acciones:** crear, mover o actualizar ítems; notificar; agendar bloque; llamar una API; avisar por Telegram o ntfy.
- **Tres formas de crearlos:** editor visual (para quien no programa), YAML (para desarrolladores) y lenguaje natural.
- **Workflows aprendidos:** la app detecta repeticiones y propone guardarlas.
- **Plantillas por perfil:** "Nuevo proceso", "Nueva entrega", "Nuevo cliente", "Nuevo sprint".

```yaml
nombre: Nuevo proceso
cuando: proyecto.creado
si: { perfil: abogado }
hacer:
  - crear_items: [Revisar demanda, Poder, Radicar]
  - agendar_bloque: { duracion: 1h, antes_de: "+3d" }
```

---

## 16. Widgets, mods y PhoneBox

- **Widgets** en el dashboard: próximo evento, vencimientos de la semana, progreso de un proyecto, estado de agentes, Spotify, clima, hábitos, domótica.
- **SDK de mods:** manifiesto (`nombre, version, permisos, puntos_de_extension`) para widgets, vistas, pre-acciones, pasos de workflow, perfiles e integraciones.
- **Sandbox WebAssembly** (`wasmtime`) en el núcleo Rust para mods de terceros.
- **Marketplace** de mods, perfiles, plantillas y **paquetes de oficio** (catálogos, fórmulas y formatos de cada carrera), que pueden publicar gremios, docentes o la comunidad.
- **PhoneBox** ([repo](https://github.com/ersinkoc/phonebox)): convierte un Android viejo en panel de escritorio. Integración por su webhook de valores y notificaciones (próximo vencimiento, tareas de hoy, aprobación pendiente) o con un widget propio en JS. Antes de comprometerlo, revisar `docs/DEVELOPMENT.md` del repo: la página principal no documenta el formato del push.

---

## 17. Plataformas

| Plataforma | Rol | Cuándo |
|---|---|---|
| **Escritorio — Tauri 2** | La app principal: ventana nativa, bandeja, atajo global, notificaciones nativas, núcleo corriendo en segundo plano | Hackatón |
| **Celular vía Telegram / ntfy** | Aprobaciones y avisos | Hackatón |
| **CLI (Rust)** | `orbit add`, `orbit hoy`, `orbit mover` para scripts y agentes | Hackatón si alcanza |
| **Móvil — Expo / React Native** | Hoy, captura por voz, aprobaciones, widgets de pantalla de inicio, compartir desde otra app a la bandeja de entrada. Expo Go para prototipar; development build cuando haga falta algo nativo; núcleo Rust embebido con UniFFI para modo offline | Roadmap |
| **Web** | Acceso remoto con sync | Roadmap |
| **PhoneBox** | Panel físico | Roadmap |
| **Extensión de navegador** | Convertir una página o un correo en ítem | Roadmap |

---

## 18. Sync y colaboración (roadmap)

- Local-first con CRDT (Automerge, escrito en Rust); servidor de sync opcional o autoalojado.
- Equipos: espacios compartidos (por ejemplo un despacho de abogados), roles, asignación a personas y agentes, comentarios.

---

## 19. Seguridad y privacidad

- Datos locales; la nube solo si la persona la activa.
- Tokens y claves de API del modelo en el llavero del sistema operativo; nunca en texto plano, en la base de datos ni en los logs; la clave del modelo solo viaja al proveedor elegido.
- API y MCP solo en `127.0.0.1`, validando `Host` / `Origin`, con token local.
- Toda entrada externa (eventos de agentes, webhooks, archivos del puente) se valida.
- Ningún comando que venga de un agente o de un dato se ejecuta sin aprobación.
- Aprobaciones y respuestas remotas con token firmado de un solo uso.
- Scripts de Code Mode en sandbox sin red, disco ni procesos, con límites de tiempo, memoria y operaciones, con los permisos de quien ejecuta, en modo ensayo por defecto y registrados en el historial.
- El puente escribe solo en el archivo de respuestas configurado; nunca ejecuta lo que llega en una pregunta.
- La voz no lee datos sensibles en voz alta salvo que la persona lo active.
- **Privacidad de datos sensibles** (por ejemplo, datos de clientes de un abogado): si el asistente usa un LLM en la nube, la app lo dice y ofrece modelo local.
- Bitácora de auditoría.

---

## 20. Insights (roadmap)

En qué se fue el tiempo, vencimientos cumplidos frente a los que se pasaron, avance de proyectos, trabajo humano frente a trabajo de agentes, patrones ("rindes más en las mañanas").

---

## 21. Arquitectura técnica

```
┌───────────────────────── App de escritorio (Tauri 2) ─────────────────────────┐
│ Interfaz (React + TypeScript): Hoy · Kanban · Lista · Calendario · Proyectos   │
│ · Agentes · Onboarding · Asistente (voz/texto) · Pre-acciones · Ctrl+K         │
│ Integraciones en TS: LLM del asistente · Google Calendar (OAuth) · Whisper     │
│                 ▲ comandos y eventos de Tauri (tipos generados desde Rust)     │
│ ┌───────────────┴──────────────── Núcleo Rust ──────────────────────────────┐ │
│ │ store      → SQLite (sqlx) + log de eventos                                │ │
│ │ events     → bus de eventos con actor                                      │ │
│ │ rules      → motor de vencimientos + paquetes de reglas por perfil (tests) │ │
│ │ api        → HTTP local (axum) + webhook + feed ICS                        │ │
│ │ mcp        → servidor MCP (rmcp)                                           │ │
│ │ bridge     → puente de archivos (vigila .team/ y similares)                │ │
│ │ notify     → avisos proactivos, aprobaciones y preguntas (ntfy / Telegram)  │ │
│ │ voice      → síntesis de voz del sistema operativo (respuesta hablada)     │ │
│ │ sandbox    → Code Mode: QuickJS embebido, API `orbit` tipada, modo ensayo  │ │
│ └────────────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────────┘
      ▲ MCP / API / archivos                       │ ICS / Google / ntfy / Telegram
 herdrapp · Claude Code · Hermes · OpenClaw     Calendarios · celular
```

**Reparto de lenguajes:**
- **Rust** donde rinde: datos, eventos, motor de vencimientos (determinista, con `cargo test`), API, MCP, puente de archivos (lectura y archivo de respuestas), notificaciones, programador de avisos proactivos y síntesis de voz.
- **TypeScript** donde es más rápido: interfaz, asistente con LLM, OAuth de Google.
- **Tipos en un solo origen:** se escriben en Rust y se generan a TypeScript (`ts-rs` o `specta`).

**Roadmap de arquitectura:** monitor de procesos de agentes, CRDT, núcleo embebido en móvil (UniFFI), host WASM para mods, whisper local, servidor de sync.

---

## 22. Stack y estructura del repositorio

| Capa | Tecnología |
|---|---|
| Escritorio | Tauri 2 |
| Núcleo | Rust: tokio, axum, sqlx + SQLite, rmcp, notify (archivos), chrono, serde, rquickjs (Code Mode) |
| Interfaz | React + TypeScript + Tailwind, dnd-kit, FullCalendar, zustand, zod |
| Asistente | API de LLM (o Ollama), Whisper |
| Conexiones | Google Calendar API, ICS, ntfy, Telegram |
| Monorepo | pnpm workspaces + Cargo workspace |

```
/apps/desktop          → Tauri + React
/crates
  /core                → tipos del dominio (origen de los tipos TS)
  /store /events /rules /api /mcp /bridge /notify /voice /sandbox /cli
/packages/shared       → tipos generados, cliente, i18n, paquetes de perfil (vistas, vocabulario)
/rules                 → tablas de festivos, vacancia y reglas por perfil (datos)
/docs                  → IDEA.md, AGENTES.md, ARQUITECTURA.md, DEMO-GUION.md, adr/
/.team                 → plan, decisiones, handoffs y bitácora del equipo de agentes
```

---

## 23. Modelo de negocio

| Plan | Incluye |
|---|---|
| **Gratis** | Todo local, **2 perfiles** (lo más común: trabajo + personal, o dos oficios), todas las vistas, motores y reglas básicas, voz del sistema, resumen diario, feed ICS, apartado de agentes. **Asistente con IA solo si conectas tu propio modelo** (clave de API o modelo local, §11.2) |
| **Pro** | Perfiles ilimitados, **asistente con el modelo de Orbit incluido** (sin configurar nada) y voz natural, Google y Outlook en dos vías, sync entre dispositivos, avisos proactivos avanzados, insights, **paquetes profesionales verificados y actualizados cada año** (festivos, vacancia, calendario DIAN…) |
| **Equipos** | Espacios compartidos (despachos, oficinas contables, equipos dev), roles, auditoría |
| **Marketplace** | Perfiles profesionales, mods y plantillas de pago |

**Por qué el gratis trae tu propio modelo:** el LLM es el único costo que crece con cada usuario. Si el gratis lo pone la persona, servir ese plan cuesta casi cero y Orbit no subsidia uso; a cambio, el modelo incluido y sin configuración se vuelve una razón clara para pasar a Pro.

**Por qué 2 perfiles gratis:** el cambio de perfil es el corazón del producto; con uno solo, el plan gratis esconde lo que hace distinto a Orbit. Como todo es local, un perfil más no cuesta nada servirlo. Por eso **lo que se cobra no son los perfiles**, sino lo que sí tiene costo: el LLM en la nube, la sincronización y, sobre todo, mantener y validar cada año las reglas de cada oficio.

Los perfiles con reglas son el producto que se vende: el mismo motor de vencimientos aplicado a abogados (términos), contadores (DIAN), salud (autorizaciones EPS) o licitaciones (SECOP).

---

## 24. Roadmap por fases

1. **Hackatón:** ver §26.
2. **Después de la hackatón:** tapar los huecos de severidad alta (`.team/HUECOS.md`), más reglas validadas para abogado, perfil contador completo, Outlook/CalDAV.
3. **Workflows** (visual, YAML, lenguaje natural) y aprendidos.
4. **Widgets y SDK de mods**; Spotify, PhoneBox, domótica; luego sandbox WASM y marketplace.
5. **Móvil con Expo** y sync CRDT.
6. **Equipos y colaboración.**
7. **Insights.**

---

# Parte B — Hackatón

## 25. Reglas y rúbrica

**Rúbrica (100 puntos):**

| Criterio | Puntos | Qué implica para Orbit |
|---|---|---|
| Funciona | 30 | Lo que sale en el video es real y el repo lo respalda. Nada simulado en el video. Motor de vencimientos con pruebas |
| Uso de agentes | 25 | Por tres lados: el asistente dentro del producto, el apartado de agentes y el equipo de agentes que construyó la app (dogfooding) |
| Utilidad | 20 | Problemas concretos de profesiones concretas: el término que se le pasa al abogado |
| Originalidad | 15 | Perfiles con reglas + asistente que arma la app + cualquier orquestador reporta aquí. No abrir con "kanban de agentes" |
| Presentación | 10 | Video y README que se entienden solos |

**Reglas del evento:**
- El jurado (Pasho y otra persona) revisa video y repositorio de todos los equipos el **sábado 12 de diciembre, de 12:00 a 1:45 p.m.** Nadie presenta en vivo. Si hay unos 20 equipos, son unos 5 minutos por entrega.
- Ganadores: sábado 12 a las 2:00 p.m., en el stream.
- Usar Deska no da puntos extra. Los puntos del leaderboard no cuentan para ganar.

**Consecuencias:**
- Video de **2 minutos como máximo**; los primeros 15 segundos deciden.
- Lo más probable es que hojeen el repo, no que lo clonen: README claro arriba, señales de que es real (commits, `.team/`, pruebas, `docs/AGENTES.md`).

**Preguntas pendientes para la organización:**
- ¿Se permite que agentes escriban la mayor parte del código?
- ¿Se puede llegar con trabajo previo (tablas de festivos, casos de prueba, prueba de concepto del MCP)?

## 26. Alcance de la hackatón

**Imprescindible (sale en el video):**
1. App de escritorio Tauri con núcleo Rust funcionando.
2. **Onboarding conversacional** que arma el perfil (abogado y un segundo perfil).
3. **Hoy** con calendario real + vencimientos + bloques sugeridos.
4. Kanban, lista y calendario sobre el mismo modelo; registro de proyectos con avance.
5. **Asistente de voz y texto** que crea ítems y aplica reglas.
6. **Motor de vencimientos** con el paquete de abogado, cálculo explicado y pruebas (casos validados por un abogado).
7. **Google Calendar en dos vías** + **feed ICS**.
8. **Apartado de agentes** con el **puente de archivos** leyendo la `.team/` del propio equipo y, si da, el MCP.
9. **Aprobación desde el celular** por ntfy o Telegram, con token.
10. **Aviso proactivo**: el resumen del día o la alerta de vencimiento llega al celular o al escritorio y se responde desde ahí.
11. **Pregunta de un agente respondida desde Orbit**: por el puente de archivos (archivo de respuestas) y, si alcanza, por MCP.

**Segundo perfil:** estudiante (recomendado, sin riesgo regulatorio) o contador.

**Si alcanza:** Code Mode (sandbox local con `ejecutar` en modo ensayo; primero para el asistente, luego por MCP), respuesta hablada del asistente (síntesis de voz del sistema), MCP completo con un orquestador real (herdrapp, Claude Code o Hermes), pre-acciones con cuadro de texto, paleta Ctrl+K, CLI, timeline.

**Solo en el video como roadmap:** perfiles adicionales, workflows, widgets y mods, Spotify, PhoneBox, móvil con Expo, sync y equipos, insights.

**Regla:** nada simulado sale en el video. Lo simulado solo se usa para desarrollar y pruebas, y se etiqueta.

## 27. Guion del video (≤ 2 min)

| # | Tiempo | Pantalla | Narración / subtítulo |
|---|---|---|---|
| 1 | 0:00–0:12 | Agenda caótica: Excel, calendario, notas | "Cada profesión se organiza distinto. Un abogado cuenta plazos a mano; si se le pasa uno, pierde el caso. Las apps de productividad le dan una hoja en blanco." |
| 2 | 0:12–0:35 | Onboarding: le habla al asistente y la app se arma sola | "Orbit se arma según tu oficio. Le cuentas qué haces…" |
| 3 | 0:35–1:00 | Por voz: "me notificaron un auto, tengo tres días" → vencimiento con norma, festivos y cálculo visible | "…y aplica las reglas de tu profesión. Te muestra cómo lo calculó." |
| 4 | 1:00–1:15 | Llega el resumen del día al celular: "mañana vence el término; ¿te reservo una hora?". Responde "sí" y el bloque aparece en Hoy y en Google Calendar | "Orbit te habla primero: junta tu calendario y lo que vence, y te propone cuándo trabajarlo." |
| 5 | 1:15–1:30 | Cambio a perfil estudiante: la misma app, otra forma | "Otro oficio, otra app." |
| 6 | 1:30–1:50 | Apartado de agentes: el tablero de Orbit con el avance del equipo que lo construyó; un agente pregunta algo, la pregunta llega al celular y se responde ahí | "¿Trabajas con agentes? Cualquier orquestador reporta aquí, y cuando duda, te pregunta. Así construimos Orbit." |
| 7 | 1:50–2:00 | Logo, frase, enlace al repo, roadmap | "Orbit. Tu trabajo, organizado como lo organiza tu oficio." |

El guion operativo, con lo que verifica QA en cada paso, vive en `.team/DEMO.md`.

## 28. README y evidencia en el repositorio

**README (arriba de todo):** una frase, GIF, enlace al video, un solo comando para arrancar con datos de ejemplo, "qué es real y qué no", "Cómo lo construimos con agentes" con enlace a `docs/AGENTES.md`.

**Evidencia:**
- `.team/` completo en el repo (menos `backups/`): plan, decisiones, handoffs, bitácora, huecos.
- `docs/AGENTES.md`: cuántas tareas hizo cada agente, decisiones, recortes, con enlaces a la bitácora.
- Pruebas del motor de vencimientos con los casos validados.
- Tag `demo-ok-video`: el commit exacto con el que se grabó.
- Historial de commits real.

## 29. Tareas antes de la hackatón

1. Preguntar a la organización lo de §25 (agentes y trabajo previo).
2. **Prueba de concepto del puente o del MCP:** un orquestador real (herdrapp o Claude Code) actualizando un tablero mínimo. Si falla, el apartado de agentes se apoya solo en el puente de archivos.
3. Verificar la competencia local de vigilancia judicial.
4. Preparar (si está permitido) tablas de festivos y vacancia, y **5 casos de términos validados por un abogado** como pruebas.
5. Revisar qué construye o publica Pasho (perfil técnico o de producto).
6. Configurar ntfy o el bot de Telegram para aprobaciones.
7. Credenciales de Google Calendar (pantalla de consentimiento en modo prueba).
8. Elegir el segundo perfil (estudiante o contador; ver `docs/PERFILES.md` §4) y, si es contador, cargar y validar la tabla 2026 de la DIAN. Si es estudiante de una ingeniería, decidir si se muestra el motor de calculadoras con 2 o 3 fórmulas de su carrera (`docs/PERFILES.md` §10).

## 30. Puntos de control

| Momento | Qué debe funcionar | Si no |
|---|---|---|
| Hora 0–1 | Esqueleto Tauri + Rust compilando, contratos escritos | Todo el equipo ayuda al integrador |
| Hora 6 | Núcleo Rust sirviendo ítems a la interfaz | Plan B: API en TypeScript dentro de Tauri; Rust se queda solo con el motor de vencimientos y el puente |
| Hora 12 | Paso 3 del guion de punta a punta: voz → vencimiento calculado → Hoy | Se congela todo lo demás hasta que funcione |
| Congelamiento | Ruta del video en verde | Solo arreglos de la ruta |
| Cierre | Video grabado sobre `demo-ok-video`, README verificado | — |

## 31. Riesgos

| Riesgo | Mitigación |
|---|---|
| Alcance grande | Guion primero; solo se construye lo que sale en él |
| Compilación de Rust/Tauri | Compilar en la hora 0, caché de Cargo, iterar la interfaz en el navegador |
| Tipos duplicados Rust/TS | Generarlos desde Rust |
| Voz dentro de Tauri | Whisper en lugar de Web Speech API |
| OAuth de Google | Configurarlo antes; ICS como respaldo |
| Push en iOS | ntfy o Telegram; grabar en Android si hace falta |
| Reglas jurídicas incorrectas | Casos validados por un abogado como pruebas; mostrar siempre el cálculo |
| Integrador como cuello de botella | Merge automático si QA aprobó y el check pasa (ver kit) |
| Cuota de los agentes | Relevos definidos; recorte del líder |
| Dogfooding circular (la app no funciona temprano) | El puente lee archivos: aunque la app vaya tarde, la `.team/` ya tiene todo y se refleja cuando la app arranca |
| Aprobaciones inseguras | Token firmado de un solo uso; API solo en localhost |
| LLM en la nube vs. local-first | Decirlo en la app y en el README; ofrecer modelo local |
| Seguridad del sandbox de Code Mode | Sin red, disco ni procesos; límites; permisos del actor; modo ensayo; si se complica, quedan las herramientas directas |
| Competencia local en términos | Verificar antes; apoyarse en la integración con el día completo |

## 32. Decisiones tomadas y abiertas

**Tomadas en el chat:**
- Producto para cualquier profesión; agentes como apartado, no como centro.
- Escritorio con Tauri; Rust en el núcleo; TypeScript en la interfaz.
- Aprobaciones móviles por ntfy o Telegram; sin app móvil propia en la hackatón.
- El abogado no usa un agente propio: su IA es el asistente de voz y texto. Por eso queda fuera la idea del consejo de que un agente redacte escritos solo.
- Equipo de 7 agentes (ver `.team/` y `agentes/`).
- El asistente también te habla: responde con voz, avisa por iniciativa propia y pregunta lo que falta.
- Los agentes del apartado te pueden preguntar y tú respondes desde la app o el celular.
- En el plan gratis, el asistente con IA solo se activa conectando un modelo propio (clave de API o local); sin modelo, lo esencial funciona igual.
- Plan gratis con 2 perfiles; lo que se cobra son el LLM en la nube, la sincronización y los paquetes de reglas verificados.
- Perfiles armados con módulos compartidos (`docs/PERFILES.md`).
- Code Mode local (sandbox QuickJS en Rust, modo ensayo) para el asistente y el MCP; la llamada programática de Anthropic como opción.
- Herramientas de oficio por carrera con ocho motores genéricos + paquetes de datos como mods (`docs/PERFILES.md` Parte 2).
- Nada simulado en el video.

**Recomendadas por el consejo, sin objeción tuya (reversibles):**
- Expo, widgets, Spotify, PhoneBox, workflows y timeline fuera de la hackatón; siguen en el producto.

**Abiertas:**
- Nombre definitivo.
- Segundo perfil: estudiante o contador.
- Proveedor de LLM y de transcripción; modelo local sí o no en la demo.
- Orquestador para la prueba del MCP: herdrapp, Claude Code o Hermes.
- Idioma del código (recomendado inglés) y de la interfaz (español).

---

## Anexo — Trazabilidad: de dónde sale cada requisito

| Pedido en el chat | Dónde quedó |
|---|---|
| Calendario, to-do, kanban, gestor de tareas | §8, §9, §10 |
| Tiempo y horario | §8, §8.1 |
| Más de una vista, no solo kanban | §10 |
| Widgets y mods para Spotify u otras apps | §16, §14 (roadmap) |
| Kanban que un agente actualiza mientras desarrolla un proyecto | §13 |
| Ver tareas de bots en segundo plano (Hermes, OpenClaw y otros) | §13.1 |
| Cualquier orquestador, por ejemplo herdrapp con 5 agentes | §13.1, §13.2 |
| Widget para PhoneBox | §16 (roadmap) |
| Kanban no limitado a agentes; dividir por categorías o nichos | §6 (Espacio), §9 |
| Sincronización con calendarios y otras apps | §14 |
| Agente de voz para trazar fechas o hacer cualquier cosa en la app | §11 |
| Pre-acciones con cuadro de texto | §12 |
| Workflows aprendidos o escritos por la persona | §15 |
| Proponer qué hacer hoy según el calendario | §8 |
| Proyectos registrados con su avance, no solo de desarrollo | §9 |
| Usable sin conocimientos técnicos | §1, §5 |
| Onboarding por profesión que cambia prioridades; perfiles | §7 |
| Rust por rendimiento | §21, §22 |
| De escritorio | §17 |
| Móvil con Expo | §17 (roadmap) |
| Visión escalada: sync, seguridad, insights, negocio, mods | §18–§24 |
| Diferencial frente a Notion | §4 |
| Rúbrica y reglas del jurado | §25 |
| Que el agente también te hable | §11.1, §13.3 |
| Plan gratis con 2 perfiles | §23 |
| En gratis, el LLM solo con un modelo propio conectado | §11.2, §23 |
| Qué módulos y widgets tiene cada profesión | §7.2 y `docs/PERFILES.md` Parte 1 |
| Herramientas específicas de cada carrera (precios, reactivos, mediciones…) | §7.2 y `docs/PERFILES.md` Parte 2 |
| MCP en Code Mode / llamada programática de herramientas | §13.5 |
| Veredictos del consejo (Hoy imprescindible, guion primero, nada simulado, dogfooding, pruebas del motor) | §26–§31 |
