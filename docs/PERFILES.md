# Catálogo de perfiles por profesión

> **Parte 1** (secciones 1–5): perfiles por forma de trabajar — qué organiza cada profesión.
> **Parte 2** (secciones 6–10): herramientas del oficio por carrera — inventarios, mediciones, calculadoras, precios y documentos propios de cada disciplina.

> Contenido para alimentar los perfiles de Orbit: qué módulos, widgets, reglas, pre-acciones y conexiones necesita cada carrera o profesión. Complementa `docs/IDEA.md` §7.
>
> Foco en Colombia, con reglas pensadas como datos configurables para poder adaptarlas a otros países.
> Las normas citadas son referencias para el diseño. **Toda regla debe validarla alguien del oficio antes de publicarse** y se actualiza cada año.

---

## 1. La idea: perfiles armados con módulos compartidos

Construir 12 perfiles a mano no escala. La investigación muestra que casi todas las profesiones repiten los mismos **dolores de fondo**:
- se les pasan **fechas límite** (términos, impuestos, entregas, licencias, licitaciones);
- llevan **clientes, pacientes o casos** con su historial;
- registran **tiempo** y luego tienen que **cobrarlo**;
- hacen **seguimiento** a personas que no responden;
- repiten **listas de pasos** (checklists) en cada caso.

Lo que cambia entre profesiones es el vocabulario, las reglas y qué módulos van al frente. Por eso **un perfil es una combinación de módulos compartidos + un paquete de reglas + vocabulario + widgets**. Diez módulos bien hechos alcanzan para docenas de perfiles, y la persona puede armar el suyo.

### 1.1 Biblioteca de módulos compartidos

| Módulo | Qué hace | Lo usan |
|---|---|---|
| **Vencimientos** | Motor de fechas límite con reglas (días hábiles, festivos, cierres) y cálculo explicado | Abogado, contador, contratación pública, constructor, estudiante, docente |
| **Expedientes / casos** | Un proyecto con partes, historial, documentos, actuaciones y estado | Abogado, salud, psicólogo, inmobiliario, contador |
| **Clientes (mini-CRM)** | Contactos, datos clave, última interacción, próximo seguimiento | Freelancer, contador, abogado, inmobiliario, ventas |
| **Seguimientos** | "Volver a contactar en X días" con recordatorio y estado | Ventas, inmobiliario, freelancer, abogado |
| **Citas y sesiones** | Agenda de citas recurrentes, confirmación, inasistencias | Salud, psicólogo, docente particular, coach |
| **Tiempo y cobro** | Cronómetro por cliente o proyecto, tarifa, horas facturables, cuentas por cobrar | Freelancer, abogado, contador, consultor |
| **Checklists** | Plantillas de pasos que se repiten por caso | Todas |
| **Bitácora** | Registro diario con fecha, fotos y observaciones | Constructor, interventor, investigador, docente |
| **Cronograma con hitos** | Línea de tiempo con programado vs. ejecutado | Constructor, contratación pública, investigador, tesis |
| **Horario académico** | Clases, materias, créditos, entregas y parciales | Estudiante, docente |
| **Notas y promedios** | Calificaciones, porcentajes, cuánto necesito para pasar | Estudiante, docente |
| **Hábitos** | Rutinas con racha y recordatorio | Personal, estudiante |
| **Finanzas ligeras** | Ingresos, gastos, pagos recurrentes, metas | Personal, freelancer |

---

## 2. Perfiles

Cada ficha trae: el dolor principal, módulos, widgets, reglas, pre-acciones, conexiones, qué le dirías al asistente y prioridad.

### 2.1 Abogado litigante

- **Dolor principal:** contar términos procesales a mano en días hábiles, descontando festivos y vacancia judicial. Si se pasa uno, se pierde el recurso y puede haber una queja disciplinaria.
- **Vocabulario:** proyecto → *proceso*; ítem → *actuación*; cliente → *poderdante*.
- **Módulos:** Vencimientos, Expedientes, Clientes, Tiempo y cobro, Checklists.
- **Reglas:** términos en días hábiles por tipo de providencia y recurso (CGP, CPACA, CPT y SS); efecto de la notificación por estado y por mensaje de datos (Ley 2213 de 2022); festivos; vacancia judicial; suspensiones de términos. Cada vencimiento muestra la norma y el cálculo.
- **Widgets:** "Vence esta semana", audiencias de hoy, procesos sin movimiento en X días, honorarios por cobrar.
- **Pre-acciones:** Registrar auto, Marcar audiencia, Vence término, Radicar memorial.
- **Conexiones:** Google/Outlook; roadmap: lectura de estados de la Rama Judicial (sin API oficial: frágil), plantillas de memoriales.
- **Al asistente:** *"Me notificaron por estado ayer un auto que niega pruebas en el proceso Pérez."*
- **Prioridad:** **hackatón** (perfil principal del video).

### 2.2 Contador público / asesor tributario

- **Dolor principal:** el calendario tributario de la DIAN, que cambia cada año y asigna fechas distintas a cada cliente según el último dígito de su NIT. Un contador con 30 clientes tiene 30 calendarios distintos.
- **Datos de referencia (2026):** el calendario tributario se apoya en el Decreto 2229 de 2023, que fijó los vencimientos exclusivamente en días hábiles; los plazos se fijan cada año en el Decreto 1625 de 2016 y, con algunas excepciones, dependen del último dígito del NIT. Por ejemplo, los responsables de IVA declaran y pagan cada bimestre según ese dígito, y la retención en la fuente vence cada mes en una fecha que también cambia con el último dígito del NIT.
- **Vocabulario:** proyecto → *cliente*; ítem → *obligación*.
- **Módulos:** Vencimientos, Clientes, Checklists (cierre mensual), Tiempo y cobro.
- **Reglas:** tabla anual de la DIAN por tipo de contribuyente (grandes contribuyentes, personas jurídicas, naturales), impuesto, periodo y dígito del NIT. Al crear un cliente con su NIT, la app genera todas sus obligaciones del año.
- **Widgets:** obligaciones de la semana por cliente, clientes con documentos pendientes, semáforo de cierre mensual.
- **Pre-acciones:** Nuevo cliente (pide NIT y tipo), Pedir documentos, Marcar presentada.
- **Conexiones:** Google/Outlook; roadmap: importar el calendario oficial de la DIAN cada año.
- **Al asistente:** *"Agrega a Ferretería El Tornillo, persona jurídica, NIT terminado en 7, responsable de IVA bimestral."*
- **Prioridad:** **segundo perfil candidato** (fuerte para mostrar reglas distintas del abogado); su tabla anual exige mantenimiento → buen candidato a "paquete verificado" del plan Pro.

### 2.3 Estudiante universitario

- **Dolor principal:** organizar el tiempo entre clases, entregas, parciales y, muchas veces, trabajo. Un estudio con 494 estudiantes colombianos de primer año encontró que la gestión del tiempo predice el nivel de procrastinación, y que estudiar y trabajar a la vez pesa en ese resultado.
- **Vocabulario:** proyecto → *materia*; ítem → *entrega* / *parcial*.
- **Módulos:** Horario académico, Notas y promedios, Vencimientos (recordatorios antes de entregas), Hábitos, Checklists (trabajos en grupo).
- **Reglas:** recordatorios escalonados (7, 3 y 1 día antes); bloques de estudio sugeridos antes de cada parcial según su peso en la nota; "cuánto necesito sacar para pasar".
- **Widgets:** próxima entrega, nota necesaria por materia, racha de estudio, horario de hoy.
- **Pre-acciones:** Nueva entrega, Marcar parcial, Registrar nota, Sesión de estudio 25 min.
- **Conexiones:** Google Calendar; roadmap: importar del aula virtual (Moodle, Canvas, Teams) y del calendario académico de la universidad.
- **Al asistente:** *"El parcial de cálculo es el 15 y vale 30 %; llevo 3,2 de 5."*
- **Prioridad:** **segundo perfil candidato** (sin riesgo regulatorio; fácil de entender para cualquier jurado).

### 2.4 Docente (colegio o universidad)

- **Dolor principal:** planeación de clases, calificaciones, asistencia y reuniones con acudientes repartidas en papel, Excel y plataformas. Un proyecto de app para docentes recogió que ellos mismos pedían lista de asistencia, registro de calificaciones y almacenamiento de archivos.
- **Vocabulario:** proyecto → *curso*; ítem → *clase* / *actividad*.
- **Módulos:** Horario académico, Notas y promedios (por curso), Checklists (planeación), Bitácora (diario de clase), Citas (acudientes).
- **Reglas:** cierre de periodos y fechas de entrega de notas; recordatorio de calificar antes del cierre.
- **Widgets:** clases de hoy, actividades por calificar, cierre de periodo.
- **Pre-acciones:** Planear clase, Registrar asistencia, Nueva actividad, Citar acudiente.
- **Conexiones:** Google Classroom (roadmap).
- **Al asistente:** *"Mañana con 10-B veo fracciones; deja la evaluación para el viernes."*
- **Prioridad:** roadmap.

### 2.5 Profesional de la salud independiente (médico, odontólogo, fisioterapeuta)

- **Dolor principal:** agenda de citas, recordatorios a pacientes y la carga administrativa de facturación. En Colombia el RIPS es soporte de la factura electrónica en salud; la Resolución 2275 de 2023, que lo reglamentaba, fue derogada por la Resolución 948 de 2026, así que el marco cambia y hay que verificarlo antes de construir algo sobre él.
- **Vocabulario:** proyecto → *paciente*; ítem → *cita* / *control*.
- **Módulos:** Citas y sesiones, Seguimientos (controles), Checklists, Tiempo y cobro.
- **Reglas:** controles periódicos (por ejemplo, "control en 30 días"); recordatorios a la persona; vencimiento de autorizaciones de la EPS.
- **Widgets:** citas de hoy, controles pendientes, autorizaciones por vencer, facturas por radicar.
- **Pre-acciones:** Nueva cita, Programar control, Autorización EPS.
- **Límite importante:** Orbit **no es una historia clínica**. Solo guarda lo administrativo (citas, recordatorios, pendientes); nunca diagnósticos ni datos clínicos, que tienen su propia regulación.
- **Prioridad:** roadmap.

### 2.6 Psicólogo / terapeuta

- **Dolor principal:** agendar sesiones recurrentes, recordar tareas entre sesiones y la documentación después de cada consulta. El software especializado para psicólogos se centra en notas de evolución, planes de tratamiento y agenda, para que la documentación no se coma las noches.
- **Vocabulario:** proyecto → *proceso terapéutico*; ítem → *sesión*.
- **Módulos:** Citas y sesiones (recurrentes), Seguimientos, Tiempo y cobro, Checklists.
- **Reglas:** sesiones recurrentes semanales o quincenales; aviso de inasistencias seguidas; paquetes de sesiones prepagadas.
- **Widgets:** sesiones de hoy, pagos pendientes, procesos sin sesión hace X semanas.
- **Límite importante:** igual que salud, sin contenido clínico. Las notas de sesión van en el software clínico del profesional.
- **Prioridad:** roadmap.

### 2.7 Ingeniero civil, arquitecto, constructor o interventor

- **Dolor principal:** cronograma de obra (programado vs. ejecutado), bitácora diaria, cortes de obra y vencimientos de licencias y pólizas. En trabajos de grado sobre supervisión de obra se repiten las mismas tareas: bitácoras semanales con registro fotográfico y verificar el avance frente al cronograma.
- **Datos de referencia:** las licencias urbanísticas tienen vigencia y prórroga; según un concepto de MinVivienda, la prórroga debe pedirse dentro de los 30 días calendario anteriores al vencimiento, certificando que la obra empezó. Una fecha así es justo lo que se pasa.
- **Vocabulario:** proyecto → *obra*; ítem → *actividad* / *corte*.
- **Módulos:** Cronograma con hitos, Bitácora, Vencimientos (licencias, pólizas, prórrogas), Checklists (comités, entregas), Clientes.
- **Reglas:** ventana para pedir prórroga de licencia; vencimiento de pólizas; cortes de obra periódicos.
- **Widgets:** avance programado vs. ejecutado, próxima entrega o corte, licencias y pólizas por vencer, clima del día (afecta la obra).
- **Pre-acciones:** Entrada de bitácora (con foto), Nuevo corte, Comité de obra.
- **Al asistente:** *"Hoy se fundió la placa del piso 3; llovió en la tarde y se paró dos horas."*
- **Prioridad:** roadmap (muy buen tercer perfil por lo visual).

### 2.8 Proponente en contratación pública (licitaciones)

- **Dolor principal:** cada proceso tiene su propio cronograma con fechas que no se pueden mover. Colombia Compra Eficiente advierte que nadie puede presentar ofertas después de la hora y la fecha señaladas, y cuando el cronómetro del SECOP II llega a cero ya no se pueden enviar observaciones.
- **Vocabulario:** proyecto → *proceso de contratación*; ítem → *hito*.
- **Módulos:** Cronograma con hitos, Vencimientos, Checklists (documentos habilitantes, garantías), Clientes (entidades).
- **Reglas:** hitos del pliego (observaciones, oferta, subsanación, adjudicación) con alertas con margen; vencimiento de documentos habilitantes (RUT, certificados, RUP).
- **Widgets:** procesos activos con cuenta regresiva, documentos por vencer.
- **Pre-acciones:** Nuevo proceso (pega el cronograma del pliego), Documento habilitante.
- **Al asistente:** *"Agrega el proceso LP-001 de la Alcaldía: observaciones hasta el 10, oferta el 20 a las 9 a. m."*
- **Prioridad:** roadmap (encaja con el perfil de abogado o de empresa).

### 2.9 Freelancer creativo (diseñador, fotógrafo, editor, redactor)

- **Dolor principal:** el trabajo administrativo y cobrar. Una encuesta de Smallpdf calcula que los freelancers todavía pierden 204 horas al año en tareas administrativas, y entre freelancers entrevistados la queja no era crear la factura, sino lograr que les pagaran.
- **Vocabulario:** proyecto → *encargo*; ítem → *entregable*.
- **Módulos:** Clientes, Tiempo y cobro, Seguimientos (cobros, aprobaciones), Checklists (brief → entrega), Finanzas ligeras.
- **Reglas:** recordatorio de cobro a los X días de enviada la cuenta; ronda de cambios incluidas; aviso de "aprobación pendiente del cliente".
- **Widgets:** por cobrar (y hace cuánto), horas de la semana por cliente, entregas próximas.
- **Pre-acciones:** Nuevo encargo, Iniciar cronómetro, Enviar cuenta de cobro, Recordar pago.
- **Conexiones:** roadmap: factura electrónica, Drive o Dropbox para entregables.
- **Prioridad:** roadmap (perfil muy común y fácil de entender).

### 2.10 Agente inmobiliario y ventas

- **Dolor principal:** el seguimiento a prospectos. En un foro de inversionistas inmobiliarios, un abogado resumió que los negocios no se pierden por falta de software sino porque las fechas de seguimiento viven en la cabeza del agente.
- **Vocabulario:** proyecto → *negocio*; ítem → *seguimiento* / *visita*.
- **Módulos:** Clientes, Seguimientos, Citas (visitas), Cronograma (etapas del negocio), Tiempo y cobro (comisiones).
- **Reglas:** "si no hay contacto en X días, avisar"; etapas del negocio (prospecto → visita → oferta → promesa → escritura).
- **Widgets:** a quién llamar hoy, prospectos que se están enfriando, comisiones por cobrar, visitas de hoy.
- **Pre-acciones:** Nuevo prospecto, Agendar visita, Registrar llamada.
- **Prioridad:** roadmap.

### 2.11 Desarrollador / quien trabaja con agentes

- **Dolor principal:** saber cómo avanza un proyecto que construyen agentes sin vivir en la terminal, y responderles cuando preguntan.
- **Módulos:** Apartado de agentes (MCP, API, puente de archivos), Cronograma, Checklists.
- **Widgets:** runs activos, preguntas de agentes sin responder, avance por proyecto, costo de agentes.
- **Pre-acciones:** Conectar orquestador, Responder pregunta, Nueva tarea.
- **Prioridad:** **hackatón** (apartado de agentes del video).

### 2.12 Emprendedor / pequeño negocio

- **Dolor principal:** mezcla de todo: impuestos, proveedores, clientes, inventario, redes sociales.
- **Módulos:** Vencimientos (perfil contador simplificado), Clientes, Finanzas ligeras, Checklists, Seguimientos (proveedores).
- **Widgets:** pagos de la semana, obligaciones tributarias propias, pendientes con proveedores.
- **Prioridad:** roadmap.

### 2.13 Personal

- **Dolor principal:** pendientes, citas y hábitos dispersos.
- **Módulos:** Hábitos, Finanzas ligeras (pagos recurrentes: arriendo, servicios), Checklists, Vencimientos (SOAT, tecnomecánica, pasaporte, renovaciones).
- **Widgets:** pagos próximos, racha de hábitos, cumpleaños, clima.
- **Prioridad:** hackatón como perfil base implícito (es el segundo perfil gratis más común: trabajo + personal).

### 2.14 Perfil propio

La persona combina módulos de la biblioteca, define su vocabulario y crea reglas simples ("cada 15 días", "X días hábiles antes de…"). El asistente puede armarlo conversando: *"Soy veterinario a domicilio, quiero llevar las vacunas de cada mascota."*

---

## 3. Widgets transversales (para cualquier perfil)

| Widget | Qué muestra |
|---|---|
| Próximo vencimiento | La fecha límite más cercana con cuenta regresiva |
| Hoy en una línea | Resumen del plan del día |
| Semáforo de la semana | Vencimientos verdes, amarillos y rojos |
| Preguntas pendientes | Preguntas del asistente o de agentes sin responder |
| Tiempo de la semana | Horas por proyecto o cliente |
| Por cobrar | Cuentas pendientes y hace cuánto |
| Clima | Útil para obra, visitas y desplazamientos |
| Música (Spotify) | Reproducción y controles (roadmap) |
| Domótica (Home Assistant) | Estado y acciones rápidas (roadmap) |
| PhoneBox | Los widgets anteriores en el panel físico (roadmap) |

---

## 4. Qué entra en la hackatón

- **Perfiles completos:** abogado (principal) + **estudiante o contador** (segundo).
- **Apartado de agentes:** perfil desarrollador.
- **Módulos que hay que construir para eso:** Vencimientos, Expedientes (simplificado), Checklists y, según el segundo perfil, Horario académico o Clientes.
- **El resto del catálogo** se muestra en el video como roadmap ("y el mismo motor sirve para contadores, constructores y licitaciones").

**Recomendación para el segundo perfil:**
- **Estudiante** si se quiere que el jurado entienda el cambio de perfil en dos segundos.
- **Contador** si se quiere demostrar que el motor de reglas es general (otra regla, otra fuente, mismo motor). Exige cargar la tabla de 2026 de la DIAN y validarla.

---

## 5. Advertencias

- **Normas que cambian:** el calendario de la DIAN es anual; la regulación de RIPS cambió en 2026; las licencias tienen parágrafos transitorios. Las reglas son datos con fecha de vigencia y fuente, y se revisan cada año.
- **Salud y psicología:** nada clínico en Orbit.
- **Validación:** cada paquete de reglas necesita casos de prueba revisados por alguien del oficio antes de publicarse.
- **No es asesoría:** la app ayuda a organizar fechas; la responsabilidad del cómputo sigue siendo del profesional. Se dice en la app.


---

# Parte 2 — Herramientas del oficio por carrera

La Parte 1 resuelve **cómo se organiza** cada profesión (fechas, casos, clientes, tiempo). Pero cada carrera también trabaja con **cosas propias**: un ingeniero industrial con precios y costos de la empresa, un ingeniero químico con reactivos y mediciones, un agrónomo con aplicaciones y periodos de carencia. Esta parte agrega esa especificidad.

## 6. Motores de oficio (la segunda capa de módulos)

Igual que en la Parte 1, no se construye una herramienta por carrera. Se construyen **ocho motores genéricos**, y cada carrera los usa con su **paquete de datos** (catálogos, unidades, fórmulas, plantillas). Un motor sirve a muchas carreras:

| Motor | Qué hace | Ejemplos de uso |
|---|---|---|
| **M1. Inventario con lotes, unidades y vencimientos** | Existencias por lote, ubicación, unidad de medida, fecha de vencimiento, consumo y punto de reorden | Reactivos (química), materias primas (alimentos, industrial), medicamentos (farmacia), insumos agrícolas, repuestos (mecánica) |
| **M2. Registro de mediciones** | Variables con unidad, límites (mín./máx./especificación), gráfico en el tiempo, carta de control y alerta cuando algo se sale | pH y concentraciones (química), temperaturas de cadena de frío (alimentos, farmacia), calidad de agua y aire (ambiental), dimensiones de piezas (industrial), suelos (agronomía) |
| **M3. Calculadoras del oficio** | Fórmulas con unidades y trazabilidad: guardan entradas, resultado y fórmula usada, y se adjuntan al ítem | Diluciones y estequiometría (química), OEE y punto de equilibrio (industrial), caída de tensión (eléctrica), intereses y liquidaciones (derecho), dosis por área (agronomía) |
| **M4. Precios, costos y recetas** | Lista de precios con fecha y moneda, lista de materiales o receta (BOM), costo unitario, margen, variación de precios y conversión con la TRM | Costeo de productos (industrial, alimentos), presupuestos y APU (civil, arquitectura), cotizaciones (freelancer, emprendedor) |
| **M5. Mantenimiento por calendario o por uso** | Planes por fecha o por contador (horas de uso, kilómetros, ciclos, lotes producidos), con historial de intervenciones | Equipos y maquinaria (mecánica, industrial), equipos de laboratorio, vehículos, infraestructura eléctrica |
| **M6. Documentos con vigencia** | Fichas, certificados, licencias, calibraciones y pólizas con fecha de vencimiento y aviso con margen | Fichas de datos de seguridad (química), certificados de calibración (laboratorio), certificaciones de producto (eléctrica), registros sanitarios (alimentos), licencias y pólizas (civil) |
| **M7. Registros con plantilla** | Formularios del oficio que se llenan con fecha, responsable, fotos y firma, y generan pendientes si algo no cumple | Inspecciones BPM, listas de chequeo de obra, permisos de trabajo, registros de aplicación en campo, rondas de mantenimiento |
| **M8. Indicadores** | KPI con fórmula, fuente (mediciones, inventario, costos), meta y semáforo | OEE, desperdicio, costo por unidad, cumplimiento de mantenimiento, margen, avance de obra |

Los motores se apoyan en los módulos de la Parte 1: una medición fuera de límite crea un ítem en **Hoy**; un documento por vencer entra a **Vencimientos**; un lote que se agota genera un **seguimiento** al proveedor. Y el **asistente** los alimenta por voz: *"pH del tanque 2: 6,8"*, *"gasté 250 ml de ácido clorhídrico del lote 14"*.

**Encaje con mods:** cada paquete de carrera (catálogos, fórmulas, plantillas) es un **mod** del SDK (`docs/IDEA.md` §16). Gremios, docentes o la comunidad pueden publicar paquetes nuevos en el marketplace.

---

## 7. Fichas por carrera

Cada ficha: herramientas específicas · catálogos y datos · calculadoras · alertas · fuentes externas.

### 7.1 Ingeniería industrial
- **Herramientas:**
  - **Costeo (M4):** lista de precios de materias primas de la empresa con fecha, BOM por producto, costo estándar vs. real, margen, punto de equilibrio. Historial de precios por proveedor para ver cuándo subió algo.
  - **Producción y calidad (M2, M8):** OEE (disponibilidad × rendimiento × calidad), tiempo de ciclo y takt time, desperdicio y reprocesos, cartas de control de variables críticas.
  - **Inventarios (M1):** punto de reorden, inventario de seguridad, lote económico (EOQ), rotación, clasificación ABC.
  - **Mejora continua (M7):** formatos de 5S, Kaizen, análisis de causa raíz (5 porqués, Ishikawa), seguimiento de acciones.
  - **Estudios de tiempos:** cronómetro por operación con suplementos y tiempo estándar.
- **Calculadoras:** OEE, EOQ, punto de equilibrio, takt time, capacidad, costo por unidad.
- **Alertas:** un precio de materia prima sube más de X %; el OEE baja de la meta; un inventario cruza el punto de reorden.
- **Fuentes externas:** TRM para insumos importados (ver §9).

### 7.2 Ingeniería química
- **Herramientas:**
  - **Inventario de reactivos (M1):** por lote, concentración, pureza, proveedor, ubicación, fecha de apertura y vencimiento; consumo por práctica o proceso.
  - **Seguridad química (M6):** ficha de datos de seguridad (FDS) de cada sustancia, pictogramas y frases de peligro del SGA, matriz de compatibilidad para almacenamiento (qué no puede ir junto).
  - **Sustancias controladas:** marcar las que exigen certificado y llevar sus movimientos (entradas, consumos, saldos) para poder reportarlos; vigencia del certificado.
  - **Mediciones (M2):** pH, temperatura, presión, conductividad, concentraciones, rendimiento de reacción; curvas de calibración; cartas de control.
  - **Bitácora de laboratorio o planta (M7):** procedimiento, condiciones, observaciones, resultados.
  - **Equipos (M5, M6):** calibración y mantenimiento de balanzas, pH-metros, espectrofotómetros.
- **Calculadoras:** preparación de soluciones (C₁V₁ = C₂V₂, molaridad, normalidad, % p/v), estequiometría y reactivo limitante, conversión de unidades, balances de masa simples, rendimiento.
- **Alertas:** reactivo por vencer o por agotarse; certificado de sustancia controlada por vencer; medición fuera de especificación; calibración vencida.

### 7.3 Ingeniería de alimentos
- **Herramientas:**
  - **BPM (M7):** formatos del plan de saneamiento (limpieza y desinfección, residuos, control de plagas, agua potable) con su frecuencia y responsable.
  - **Puntos críticos (M2):** temperaturas de cocción, refrigeración y cadena de frío; pH y actividad de agua; límites críticos y acción correctiva automática si se salen.
  - **Trazabilidad (M1):** lotes de materia prima → lote de producto terminado; vida útil.
  - **Formulación y costos (M4):** receta con porcentajes, costo por kilo, rendimiento, tabla nutricional básica.
  - **Documentos (M6):** registro o notificación sanitaria, certificados de proveedores, análisis de laboratorio.
- **Calculadoras:** escalado de recetas, rendimiento, costo por porción, conversiones.
- **Alertas:** registro de temperatura faltante; lote cerca del fin de vida útil; documento sanitario por vencer.

### 7.4 Ingeniería civil y arquitectura
(Complementa la ficha 2.7 de la Parte 1.)
- **Herramientas:**
  - **Presupuesto y APU (M4):** análisis de precios unitarios (materiales, mano de obra, equipo, transporte), cantidades de obra, AIU, comparación con precios de mercado y su actualización.
  - **Control de obra (M2, M8):** avance físico y financiero, programado vs. ejecutado, curva S, cortes de obra.
  - **Bitácora y comités (M7):** con fotos, clima y personal en obra.
  - **Ensayos (M2):** resistencias de cilindros de concreto por fecha de fundida y edad de ensayo (7, 14, 28 días), densidades.
  - **Documentos (M6):** licencias, pólizas, planos aprobados y su versión.
- **Calculadoras:** cantidades (concreto, acero, mampostería), dosificaciones, conversiones, rendimientos de cuadrillas.
- **Alertas:** ensayo de cilindros pendiente a los 28 días; corte de obra; póliza o licencia por vencer.

### 7.5 Ingeniería eléctrica
- **Herramientas:**
  - **Proyectos y cumplimiento (M6, M7):** listas de chequeo según el reglamento de instalaciones eléctricas, certificados de conformidad de productos y dictámenes de inspección, con vigencia.
  - **Mediciones (M2):** resistencia de puesta a tierra, aislamiento, tensiones y corrientes, termografías.
  - **Mantenimiento (M5):** subestaciones, tableros, transformadores.
  - **Cuadros de cargas (M3):** balance de fases.
- **Calculadoras:** caída de tensión, calibre de conductor, corriente de cortocircuito básica, potencia y factor de potencia.
- **Alertas:** cambio de versión del reglamento (fuente con fecha de vigencia); mediciones fuera de rango; mantenimiento vencido.

### 7.6 Ingeniería electrónica
- **Herramientas:** lista de materiales (BOM) con precios y proveedores (M4), inventario de componentes (M1), versiones de hardware y firmware, registro de pruebas (M2).
- **Calculadoras:** ley de Ohm, divisores, filtros RC, consumo y autonomía de baterías.
- **Alertas:** componente agotado o sin stock en el proveedor; costo del BOM que cambia.

### 7.7 Ingeniería mecánica y mantenimiento
- **Herramientas:** plan de mantenimiento preventivo por horas de uso o fecha (M5), historial de fallas con tiempo medio entre fallas y tiempo medio de reparación (M8), inventario de repuestos críticos (M1), órdenes de trabajo (M7), análisis de vibraciones o temperaturas (M2).
- **Calculadoras:** MTBF, MTTR, disponibilidad, conversiones, torque.
- **Alertas:** equipo cerca de su mantenimiento por horas; repuesto crítico bajo mínimo.

### 7.8 Ingeniería ambiental y sanitaria
- **Herramientas:** monitoreos (M2) de agua, aire, ruido y residuos con sus límites; permisos ambientales y sus obligaciones con fechas (M6); generación de residuos peligrosos por tipo (M1); informes periódicos de cumplimiento.
- **Calculadoras:** cargas contaminantes, caudales, conversiones de concentraciones.
- **Alertas:** muestreo programado; parámetro sobre el límite; informe de cumplimiento por entregar.

### 7.9 Ingeniería de sistemas / desarrollo
(Complementa la ficha 2.11.)
- **Herramientas:** apartado de agentes; sprints; incidentes con severidad y tiempo de resolución; disponibilidad de servicios; dependencias con vulnerabilidades o versiones por actualizar; certificados y dominios por vencer (M6); costos de nube y de APIs (M4).
- **Alertas:** certificado TLS o dominio por vencer; presupuesto de nube superado; pregunta de un agente sin responder.

### 7.10 Agronomía e ingeniería agronómica
- **Herramientas:**
  - **Registro de aplicaciones (M7):** producto, dosis, lote del cultivo, fecha, responsable, equipo.
  - **Periodo de carencia:** la app calcula la fecha mínima de cosecha a partir de la última aplicación y el periodo del producto, y bloquea en Hoy una cosecha que caiga antes.
  - **Inventario de insumos (M1):** agroquímicos, fertilizantes, semillas, con vencimiento.
  - **Calendario de cultivo:** siembra, labores, fertilización, cosecha estimada.
  - **Análisis de suelo y foliares (M2)**; clima y lluvia.
  - **Costos por hectárea (M4).**
- **Calculadoras:** dosis por hectárea y por tanque, calibración de bomba de espalda, densidad de siembra.
- **Alertas:** cosecha planeada dentro del periodo de carencia; insumo vencido; lluvia prevista el día de una aplicación.

### 7.11 Química farmacéutica y regencia de farmacia
- **Herramientas:** inventario de medicamentos por lote y vencimiento con sistema primero en vencer, primero en salir (M1); cadena de frío con registros de temperatura (M2); medicamentos de control especial con su registro de movimientos; documentos y certificados (M6).
- **Calculadoras:** conversiones y diluciones (preparaciones magistrales).
- **Alertas:** lote por vencer; temperatura de nevera fuera de rango; registro de temperatura faltante.
- **Límite:** sin datos de pacientes.

### 7.12 Bacteriología y laboratorio clínico (gestión del laboratorio)
- **Herramientas:** controles de calidad internos con reglas de aceptación y gráficos (M2); calibración y mantenimiento de equipos (M5, M6); inventario de reactivos y kits por lote (M1); bitácoras de temperatura de neveras e incubadoras.
- **Alertas:** control fuera de rango; reactivo o kit por vencer; calibración vencida.
- **Límite:** gestión del laboratorio, nunca resultados de pacientes.

### 7.13 Administración de empresas
- **Herramientas:** indicadores del negocio (M8: ventas, margen, rotación de cartera e inventario, flujo de caja), presupuesto vs. ejecutado (M4), reuniones con acta y compromisos, contratos y pólizas con vigencia (M6), objetivos trimestrales con avance.
- **Alertas:** compromisos de un acta sin cumplir; indicador fuera de meta; contrato por vencer.

### 7.14 Economía y finanzas
- **Herramientas:** seguimiento de variables (TRM, inflación, tasas) con fuente y fecha (M2); portafolios o presupuestos (M4); calendario de publicaciones de datos (cuándo salen la inflación, las tasas, los informes).
- **Calculadoras:** valor presente y futuro, TIR y VPN, amortización de créditos, conversión de tasas (efectiva anual ↔ nominal mensual).
- **Alertas:** publicación de un dato económico que la persona sigue; variable que cruza un umbral.

### 7.15 Derecho (herramientas además de los términos)
(Complementa la ficha 2.1.)
- **Calculadoras (M3):**
  - **Intereses moratorios** día a día con la tasa vigente de cada periodo (dato que se carga con su fuente y fecha).
  - **Indexación** de sumas con el IPC.
  - **Liquidaciones laborales** básicas (cesantías, intereses, prima, vacaciones) como apoyo, con la advertencia de verificarlas.
  - **Cuantía del proceso** y competencia según el monto.
- **Documentos (M6):** poderes y su vigencia, certificados de existencia y representación con fecha de expedición.
- **Plantillas (M7):** memoriales y derechos de petición frecuentes.
- **Alertas:** certificado con más de X días de expedido (muchos trámites lo exigen reciente); cambio de periodo de la tasa de interés.

### 7.16 Contaduría (herramientas además del calendario DIAN)
(Complementa la ficha 2.2.)
- **Herramientas:** listas de chequeo de cierre mensual por cliente (M7), conciliaciones pendientes, documentos que debe enviar cada cliente y cuándo, honorarios y cartera (M4).
- **Calculadoras:** retención en la fuente básica, UVT a pesos y viceversa con el valor del año, sanción mínima, intereses de mora tributarios (con la tasa vigente cargada como dato).
- **Alertas:** cliente que no ha enviado documentos a X días del vencimiento.

### 7.17 Medicina, enfermería y odontología (lado administrativo)
(Complementa la ficha 2.5.)
- **Herramientas:** turnos y cambios de turno (enfermería), educación médica continua y créditos, vigencia de cursos obligatorios y certificaciones (M6), inventario de insumos del consultorio (M1), mantenimiento y calibración de equipos (M5).
- **Límite:** nada clínico.

### 7.18 Psicología (lado administrativo)
(Complementa la ficha 2.6.) Supervisión clínica y horas acumuladas, formación continua, vigencia de licencias de pruebas y materiales, paquetes de sesiones. Nada clínico.

### 7.19 Comunicación social, periodismo y marketing
- **Herramientas:** calendario editorial por canal; piezas con estado (idea → borrador → revisión → publicada); fuentes y contactos; métricas por publicación (M8); derechos de uso de imágenes con vigencia (M6).
- **Alertas:** publicación programada sin aprobar; licencia de imagen por vencer.

### 7.20 Diseño gráfico e industrial
- **Herramientas:** encargos con rondas de cambios, versiones de archivos, licencias de fuentes y bancos de imágenes (M6), cotizador por horas o por pieza (M4); en diseño industrial, BOM y costos de prototipos.
- **Alertas:** ronda de cambios agotada; licencia por vencer.

### 7.21 Medicina veterinaria y zootecnia
- **Herramientas:** calendario de vacunación y desparasitación por animal o lote; registros productivos (peso, leche, postura) (M2); inventario de biológicos con cadena de frío (M1); costos de producción por animal o lote (M4).
- **Calculadoras:** dosis por peso, conversión alimenticia, ganancia diaria de peso.
- **Alertas:** vacuna o refuerzo pendiente; biológico fuera de temperatura.

### 7.22 Docencia (herramientas)
(Complementa la ficha 2.4.) Banco de preguntas por tema, rúbricas, cálculo automático de definitivas con porcentajes, seguimiento de estudiantes en riesgo (por debajo de la nota mínima).

### 7.23 Estudiantes (herramientas según la carrera)
El perfil de estudiante hereda una versión reducida de las herramientas de su carrera: el estudiante de química recibe las calculadoras de soluciones y la bitácora de laboratorio; el de industrial, las de OEE y costos; el de derecho, el contador de términos como práctica. Así la app acompaña desde la universidad hasta el ejercicio profesional.

---

## 8. Cómo se elige qué herramientas trae un perfil

1. En el onboarding, la persona dice su carrera y su rol (estudiante, profesional, docente).
2. El asistente activa los motores y el paquete de datos de esa carrera, con lo esencial visible y el resto en "más herramientas".
3. La persona puede agregar motores de otra carrera (un ingeniero industrial que también maneja inventario de alimentos).
4. Con los 2 perfiles del plan gratis, alguien puede tener, por ejemplo, "Ingeniería química — laboratorio" y "Personal".

---

## 9. Datos externos útiles

| Dato | Para qué | Fuente |
|---|---|---|
| TRM diaria | Insumos importados, costos y precios en dólares | Superintendencia Financiera; API en datos.gov.co |
| Festivos de Colombia | Días hábiles para todos los perfiles | Ley de festivos; tabla anual |
| Calendario tributario | Contadores y emprendedores | DIAN (anual) |
| UVT del año | Contadores, derecho | DIAN (anual) |
| IPC | Indexaciones, ajustes de precios | DANE |
| Clima | Obra, agro, visitas | Servicio meteorológico (roadmap) |
| Pictogramas y frases del SGA | Seguridad química | Decreto 1496 de 2018 |

Todo dato externo se guarda con fuente y fecha, y la app avisa si está desactualizado.

---

## 10. Qué significa esto para la hackatón

Nada de la Parte 2 es obligatorio para la demo. Pero hay una forma barata de mostrarla:
- Si el segundo perfil es **estudiante de ingeniería química o industrial**, se puede construir **un** motor (M3, calculadoras, que es el más simple) con 2 o 3 fórmulas reales y mostrar 5 segundos en el video: el perfil cambia y aparecen las herramientas de la carrera.
- El resto se nombra en el cierre del video como roadmap: "inventario de reactivos, costos de producción, periodos de carencia…".

**Advertencias específicas de la Parte 2:**
- Las calculadoras son apoyo; el resultado lo valida el profesional. Se dice en la app y cada cálculo guarda su fórmula.
- Las normas técnicas cambian (el reglamento eléctrico se modificó en 2024 y en 2026); cada paquete guarda la versión de la norma y su fecha.
- Sustancias controladas, medicamentos de control y residuos peligrosos tienen reportes oficiales propios: Orbit ayuda a llevar el registro, no reemplaza el reporte.
---

## Fuentes (consultadas el 3 de diciembre de 2026)

- DIAN y prensa sobre el calendario tributario 2026: valoraanalitik.com (Decreto 2229 de 2023), gerencie.com/calendario-dian, bloomberglinea.com, blog.alegra.com/colombia/calendario-tributario-2026
- Resolución 2275 de 2023 (RIPS) y su derogatoria por la Resolución 948 de 2026: alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=152661
- Gestión del tiempo y procrastinación en estudiantes colombianos: revistas.javeriana.edu.co (Universitas Psychologica, vol. 16, n.º 3, 2017)
- Funciones pedidas por docentes: cunorte.udg.mx (Tecnología educativa: innovación y desafíos)
- Software para psicólogos: carepatron.com/app/best-ehr-for-psychologists
- Bitácora y seguimiento de obra: catalogobiblioteca.ufps.edu.co (trabajo dirigido, tecnología en obras civiles)
- Prórroga de licencias urbanísticas: ventanilla.minvivienda.gov.co (concepto jurídico 2021EE0101761)
- Cronogramas en SECOP II: colombiacompra.gov.co (guías de presentación de ofertas y observaciones)
- Freelancers y trabajo administrativo: contentgrip.com (encuesta Smallpdf), dev.to (entrevistas sobre pagos atrasados)
- Seguimiento en ventas inmobiliarias: biggerpockets.com (foro de agentes)
- SGA en Colombia: Decreto 1496 de 2018 (funcionpublica.gov.co, normograma MinTIC)
- Sustancias químicas controladas, certificado de carencia y SICOQ: forvismazars.com, guía de registro de movimientos SICOQ (servicios.uniandes.edu.co), Decreto 585 de 2018
- BPM y plan de saneamiento: Resolución 2674 de 2013 (Ministerio de Salud) y trabajos de grado de la UNAD sobre su implementación
- Reglamento de instalaciones eléctricas: Resolución 40117 de 2024 y Resolución 40284 de 2026 (Ministerio de Minas y Energía)
- Buenas prácticas agrícolas y periodo de carencia: Resolución ICA 30021 de 2017 y Resolución ICA 75487 de 2020
- TRM: Superintendencia Financiera, Banco de la República y API de datos.gov.co (paquete trm-api)
