# R3 · Más vistas por profesión, tipos de espacio, personalización y voz

**Para:** líder (T50, puntos 2, 7, 9, 10).
**De:** investigador.
**Fecha:** 11 dic 2026.
**Regla:** esto es propuesta, no código. Lo que no pude verificar va `[?]`. Las fuentes van al final, con fecha de consulta.

---

## 0. Resumen para el líder (10 líneas)

1. R2 cubrió 8 perfiles. Aquí cierro los **20 que faltaban** (ingenierías, licitaciones, inmobiliario, emprendedor, personal, salud no médica, administración, economía, comunicación, diseño, veterinaria) y añado profundidad a los 8 de R2.
2. La clave no es “otra ruta”, sino **tipos de vista**: tablero, lista, tabla, calendario, cronograma, panel, checklist/bitácora, biblioteca de documentos, matriz y galería. Hoy el código solo tiene tablero, lista y calendario.
3. Propongo **10 tipos de espacio** que empaquetan una vista por defecto + campos + plantilla + automatización. Un espacio se puede cambiar de tipo sin perder ítems (el tipo es presentación, no esquema).
4. El modelo encaja con lo que ya hay: `Space.columns` sigue siendo el Kanban; si falta `kind`, se asume `board`. Ruta `space:space:<id>` intacta.
5. Para la demo alcanza con **3 tipos**: Kanban (abogado/emprendedor), Tabla (contador/inventario) y Calendario (salud/docencia). Los demás son presets, no código nuevo.
6. Personalización: **acento, densidad, tamaño de texto, movimiento y zoom 90 %**. Nada de editor de temas libre: rompe contraste y accesibilidad.
7. Límites duros: contraste 4.5:1 (texto) y 3:1 (bordes/controles), objetivo 24×24 px, texto al 200 %, movimiento reducible, estado no solo por color. Son criterios WCAG 2.2.
8. Voz: la única voz **es-CO verificada** es Azure (`es-CO-SalomeNeural` femenina, `es-CO-GonzaloNeural` masculina). Piper y Kokoro no tienen es-CO; tienen español neutro/LatAm.
9. Recomiendo **3 niveles**: sistema operativo gratis y offline como fallback; **Kokoro** (Apache-2.0) offline para el plan gratis; **Azure es-CO** para la demo y el plan Pro. Piper queda descartado para producto cerrado por licencia GPL del motor y licencias variables de las voces.
10. Orden: tipos de espacio + 2 vistas (S/M) → personalización (S) → TTS del sistema + subtítulos (M) → Kokoro offline (M) → Azure es-CO (M). Mapa, galería y matriz quedan para después de la hackatón (L).

---

## 1. Más vistas por profesión

### 1.1 Qué es una “vista” y qué existe hoy

Una **vista** es una forma de pintar los mismos datos (`Space → Project → Item`). Un **módulo** es una caja del tablero. R2 mezcló un poco las dos cosas; aquí separo:

| Tipo de vista | Qué muestra | Datos que necesita | ¿Existe? | Esf. |
|---|---|---|---|---|
| **Tablero (Kanban)** | Columnas por estado | `Item.status`, `Space.columns` | Sí (`KanbanView`) | — |
| **Lista** | Filas simples, una por ítem | `Item.title`, `due_date`, `status` | Sí (`ListView`) | — |
| **Calendario** | Ítems por fecha | `starts_at/ends_at` o `due_date` | Sí (`CalendarView`) | — |
| **Tabla** | Muchas columnas, orden y filtro | campos del ítem + `tags` + cálculo | No | **M** |
| **Cronograma (timeline/Gantt)** | Barras en el tiempo, dependencias | `starts_at`, `ends_at`, `depends_on` | No | **M** |
| **Panel (dashboard)** | KPI, semáforo, tendencia | `Calculation` + `Item` | Parcial (Inicio) | **M** |
| **Checklist / bitácora** | Filas con frecuencia, responsable, firma | plantilla + `Item` recurrente | No | **S/M** |
| **Biblioteca de documentos** | Documentos con vigencia y versión | `Item` con `due_date` + metadatos | No | **M** |
| **Matriz** | Filas × columnas con estado | dos ejes + valor | No | **M** |
| **Galería** | Tarjetas con foto/miniatura | adjunto + metadatos | No | **S/M** |
| **Mapa** | Puntos por ubicación | lat/long | No | **L** |

**Idea central:** Tabla, Cronograma, Panel y Matriz no son “pantallas nuevas por carrera”. Son **cuatro renderers** que sirven a casi todas las profesiones. La carrera solo elige columnas, filtros y plantilla.

### 1.2 Vistas por carrera (lo que R2 no cubrió)

Convención: **principal** = la que abriría por defecto; **secundarias** = a un clic. La fuente `P§x` es `docs/PERFILES.md` §7.x.

#### A. Derecho, dinero y administración

| Perfil | Vista principal | Secundarias | Dato y acción del asistente | Fuente |
|---|---|---|---|---|
| **Abogado** (profundizar R2) | **Cronograma del proceso** (actuaciones en el tiempo) | Tabla de términos, biblioteca de expediente, calendario de audiencias | “Registra este auto y calcula el término”; pinta la actuación y su vencimiento en el cronograma | P§7.15, IDEA §10 |
| **Contador** (profundizar R2) | **Tabla de obligaciones por cliente** | Checklist de cierre mensual, calendario DIAN, panel de cartera | “¿Qué le falta a este cliente?”; la tabla marca documentos recibidos/faltantes | P§7.16 |
| **Administración** | **Panel de indicadores** | Presupuesto vs. ejecutado (tabla), actas → compromisos (lista), contratos (biblioteca) | “¿Cómo va el margen?”; el panel lee cálculos y muestra semáforo | P§7.13 |
| **Economía / finanzas** | **Tablero de variables** (TRM, IPC, tasas) | Calendario de publicaciones, tabla de portafolio, calculadora VPN/TIR | “Anota la TRM de hoy con fuente”; guarda valor + fecha y avisa si el dato está viejo | P§7.14 |
| **Licitaciones** | **Cronograma del proceso** (hitos y cierre) | Matriz de requisitos (cumple/no cumple), checklist de documentos, tabla de precios | “¿Qué nos falta para presentar?”; la matriz convierte un requisito sin evidencia en pendiente | P§2.8 |
| **Inmobiliario** | **Embudo de ventas** (Kanban) | Galería de inmuebles, agenda de visitas, tabla de comisiones | “Agenda visita al apartamento 302”; mueve la tarjeta y crea el evento | P§2.10 |

#### B. Salud (lado administrativo, nunca clínico)

| Perfil | Vista principal | Secundarias | Dato y acción | Fuente |
|---|---|---|---|---|
| **Médica / odontología** (profundizar R2) | **Calendario de consultorio** | Seguimiento de controles (lista), inventario de insumos (tabla), biblioteca de certificaciones | “Recuérdame el control de Juan a los 30 días”; agenda sin datos clínicos | P§7.17 |
| **Psicólogo** (profundizar R2) | **Calendario de sesiones** | Paquetes/saldo (tabla), supervisión (cronograma de horas), biblioteca de licencias de pruebas | “Agenda la sesión y descuenta del paquete”; no guarda notas clínicas | P§7.18 |
| **Enfermería** | **Tabla de turnos** | Checklist de procedimientos, educación continua (progreso) | “Cambia mi turno del viernes”; detecta choque de turnos | P§7.17 |
| **Farmacia** | **Tabla de inventario por lote y vencimiento** | Cadena de frío (gráfico), control especial (bitácora), biblioteca de registros | “Descuenta 10 cajas del lote 14”; alerta lote por vencer y nevera fuera de rango | P§7.11 |
| **Bacteriología** | **Carta de control** (gráfico) | Calibraciones (calendario), inventario de reactivos (tabla) | “Registra el control de hoy”; si sale de límite, crea pendiente | P§7.12 |

#### C. Ingenierías y oficios técnicos

| Perfil | Vista principal | Secundarias | Dato y acción | Fuente |
|---|---|---|---|---|
| **Civil / arquitectura** | **Cronograma de obra** (Gantt) | Presupuesto/APU (tabla), bitácora (checklist), ensayos de cilindros (calendario) | “Avanza el frente 2 al 40 %”; mueve la barra y registra el corte | P§7.4 |
| **Industrial** | **Panel OEE** | Inventario ABC (tabla), cartas de control (gráfico), 5S/Kaizen (checklist) | “Registra 480 unidades y 20 de desperdicio”; recalcula OEE | P§7.1 |
| **Química** | **Tabla de reactivos por lote** | Matriz de compatibilidad, bitácora de laboratorio, curva de calibración | “Gasté 250 ml de ácido del lote 14”; descuenta y avisa vencimiento | P§7.2 |
| **Alimentos** | **Checklist BPM por frecuencia** | Cadena de frío (gráfico), trazabilidad de lotes (cronograma), receta/costos (tabla) | “Registra la temperatura de la cámara 2”; si falta, crea pendiente | P§7.3 |
| **Eléctrica** | **Tabla de cuadro de cargas** | Certificados (biblioteca), mantenimiento (calendario), mediciones (gráfico) | “Agrega el tablero 3 con 40 A”; balancea fases y avisa certificado vencido | P§7.5 |
| **Electrónica** | **Tabla BOM** | Versiones HW/FW (tabla), registro de pruebas (bitácora) | “Sube el firmware a 1.4 y anota la prueba”; compara BOM y costo | P§7.6 |
| **Mecánica** | **Calendario de mantenimiento por horas** | Historial de fallas (cronograma), repuestos críticos (tabla), panel MTBF/MTTR | “El equipo 2 llegó a 500 h”; genera la orden y descuenta repuesto | P§7.7 |
| **Ambiental** | **Tabla de monitoreos** | Matriz de aspectos/impactos, permisos (biblioteca), residuos (tabla) | “Registra pH 7,2 del punto 3”; compara con el límite y avisa | P§7.8 |
| **Agronomía** | **Cronograma de cultivo** | Registro de aplicaciones (bitácora), análisis de suelo (gráfico), mapa de lotes (L) | “Apliqué glifosato hoy en el lote 2”; calcula periodo de carencia y bloquea cosecha | P§7.10 |
| **Sistemas** (profundizar R2) | **Tablero de incidentes por severidad** | Panel de disponibilidad, certificados/dominios (calendario), dependencias (tabla) | “Abre incidente P1 en pagos”; mueve a “en curso” y avisa TLS por vencer | P§7.9 |

#### D. Creativos, comunicación y servicios

| Perfil | Vista principal | Secundarias | Dato y acción | Fuente |
|---|---|---|---|---|
| **Comunicación / marketing** | **Calendario editorial** | Tablero de piezas (idea → publicada), métricas (panel), licencias de imagen (biblioteca) | “Programa la pieza del jueves”; avisa si no está aprobada | P§7.19 |
| **Diseño gráfico / industrial** | **Tablero de encargos con rondas** | Galería de versiones, licencias de fuentes (biblioteca), BOM de prototipo (tabla) | “Suma una ronda de cambios”; descuenta la ronda y avisa licencia vencida | P§7.20 |
| **Freelancer** (profundizar R2) | **Tablero de propuestas** | Cartera (tabla), calendario de reuniones, biblioteca de contratos | “Manda la propuesta y agenda seguimiento”; crea pendiente si no hay respuesta | P§2.9 |
| **Emprendedor** | **Embudo de ventas** (Kanban) | Panel de caja, inventario (tabla), clientes (lista) | “Vendí 3 unidades”; mueve el embudo y actualiza caja | P§2.12 |
| **Personal** | **Lista de Hoy** | Hábitos (calendario/racha), metas (progreso), finanzas (tabla) | “Anota que pagué el arriendo”; crea el gasto y lo marca hecho | P§2.13 |

#### E. Agro y veterinaria

| Perfil | Vista principal | Secundarias | Dato y acción | Fuente |
|---|---|---|---|---|
| **Veterinaria** | **Calendario de vacunación por animal/lote** | Registros productivos (gráfico), inventario de biológicos (tabla), costos (panel) | “Vacuna al lote 3”; agenda refuerzo y descuenta dosis | P§7.21 |

#### F. Educación

| Perfil | Vista principal | Secundarias | Dato y acción | Fuente |
|---|---|---|---|---|
| **Docente** (profundizar R2) | **Tabla de definitivas** | Rúbricas (tabla), banco de preguntas (tabla), seguimiento de riesgo (lista) | “Pon 4,2 a Ana en el segundo corte”; recalcula la definitiva con pesos | P§7.22 |
| **Estudiante** (profundizar R2) | **Cronograma del semestre** | Entregas (Kanban), notas (tabla), materias (lista) | “Tengo parcial el viernes”; agenda bloque y calcula carga | P§7.23 |

### 1.3 Lo que esto cierra de R2

- R2 dejó **8 perfiles**. Aquí hay **20 nuevos** y **8 ampliados**.
- R2 dejó un catálogo de **rutas** (`deadlines`, `patients`, `grades`…). Aquí queda el **tipo de presentación** que faltaba: tabla, cronograma, panel, checklist, biblioteca, matriz, galería.
- Las vistas marcadas **L** (mapa, odontograma, diagramas) no se hacen ahora: no hay librería y no son necesarias para la demo.

---

## 2. Tipos de espacio personalizables

### 2.1 El modelo (lo que pide el punto 9)

Un **espacio** es una colección de ítems. Su **tipo** decide:

1. la vista por defecto;
2. las columnas/campos que se muestran;
3. la plantilla al crear un ítem;
4. las automatizaciones (aviso, recurrencia, cálculo).

**Regla de oro:** el tipo es **presentación**, no esquema. Cambiar de Kanban a Lista o a Tabla **no borra ítems ni campos**. Los datos viven en el ítem; el tipo solo elige cómo pintarlos.

Propuesta de contrato (para Codex / T49-T50):

```
Space {
  id, name, icon, color,
  kind: board | list | table | calendar | timeline | dashboard |
        checklist | library | matrix | gallery | map | intake,
  fields: [{ key, label, type, required?, options? }],
  default_view: <kind>,
  template_id?: string,
  columns?: [...]        // se conserva: Kanban actual
}
```

- Si `kind` falta → `board` (compatibilidad con `profiles.json`).
- `columns` sigue siendo la verdad del Kanban; `fields` es aditivo.
- Ruta `space:space:<id>` no cambia.
- Código ya pidió confirmar `space.created` con payload `{space}`. Propongo aceptarlo y dejar `kind` como **DTO de escritorio** hasta que el modelo se estabilice; no hace falta shared todavía.

### 2.2 Catálogo de tipos de espacio

| Tipo | Vista por defecto | Para qué sirve | Campos típicos | Oficios | Esf. |
|---|---|---|---|---|---|
| **`board`** | Kanban | Flujo por estados | estado, responsable, fecha, prioridad | abogado (procesos), emprendedor (embudo), licitaciones (etapas), inmobiliario (venta), sistemas (incidentes) | **S** (existe) |
| **`list`** | Lista | Pendientes simples | título, fecha, hecho | personal, estudiante, docente, freelancer | **S** (existe) |
| **`table`** | Tabla | Muchos campos y filtros | lote, vencimiento, cantidad, costo, estado | contador, farmacia, química, mecánica, eléctrica, economía | **M** |
| **`calendar`** | Calendario | Fechas y recurrencia | inicio, fin, recordatorio | salud, psicología, docencia, veterinaria, agronomía, derecho | **S** (existe) |
| **`timeline`** | Cronograma | Hitos, dependencias, avance | inicio, fin, dependencia, % avance | obra civil, licitaciones, estudiante, comunicación, mantenimiento | **M** |
| **`dashboard`** | Panel | KPI y semáforo | indicador, fórmula, meta, fuente | administración, economía, industrial, ambiental, veterinaria | **M** |
| **`checklist`** | Checklist/bitácora | Frecuencia, responsable, firma | ítem, frecuencia, responsable, resultado | alimentos (BPM), química (bitácora), civil (obra), mecánica (rondas) | **S/M** |
| **`library`** | Documentos | Vigencia, versión, propietario | documento, emisor, vigencia, versión | derecho, licitaciones, salud, calidad, freelancer | **M** |
| **`matrix`** | Matriz | Dos ejes y estado | fila, columna, cumple/riesgo | licitaciones (requisitos), química (compatibilidad), ambiental (impactos) | **M** |
| **`gallery`** | Galería | Fotos, versiones, fichas | imagen, título, estado, precio | inmobiliario, diseño, comunicación | **S/M** |
| **`map`** | Mapa | Ubicación | lat/long, dirección, estado | inmobiliario, agronomía, ambiental, veterinaria | **L** |
| **`intake`** | Formulario | Captura ordenada | campos + consentimiento | salud, psicología, freelancer, inmobiliario | **M** |

### 2.3 Cómo se muestra en la interfaz

- Al crear un espacio: **nombre + icono + tipo**. Cada tipo muestra una miniatura de su vista por defecto.
- Menú “Cambiar tipo” en el encabezado del espacio. Previsualiza sin mover datos. Botón “Aplicar”.
- Si un tipo necesita un campo que no existe (p. ej. Tabla pide “vencimiento”), se ofrece “Añadir campo” con tipo y valor por defecto. Nunca se inventa el dato.
- Estado vacío distinto por tipo: Kanban muestra columnas; Tabla muestra cabeceras; Calendario muestra el mes; Checklist muestra la plantilla.
- El asistente puede crear un espacio: “Crea un espacio de inventario para el laboratorio” → propone `kind: table`, campos mínimos y plantilla; la persona confirma.

### 2.4 Demo mínima (lo que se puede mostrar)

1. Crear espacio **“Clientes”** tipo **Kanban** (ya existe).
2. Crear espacio **“Reactivos”** tipo **Tabla** con columnas lote/vencimiento/cantidad (M).
3. Cambiar “Reactivos” a **Calendario** por vencimientos y volver a Tabla **sin perder ítems** (prueba de que el tipo es presentación).
4. Crear espacio **“Obra”** tipo **Cronograma** con dos barras y una dependencia (M).

Con eso se entiende el concepto sin construir los 12 tipos.

---

## 3. Personalización en Configuración

### 3.1 Qué exponer (y qué no)

| Ajuste | Valores | Por qué | Esf. |
|---|---|---|---|
| **Tema** | Claro / Oscuro / Sistema | Ya existe; corregir el destello de bordes negros al cambiar | **S** |
| **Color de acento** | 6 presets + “personalizado” | Identidad sin romper contraste | **S** |
| **Tipografía** | Geist / sistema / serif legible | Preferencia, no decoración | **S/M** |
| **Tamaño de texto** | 90 / 100 / 110 / 125 % | Lectura; no confundir con zoom | **S** |
| **Densidad** | Compacta / Cómoda / Amplia | “Mucha información en poco espacio” (T50) | **S** |
| **Movimiento** | Normal / Reducido | Accesibilidad vestibular | **S** |
| **Zoom de la app** | 90 % por defecto, 80–125 % | Pedido literal; ya hay 90 % en T49/T50 | **S** |
| **Voz** | Motor, voz, velocidad, volumen, probar | Sección 4 | **M** |
| **Sonido de avisos** | Sí/No, volumen | No todo el mundo quiere audio | **S** |
| **Restablecer** | Por sección y todo | Salida segura | **S** |

**No hacer ahora:** editor libre de colores por token, fuentes subidas por el usuario, temas de terceros. Multiplican estados y rompen contraste.

### 3.2 Límites de accesibilidad (duros)

Cito WCAG 2.2 porque son criterios verificables, no gusto:

| Regla | Límite | Consecuencia en el diseño |
|---|---|---|
| **Contraste de texto** (SC 1.4.3 AA) | 4.5:1 normal; 3:1 texto grande | El acento no puede ser texto si no cumple; se calcula el foreground automático |
| **Contraste no textual** (SC 1.4.11 AA) | 3:1 para bordes, iconos, focos | El bug de bordes negros al cambiar tema también es un riesgo de contraste |
| **Tamaño de objetivo** (SC 2.5.8 AA) | 24×24 px mínimo, o separación equivalente | La densidad compacta no puede bajar de 24 px de alto útil |
| **Redimensionar texto** (SC 1.4.4 AA) | 200 % sin pérdida | El layout debe reflow; no fijar alturas en píxeles |
| **Movimiento** (SC 2.3.3 AAA) | Desactivable | Respetar `prefers-reduced-motion` + toggle propio |
| **No solo color** (SC 1.4.1 A) | Estado con icono/texto | “Vencido” lleva icono y palabra, no solo rojo |
| **Foco visible** (SC 2.4.7 AA) | Anillo visible | Tab/Enter deben verse; el foco no se elimina con `outline: none` |
| **Teclado** (SC 2.1.1 A) | Todo operable sin ratón | Kanban: mover tarjeta con menú, no solo arrastrar |

**Reglas de implementación:**

1. El acento se elige de una paleta **ya validada** en claro y oscuro. Si la persona escribe un hex, se corrige la luminosidad hasta cumplir 4.5:1 o se avisa.
2. La densidad cambia padding y alto de fila, no el tamaño de fuente.
3. El zoom de la app (90 %) y el tamaño de texto son controles **separados**. El zoom no debe romper el reflow.
4. Al cambiar de tema, **no animar colores** (o hacer un fundido de 120 ms). El destello negro es transición de `border-color`; se corrige con `transition: none` en el cambio o con variables ya resueltas.
5. Cada preset muestra una **vista previa** con texto real y un sello “cumple contraste”.

### 3.3 Persistencia

- `settings.personalization` en el mismo almacén que ya usa Configuración (T49/T50: configuración local persistente).
- Claves: `theme`, `accent`, `font`, `textScale`, `density`, `motion`, `appZoom`, `sound`.
- Nada de secretos aquí. La clave del proveedor sigue en el llavero.
- Migración: si falta un campo, valor por defecto; nunca romper el arranque.

### 3.4 Demo

1. Configuración → **Personalización** con vista previa a la derecha (deja de verse vacío).
2. Cambiar acento y densidad en vivo.
3. Pasar a 125 % de texto y ver que no se corta.
4. Activar “movimiento reducido” y comprobar que no hay transición de vista.

---

## 4. Voz del agente (TTS)

### 4.1 Requisitos

- El agente **habla** la respuesta; la persona puede **leer** la transcripción siempre.
- Modo Hablar: sin caja de texto para el usuario; el agente sí recibe el texto (T50 punto 3).
- Voz configurable: motor, voz, velocidad (0.8–1.5×), volumen, “Probar”.
- Si no hay motor o red: fallback silencioso a texto, sin error.
- Privacidad: no enviar a la nube contenido sensible (salud, expedientes, claves). La voz debe leer **resúmenes**, no volcar el ítem completo. Aviso claro cuando el motor es cloud.

### 4.2 Comparación de motores

Costos por 1 M de caracteres (≈ 15–20 min de voz). Latencia = primer audio; no la medí en este equipo, va `[?]`.

| Motor | Licencia | ¿es-CO? | Costo | Latencia `[?]` | Offline | Calidad / nota |
|---|---|---|---|---|---|---|
| **TTS del sistema** (SAPI/OneCore/Web Speech) | SO | No garantizada `[?]`; suele es-ES/es-MX | **$0** | < 100 ms | **Sí** | Robótica; sirve de fallback |
| **Piper** (fork OHF) | Motor **GPL-3.0**; cada voz, su licencia | **No**: es_AR, es_ES, es_MX | **$0** | Tiempo real en CPU `[?]` | **Sí** | Buena para su tamaño; **riesgo GPL** si se distribuye |
| **Kokoro-82M** | **Apache-2.0** | **No**: `ef_dora`, `em_alex`, `em_santa` (neutro/LatAm) | **$0** local; alojado variable `[?]` | Decenas de ms en GPU; CPU aceptable `[?]` | **Sí** | Muy buena relación calidad/tamaño; 82 M parámetros |
| **Coqui XTTS v2** | **CPML** (no comercial) | No específica es-CO | **$0** local | < 200 ms en streaming `[?]` | **Sí** | Clona voz con 6 s; **licencia impide producto comercial** |
| **Azure Speech** | Comercial (ToS) | **Sí**: `es-CO-SalomeNeural`, `es-CO-GonzaloNeural` | **$15 / 1 M**; 0.5 M gratis/mes | 200–500 ms `[?]` | No | **Única voz colombiana verificada**; la mejor para la demo |
| **OpenAI TTS** | Comercial (ToS) | Español LatAm, no es-CO | `tts-1` **$15 / 1 M**; `tts-1-hd` **$30 / 1 M**; `gpt-4o-mini-tts` $12/1 M tokens de audio | 300–800 ms `[?]` | No | Muy natural; acento no colombiano |
| **ElevenLabs** | Comercial (ToS) | Español multilingüe, no es-CO | ≈ **$180–200 / 1 M** (Creator $22 / 121 k créditos; 1 crédito = 1 carácter) | < 1 s `[?]` | No | La más expresiva; cara para volumen |

**Datos duros que conviene saber:**

- **Piper no tiene es-CO.** Las voces españolas son `es_AR-daniela-high`, `es_ES-carlfm/davefx/mls/sharvard`, `es_MX-ald/claude`.
- **Kokoro tampoco.** Sus voces españolas son `ef_dora`, `em_alex`, `em_santa`.
- **Azure sí.** La tabla de idiomas marca `es-CO` y lista dos voces neuronales.
- **Piper:** el motor pasó a **GPL-3.0-or-later** en el fork de Open Home Foundation. La repo original (MIT) está archivada. Además, **cada voz tiene su propia licencia** y muchas descienden de corpus no comerciales (Lessac). Distribuir los `.onnx` es redistribución.
- **Coqui XTTS v2** usa **CPML**, licencia de modelo público de Coqui orientada a no comercial. No sirve para un producto de pago sin acuerdo.
- **Kokoro** es **Apache-2.0**: la opción offline más limpia para producto.

### 4.3 Recomendación por niveles

| Nivel | Motor | Por qué | Cuándo |
|---|---|---|---|
| **0. Fallback** | TTS del sistema | $0, offline, siempre disponible | Si falla todo lo demás |
| **1. Gratis / offline** | **Kokoro-82M** | Apache-2.0, 82 M, corre local, calidad alta | Plan gratis y demo sin red |
| **2. Demo / Pro** | **Azure `es-CO`** | Única voz colombiana real; 0.5 M caracteres gratis al mes | Video y plan Pro; requiere clave y aviso de privacidad |
| **3. Bring-your-own** | OpenAI / ElevenLabs | La persona pone su clave | Usuario avanzado; nunca por defecto |
| **No usar** | Piper en producto cerrado; XTTS v2 comercial | GPL / CPML | — |

**Para el video:** Azure `es-CO-SalomeNeural` (femenina) o `es-CO-GonzaloNeural` (masculina). Con 0.5 M caracteres gratis alcanza de sobra. Si no hay red o clave, el sistema operativo.

**Para el plan gratis:** Kokoro. Si el tamaño del modelo es un problema, TTS del sistema. **No** empaquetar Piper sin revisar GPL con el líder.

### 4.4 UX de voz

- Botón **Hablar** en la caja del asistente. Al activarlo: se oculta la caja de texto para el usuario, se muestra la conversación y un indicador de escucha.
- La respuesta se muestra como texto y se reproduce. Botón **Silenciar** siempre visible.
- Subtítulos activados por defecto (accesibilidad y ruido ambiental).
- “Probar voz” con una frase del oficio: “Se notificó un auto en el proceso Pérez; el término vence el 16 de diciembre.”
- Velocidad y volumen por perfil, no globales, si se quiere.
- Si el proveedor es cloud: etiqueta “Voz en la nube” y un enlace a privacidad.

---

## 5. Orden de construcción (impacto / esfuerzo)

| # | Qué | Dueño sugerido | Esf. | Demo |
|---|---|---|---|---|
| 1 | `Space.kind` + presets + “Cambiar tipo” sin perder datos | Codex (modelo) + Opus (UI) | **S/M** | Crear Kanban y cambiar a Tabla |
| 2 | Vista **Tabla** (columnas, orden, filtro) | Opus | **M** | Inventario de reactivos |
| 3 | Vista **Cronograma** (barras + dependencia) | Opus | **M** | Obra o semestre |
| 4 | Configuración → **Personalización** (acento, densidad, texto, movimiento) | Opus + Codex (persistencia) | **S** | Cambio en vivo |
| 5 | **TTS del sistema** + subtítulos + “Probar voz” | Codex | **M** | El agente lee una respuesta |
| 6 | **Kokoro** offline (modelo + runtime) | Codex | **M** | Voz gratis sin red |
| 7 | **Azure es-CO** (clave, consentimiento, caché) | Codex | **M** | Voz colombiana en el video |
| 8 | Vista **Panel** (KPI) | Opus | **M** | OEE o caja |
| 9 | **Checklist/bitácora** con plantilla | Opus | **S/M** | BPM o ronda |
| 10 | **Biblioteca de documentos** con vigencia | Opus | **M** | Certificados |
| 11 | Matriz, galería, mapa | — | **M/L** | Post-hackatón |

**Lo que no hacer ahora:** editor de temas libre, clonación de voz, mapa, odontograma, diagramas médicos, integración con calendarios externos.

---

## 6. Fuentes

### 6.1 Producto y código (leído en esta sesión, 11 dic 2026)

- `docs/IDEA.md` §10 (vistas) y §11 (voz y asistente).
- `docs/PERFILES.md` §2 (14 perfiles), §6 (motores M1–M8), §7.1–§7.23 (fichas por carrera).
- `apps/desktop/src/board/sections.ts` (`ModuleKey`, `CATALOG`, `spaceOf`).
- `apps/desktop/src/board/view-layout.ts` (`ADDABLE`, `tabsFor`: board/list/due).
- `apps/desktop/src/views/PageViews.tsx` (Configuración actual: tema, horas de silencio, asistente, restablecer).
- `crates/store/data/profiles.json` (espacios y `columns` del Kanban).
- `.team/investigacion/R2-modulos-y-menu.md` (base que amplío).

### 6.2 Web (consultada 11 dic 2026)

- **Notion — Views, filters, sorts & groups**: table, board, list, calendar, gallery, timeline. `notion.com/help/views-filters-and-sorts`.
- **Airtable — Getting started with views**: grid, calendar, gallery, kanban, form, list, timeline, Gantt. `support.airtable.com/docs/views-overview`.
- **WCAG 2.2 — Contrast (Minimum) 1.4.3**: 4.5:1 / 3:1. `w3.org/WAI/WCAG22/Understanding/contrast-minimum.html`.
- **WCAG 2.2 — Target Size (Minimum) 2.5.8**: 24×24 CSS px. `w3.org/WAI/WCAG22/Understanding/target-size-minimum.html`.
- **WCAG 2.2 — Animation from Interactions 2.3.3**: movimiento desactivable. `w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html`.
- **WCAG 2.2 — Resize Text 1.4.4**: 200 %. `w3.org/TR/WCAG22/#resize-text`.
- **Piper (OHF) — README y LICENSING**: motor GPL-3.0-or-later; voces con licencia propia; Lessac no comercial; redistribuir `.onnx` es redistribución. `github.com/OHF-Voice/piper1-gpl` y `.../docs/LICENSING.md`.
- **Piper — lista de voces**: español `es_AR`, `es_ES`, `es_MX`; sin `es_CO`. `github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md`.
- **Kokoro-82M — model card**: Apache-2.0, 82 M, 8 idiomas; voces `ef_dora`, `em_alex`, `em_santa`. `huggingface.co/hexgrad/Kokoro-82M`.
- **Coqui XTTS v2 — model card**: licencia CPML; 17 idiomas; clonación con 6 s. `huggingface.co/coqui/XTTS-v2`. Repo: `github.com/coqui-ai/TTS` (librería MPL-2.0; modelos con su licencia).
- **Azure Speech — idiomas**: `es-CO` soportado; `es-CO-SalomeNeural`, `es-CO-GonzaloNeural`. `learn.microsoft.com/azure/ai-services/speech-service/language-support` (actualizado 30 nov 2026).
- **Azure Retail Prices API**: «S1 Neural Text To Speech Characters» $15.00 por 1 M; free 0.5 M/mes en la página de precios. `prices.azure.com/api/retail/prices` y `azure.microsoft.com/pricing/details/cognitive-services/speech-services/`.
- **OpenAI — Pricing**: `tts-1` $15 / 1 M caracteres; `tts-1-hd` $30 / 1 M; `gpt-4o-mini-tts` $12 / 1 M tokens de audio. `platform.openai.com/docs/pricing`.
- **ElevenLabs — Pricing**: 1 crédito por carácter; Creator $22/mes con 121 k créditos; Free 10 k. `elevenlabs.io/pricing`.

---

## 7. Lo que NO verifiqué

- Que Windows incluya una voz **es-CO** en todas las instalaciones. `[?]` Suele traer es-ES y es-MX; hay que probar en el equipo de la demo.
- La **latencia real** de cada motor en este PC. Los rangos de la tabla son estimaciones, no mediciones.
- La calidad subjetiva de Kokoro en español colombiano: no lo escuché con hardware.
- El precio alojado de Kokoro fuera de local. `[?]`
- Si el fork de Piper cambia de licencia o si alguna voz concreta permite uso comercial. Hay que leer el `MODEL_CARD` de la voz elegida.
- Los términos exactos de CPML para XTTS v2 más allá de “no comercial”. `[?]` Revisar con abogado si se quisiera usar.
- Cuota gratuita real de Azure tras cambios de plan. La página muestra 0.5 M/mes en F0; confirmar al crear el recurso.

---

## 8. Resumen de 10 líneas (para el brief)

1. R3 cierra los 20 perfiles que R2 no cubrió y añade 8 tipos de vista nuevos.
2. La vista no es una pantalla: es un renderer (tabla, cronograma, panel, checklist, biblioteca, matriz, galería).
3. Diez tipos de espacio empaquetan vista + campos + plantilla + automatización.
4. El tipo es presentación: cambiar Kanban ↔ Tabla no borra datos.
5. Compatibilidad: sin `kind` se asume `board`; `columns` y la ruta `space:space:<id>` se conservan.
6. Personalización: acento, tipografía, tamaño, densidad, movimiento y zoom 90 %.
7. Límites WCAG: 4.5:1 / 3:1, objetivo 24 px, texto 200 %, movimiento reducible.
8. Voz: solo Azure tiene es-CO verificado (`Salome`, `Gonzalo`).
9. Niveles: sistema (gratis) → Kokoro Apache-2.0 (offline) → Azure es-CO (demo/Pro).
10. Piper GPL y XTTS CPML quedan fuera del producto cerrado; el orden de construcción está en §5.
