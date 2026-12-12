# R1 — Módulos característicos por carrera

**De:** investigador · **Para:** líder (t8h) y, si se aprueba, builder-app / builder-nucleo / builder-conexiones
**Fecha:** 11 dic 2026 · **Timebox:** 120 min
**Pregunta del brief:** para cada carrera, ¿qué módulos propios (cajas del tablero) harían que Orbit se sienta hecho para ese oficio y le recorten tiempo de trabajo, no solo que le distribuyan el tiempo?

**Entrega:** este documento. No toqué código. La persona decide qué se construye; el líder lo convierte en tareas.

---

## TL;DR para el líder (8 líneas)

1. **Nada nuevo en la ruta del video antes de que los pasos 3, 4 y 5 estén verdes.** Cualquier módulo nuevo es post-congelamiento por H7, salvo que el líder lo acepte como cambio de guion.
2. Si sobra tiempo y QA está libre, solo dos módulos valen la pena **hoy**: **Plan por bloques** y **Nota necesaria**, ambos del estudiante, ambos de esfuerzo **S** (3 h + 2 h) y ambos leyendo datos que ya existen.
3. **No construir** el "radar de términos" del abogado: duplica "Vence pronto" y arriesga el paso 3. **No construir** el calendario DIAN: el motor es de un solo calendario (hecho verificado abajo).
4. Hay dos hallazgos baratos que sí tocan el video: el timeline del asistente dice **"Creando la actuación"** en el perfil estudiante (`tools.ts:116`), y el **onboarding oculta** Contador y Médica aunque el guion del paso 2 los pide "de pasada".
5. El catálogo tiene 23 carreras en `docs/PERFILES.md` Parte 2; aquí no las repito: las convierto en **6 renderers reutilizables** y 35 módulos-con-figuración, para que el jurado vea que escala sin 23 apps.
6. El motor de reglas hoy es `co-judicial` + `co/lawyer/terms.json` **hardcodeados** (`crates/rules/src/calendar.rs:12,121`). Decir "el mismo motor sirve para contadores" es legítimo como *roadmap*, no como hecho.
7. `Profile` no tiene campo de módulos: los tableros por oficio viven en TypeScript (`layouts.ts:66`). Es la deuda estructural que impide "el perfil trae sus cajas"; arreglarla es **M** y post-video.
8. `profiles.json` ya trae Contador y Médica, pero `available:false` y sin espacios. Dejarlos así hasta que exista el paquete de reglas; habilitarlos a medias da un tablero vacío en la cara del jurado.

---

## 0. Método, alcance y honestidad de fuentes

- Leí `docs/IDEA.md` §6–§12, §16, §21–§23 y `docs/PERFILES.md` Parte 2 completa, más el código que decide qué se puede construir: `board/layouts.ts`, `board/modules.tsx`, `core/item.rs`, `core/profile.rs`, `store/data/profiles.json`, `rules/co/lawyer/terms.json`, `rules/src/calendar.rs`, `assistant/tools.ts`, `lib/today.ts`, `components/Onboarding.tsx`, `lib/trade.ts`, y el guion `.team/DEMO.md`.
- **La búsqueda web falló en esta sesión** (`websearch` → HTTP 402; DuckDuckGo devolvió captcha). Bing respondió a medias y solo permitió confirmar una cita (Decreto 1290 de 2009). Por eso:
  - `[P]` = ya citado con fuente en `docs/PERFILES.md` (no lo repito, lo referencio).
  - `[V]` = verificado hoy (una sola cita: Decreto 1290 de 2009 en Función Pública / Ministerio de Educación).
  - `[?]` = norma o práctica que conozco pero **no verifiqué hoy**; hay que validarla antes de publicarla. No la presento como real.
- Regla del producto que aplico a todo módulo con fechas o cálculos: mostrar **cómo se calculó** (L8.2) y no sustituir el criterio del profesional (`docs/PERFILES.md` §5).
- Nada de datos de personas: los ejemplos son ficticios y sin nombres reales.

---

## 1. Lo que el código ya permite (hechos que condicionan la investigación)

| # | Hecho | Dónde | Consecuencia para un módulo nuevo |
|---|---|---|---|
| 1 | Un módulo del tablero = clave en `ModuleKey` + título + catálogo + un `case` en `ModuleBody` | `board/layouts.ts:4-15,40-54`, `board/modules.tsx:173-202` | Añadir una caja es **barato**: 3 archivos, sin migración. |
| 2 | Los datos disponibles son `items`, `projects`, `profile`, `spaces` | `lib/today.ts:55-100`, `core/item.rs:65-94` | Un módulo **derivado** (filtra/suma/agrupa lo que ya hay) es S. Un dato nuevo es otra historia. |
| 3 | El ítem tiene `kind, status, due_date, starts_at/ends_at, estimated_minutes, priority, tags, depends_on, recurrence, project_id` | `core/item.rs:65-94` | Se puede agrupar por proyecto, sumar minutos, detectar choques, contar. |
| 4 | No hay almacén genérico por módulo (settings/JSON) ni entidades de nota, precio, paciente o documento | `crates/store`, `crates/core` | Notas/promedios **persistidos**, inventario, tarifas o expedientes clínicos exigen tipo + migración + API + TS: **L**. |
| 5 | El asistente expone 6 herramientas: `find_project`, `create_item`, `compute_deadline`, `schedule_block`, `schedule_reminder`, `list_today` | `assistant/tools.ts` (79, 115, 182, 253, 309, 390) | `create_item` acepta `tags` y `estimated_minutes` (`tools.ts:132-141`); `schedule_block` acepta `project_id` (`tools.ts:264`). Con eso se alimentan casi todos los módulos baratos. |
| 6 | `create_item` **no** acepta `depends_on` ni `recurrence` | `tools.ts:151-171` | Prerrequisitos y recurrencias desde voz: **M** (cambio de herramienta). |
| 7 | El timeline del asistente usa etiquetas fijas en español de abogado ("Creando la actuación") | `tools.ts:116` | En el perfil estudiante se lee mal (H10/vocabulario). Arreglo barato: etiqueta neutra o vocabulario del perfil. |
| 8 | El motor de vencimientos carga **un** calendario (`co-judicial`) y **una** tabla de reglas (`co/lawyer/terms.json`) | `rules/src/calendar.rs:12,64-122` | Un paquete DIAN / laboral / de obra **no es solo JSON**: hay que generalizar `Calendar` (M) y validar la tabla. |
| 9 | Los casos de `rules/tests` están `validated_by: "pending-lawyer"` | `rules/tests/cgp-business-days.json:11` | Cualquier regla nueva de otro oficio nace con el mismo pendiente (L5.1). No prometer "verificado". |
| 10 | Los tableros por defecto se eligen por `kind` en TS, no por perfil | `layouts.ts:57-83` | `Profile` no puede traer sus módulos; hoy solo hay dos tableros reales (abogado, estudiante). |
| 11 | El layout se guarda por perfil en `localStorage` | `layouts.ts:93-120` | Añadir un panel al tablero por defecto **no aparece** si la máquina de grabación ya tiene layout guardado: hay que "Restablecer". |
| 12 | El onboarding muestra solo perfiles `available` | `components/Onboarding.tsx:9-10` | El paso 2 del guion pide "abogada, estudiante, de pasada contador y médica" (`DEMO.md:27`); hoy Contador/Médica están ocultos. |
| 13 | `matchProfile` compara palabras del **nombre** del perfil | `lib/trade.ts:22-32` | "soy contador" o "soy médica" funcionarán si el perfil se habilita y conserva ese nombre. |
| 14 | El perfil Médica usa `kind: "custom"` porque `ProfileKind` no tiene Doctor | `core/profile.rs:13-20`, `profiles.json:259-276` | Añadir `Physician` es cambio de core + tipos TS + (opcional) tablero. Hoy `custom` es el atajo correcto. |

**Conclusión estructural:** se pueden hacer módulos de oficio **sin tocar el modelo** si son vistas derivadas o cálculos puros. Todo lo que necesite *guardar* algo nuevo (notas, precios, lotes, pacientes) es post-hackatón.

**Tamaños de caja que uso (objetivo a 1280 px):**
`S` ≈ 320×240 (una columna, 3–6 filas) · `M` ≈ 520×360 (dos columnas o gráfico) · `L` ≈ 760×520 (tabla o mapa de calor). Son medidas de diseño, no un contrato.

**Escala de esfuerzo:** `S` ≤ 4 h y 1 agente, sin core · `M` ≈ 1 día y 2 áreas · `L` > 1 día con entidad nueva, migración o integración externa.
**"¿Cabe en la hackatón?"** = sí **hoy**, solo si el camino del video ya está verde; si no, post.

---

## 2. Los 6 renderers que cubren las 23 carreras

No son 35 pantallas: son **6 cajas genéricas** con paquete de datos por oficio. Esto es la tesis de `docs/PERFILES.md` §6 (ocho motores) aplicada al tablero real de Orbit.

| id | Nombre | Motor de `PERFILES.md` | Datos que usa (hoy) | Esf. |
|---|---|---|---|---|
| **A** | Radar de vencimientos por entidad | Vencimientos | `items.due_date` + `calculation_id` + `project_id` + `updated_at` | M |
| **B** | Documentos con vigencia | M6 | `items` con `due_date` y tag de tipo (`vigencia:<tipo>`) | S |
| **C** | Calculadora del oficio | M3 | formularios + fórmulas en un JSON con fuente; sin persistencia | S (1–3 fórmulas) / M (declarativa) |
| **D** | Plan por bloques | Horario + planificación hacia atrás | `time_block` con `starts_at/ends_at/project_id` | S |
| **E** | Carga y choques | — (nuevo, deriva de Hoy §8) | `estimated_minutes` + `due_date` por día | S |
| **F** | Avance hacia una meta | M8 (contador) | ítems con tag `meta:<id>` + minutos o conteo | S–M |

### A · Radar de vencimientos por entidad

```
┌ Vencimientos por proceso ───────────────────── M 520×360 ┐
│ Pérez vs. Gómez          ● rojo    2 d    CGP 318         │
│   preparar recurso · sin movimiento hace 9 d              │
│ López vs. Rivas          ● ámbar   6 d    CGP 369         │
│   contestación · última actuación hoy                     │
│ Andina S.A.S.            ● verde  12 d    —               │
└───────────────────────────────────────────────────────────┘
```

- Qué añade sobre "Vence pronto": agrupa **por proceso/cliente/obra** y muestra **estancamiento** ("sin movimiento hace N días"), que es el dolor real del abogado y del contador.
- Asistente: `compute_deadline` + `create_item` ya lo alimentan; no hace falta herramienta nueva.
- Reglas: las que ya existen; cada fila abre "Ver cálculo" (L8.2).
- Riesgo: canibaliza la caja `due` y el paso 3. **No lo construyo para el video**; sirve post.

### B · Documentos con vigencia (el renderer más rentable)

```
┌ Documentos con vigencia ──────────── S 320×260 ┐
│ Póliza RC todo riesgo · 12 ene · 32 d [Renovar] │
│ Poder Dr. Ruiz        ·  3 ene · 23 d [Renovar] │
│ Dominio orbit.app     ·  8 feb · 59 d           │
└─────────────────────────────────────────────────┘
```

- Filtra ítems con `due_date` y tag `vigencia:<tipo>`; ordena por días; rojo < 7, ámbar < 30; `[Renovar]` propone la fecha siguiente (meses o años) y la persona confirma.
- Asistente: *"el certificado de existencia vence el 3 de enero"* → `create_item` con `tags:["vigencia:certificado"]`. Renovación: `compute_deadline` en `months` (regla `cgp-118-months` sirve como conteo por meses, aunque el nombre sea judicial) o un `create_item` manual.
- Diferencial: en Excel esto es una hoja que nadie mira; en Notion, una base que hay que armar; aquí **ya está en el tablero y el asistente la llena hablando**.
- Convención de tags = `HUECO` consciente: el modelo no tiene tipo "documento". Se documenta en el perfil; post-hackatón pasa a entidad propia.
- Sirve a: abogado, civil (pólizas/licencias), dev (dominios/TLS), enfermería/medicina (certificaciones), psicología (licencias de pruebas), diseño (fuentes/imágenes).

### C · Calculadora del oficio

```
┌ ¿Cuánto necesito para pasar? ──────── S 340×300 ┐
│ Cálculo II                nota mínima 3.0        │
│ Acumulado 2.6 sobre 70 %                         │
│ Final vale 30 %  →  necesitas 3.9                │
│ 2.6 + 0.30·x ≥ 3.0            [Ver fórmula]      │
└──────────────────────────────────────────────────┘
```

- Mismo patrón que la calculadora de términos (`modules.tsx:99-170`): formulario → resultado → explicación. Sin `eval`: cada fórmula es una función TS con entradas validadas y unidades.
- Cada fórmula lleva `source` (norma, norma técnica o fórmula estándar) y el aviso "apoyo, no reemplaza el criterio" (`PERFILES.md` §5).
- Casos: nota necesaria, OEE, punto de equilibrio, EOQ, retención/UVT, interés moratorio (necesita tasa como dato), dosis por peso, caída de tensión, cotización por horas.
- **Mayor retorno por hora de todo el documento**: un renderer, N oficios. Empezar con 2 fórmulas del estudiante.

### D · Plan por bloques

```
┌ Plan por bloques ──────────────────── M 560×380 ┐
│ Cálculo II · parcial vie 15 (4 d)                │
│   hoy 18:00–19:30  repaso derivadas      ✓       │
│   jue 10:00–11:30  taller 3              ○       │
│ Software · entrega lun 18 (7 d)                  │
│   sáb 09:00–12:00  prototipo             ✓       │
└──────────────────────────────────────────────────┘
```

- Agrupa `time_block` por proyecto/materia y pone al lado la cuenta atrás del vencimiento que los originó (`source_item_id` no existe en el ítem; se usa `project_id` + fecha).
- Es **la prueba visual** de que el asistente hizo el trabajo del paso 5, sin pedirle un dato nuevo al modelo.
- `✓/○` = aceptado/sugerido, reusando la convención de `lib/today.ts:46-50`. No introduce estados nuevos.
- Diferencial: Google Calendar muestra los bloques sueltos; aquí se leen como "esto es para el parcial del viernes".

### E · Carga y choques

```
┌ Carga de la semana ────────────────── M 520×300 ┐
│ lun  ▓▓            2.0 h                         │
│ mar  ▓▓▓▓▓         5.5 h   ⚠ 2 entregas          │
│ mié  ▓             1.0 h                         │
│ jue  ▓▓▓▓▓▓▓       7.0 h   ⚠ sobre capacidad     │
└──────────────────────────────────────────────────┘
```

- Suma `estimated_minutes` por día + duración de bloques; capacidad configurable (por defecto 6 h de trabajo académico, no 8). Marca dos o más vencimientos el mismo día.
- Asistente: `create_item` con `estimated_minutes` (`tools.ts:132`). Los bloques del asistente hoy van con `estimated_minutes: null` (`tools.ts:292`), así que la duración se toma de `ends_at - starts_at`.
- Diferencial: convierte "muchas fechas" en "esta semana no cabe"; eso no lo hace Notion sin fórmulas.

### F · Avance hacia una meta

```
┌ Supervisión ───────────────────────── S 300×220 ┐
│ 88 de 120 h                                       │
│ ███████████████░░░░░  73 %                        │
│ faltan 32 h · 8 sesiones                          │
└───────────────────────────────────────────────────┘
```

- Suma ítems con tag `meta:<id>` (minutos o conteo) contra una meta y fecha.
- Metas reales: horas de supervisión (psicología), horas del mes (enfermería), créditos de educación continua (medicina), créditos aprobados (estudiante), sesiones prepagadas (psicólogo).
- Hoy la meta debe ir en configuración de código o en el perfil (S con `HUECO`); hacerla editable es **M**.

---

## 3. Fichas por carrera

**Criterio de selección** (por qué estas 11 y no otras 12):
(a) los dos perfiles del video (abogado, estudiante de ing. de sistemas) — impacto directo;
(b) oficios donde una fecha perdida cuesta dinero, licencia o sanción (contaduría, medicina/enfermería, obra);
(c) oficios que el jurado reconoce de inmediato y con dolor evidente (docencia, psicología);
(d) dos perfiles "de oficio" que prueban amplitud y una caja visual distinta (ingeniería industrial, diseño/marketing).
Cada ficha asume los renderers de §2; no repito el boceto, solo la figura y el tamaño.

---

### 3.1 Abogado litigante — perfil del video

Dolor ya documentado: contar términos a mano (`PERFILES.md` §2.1). Ya tiene `due`, `calculator`, `detail`; no necesita más cajas para el paso 3.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Radar de términos** (A) | Una fila por proceso: próximo término, días, norma, días sin movimiento. Datos: ítems + proyectos | `compute_deadline` (existe) | M, tabla de 4–6 filas | Excel no descuenta hábiles ni vacancia; Notion no avisa | Motor actual + `rules/co/lawyer/terms.json` [C] | M · **no** (duplica `due`) |
| **Documentos con vigencia** (B) | Poderes, certificados de existencia, pólizas. Datos: ítems con tag | `create_item` con tag | S, 3–5 filas | Aviso con margen antes del trámite | Certificados con fecha de expedición `[P]` §7.15 | S · post |
| **Reloj del término** (detalle) | Cuenta atrás grande + días excluidos del ítem seleccionado | `compute_deadline` (existe) | S, 1 tarjeta | Hace obvio *por qué* vence ese día (L8.2) | `GET /api/calculations/:id` [C] | S · post (el panel de cálculo ya lo muestra) |
| **Honorarios y tiempo** | Horas por proceso y cuentas por cobrar. Requiere tarifa y cobros | `list_today` + cronómetro (no existe) | M | — | Sin norma; requiere entidad de tarifa | L · post |

*Nota de credibilidad:* los 7 casos de `rules/tests` siguen `pending-lawyer` (`cgp-business-days.json:11`). El guion puede decir "regla validada" solo cuando deje de estar pendiente.

---

### 3.2 Estudiante de ingeniería de sistemas — perfil del video (paso 5)

El perfil existe (`profiles.json:127-240`) con materias Cálculo II e Ingeniería de Software en el seed (`cli/src/seed.rs:33-41`). El paso 5 pide un plan de estudio en bloques.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Plan por bloques** (D) | Bloques de la semana agrupados por materia + cuenta atrás del parcial/entrega | `schedule_block` → `time_block` (existe) | M, 2 columnas | Google Calendar no dice "esto es para el parcial del viernes"; Notion no agenda solo | "Planificación hacia atrás" `IDEA.md` §8 | **S (3 h) · sí** |
| **Nota necesaria** (C) | Pregunta "¿cuánto necesito?" con pesos y notas; resuelve x y muestra la fórmula | Ninguna (formulario); a futuro, texto libre | S, formulario + resultado | Excel por materia se rompe al cambiar pesos; aquí se explica | Nota mínima configurable (cada universidad); fórmula mostrada (L8.2) | **S (2 h) · sí** |
| **Carga y choques** (E) | Minutos por día y alerta de dos entregas el mismo día | `create_item` con `estimated_minutes` | M, barras | Detecta el choque que el calendario no ve | Sin norma; capacidad configurable | S (3 h) · opcional |
| **Créditos / malla** (F) | Créditos aprobados vs. plan de estudios, prerrequisitos | Ninguna; requiere malla | M | — | Malla por créditos `[?]`; entidad nueva | M · post |
| **Horario semanal** | Clases recurrentes en rejilla | `create_item` no acepta `recurrence` (`tools.ts:169`) | M | — | — | M · post |

*Riesgo de demo:* el timeline del asistente mostrará "Creando la actuación" al crear la entrega del estudiante (`tools.ts:116`). Neutralizarlo es 10 min y alto impacto visual.

---

### 3.3 Ingeniero de sistemas / desarrollador — perfil ya existe como "apartado de agentes"

`PERFILES.md` §2.11 y §7.9 ya cubren agentes, sprints, incidentes, dependencias y certificados. No duplicar el apartado de agentes.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Certificados y dominios** (B) | Dominios, TLS, cuentas de servicio por vencer | `create_item` con fecha | S | Un dominio vencido tumba la demo; Excel no avisa | Sin norma; proveedor/registrador | S · post |
| **Incidentes** | Kanban filtrado por severidad (tag `sev:1..4`) + tiempo abierto | `create_item` con tags | M | — | Sin norma | S–M · post |
| **Costos de nube/API** | Presupuesto vs. gasto mensual | Ninguna; exige datos externos | M | — | APIs de facturación (roadmap) | M–L · post |
| **Dependencias vulnerables** | Versiones y CVEs | Ninguna | L | — | Escáner externo | L · post |

---

### 3.4 Contador público / asesor tributario — segundo perfil estratégico (no del video)

Dolor documentado: 30 clientes = 30 calendarios (`PERFILES.md` §2.2). Es el mejor argumento de "otro oficio, mismo motor", pero **hoy no es barato**: `Calendar` carga un solo calendario y una sola tabla (`calendar.rs:12,121`).

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Calendario por cliente** (A) | Obligaciones del año por cliente y dígito de NIT | `compute_deadline` + `create_item` | L, tabla por cliente | Un Excel por cliente; aquí una tabla y avisos | Calendario DIAN anual `[P]` (Decreto 2229/2023, 1625/2016) | **L** · post |
| **Cierre mensual** (E + checklist) | Pasos por cliente y semáforo de cierre | `create_item` con tag `cierre` | M | Notion: plantilla manual; aquí se instancia | Sin norma; checklist del despacho | S–M · post |
| **UVT y retención** (C) | UVT↔pesos y retención básica | Ninguna | S | Evita el error de usar la UVT del año pasado | UVT del año `[P]`; tabla de retención validada | M · post |
| **Cartera** | Honorarios por cobrar y antigüedad | — | M | — | Sin norma; entidad de montos | L · post |

*Condición para habilitar el perfil:* paquete de reglas con tabla validada y `available:true`. Antes, mostrarlo como "Próximamente" (H3) es lo honesto.

---

### 3.5 Medicina (médico independiente) — lado administrativo

Límite duro: **nada clínico** (`PERFILES.md` §2.5, §7.17). RIPS fuera de alcance y además cambió de norma en 2026 `[P]`.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Autorizaciones y certificados** (B) | Órdenes/autorizaciones y certificaciones por vencer | `create_item` con fecha | S | La autorización vencida obliga a repetir el trámite | La vigencia la fija la EPS/orden; Orbit solo avisa `[?]` | S · post |
| **Controles por paciente** (A) | Próximo control por paciente, sin diagnóstico | `schedule_reminder` / `compute_deadline` | M | — | "Control en 30 días" es práctica, no norma `[?]` | S–M · post |
| **Insumos y equipos** (M1/M5) | Stock y calibración | — | L | — | Res. 3100 de 2019 (habilitación) `[?]` | L · post |

Privacidad: nombres de pacientes no se leen en voz alta por defecto (L4.10); el módulo puede mostrarlos en pantalla, no dictarlos.

---

### 3.6 Enfermería

Dolor: turnos rotativos, certificaciones y horas del mes. Sin contenido clínico.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Turnos de la semana** | Rejilla de turnos (día/noche) por evento | `create_item:event` | M | Un calendario compartido no cuenta horas ni cambios | Ley 266 de 1996 / 911 de 2004 `[?]` (ética y ejercicio, no horarios) | M · post |
| **Horas del mes** (F) | Suma de turnos vs. meta | — | S | — | Meta laboral del servicio `[?]` | S · post (depende de turnos) |
| **Certificaciones** (B) | Curso obligatorio, RCP, habilitación | `create_item` | S | — | Res. 3100 de 2019 `[?]` | S · post |

---

### 3.7 Arquitectura / ingeniería civil / interventoría

Dolor: licencias, pólizas, cortes y bitácora (`PERFILES.md` §2.7, §7.4). Muy visual para el jurado.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Licencias y pólizas** (B) | Vencimiento y ventana de prórroga | `compute_deadline` en meses | S | La ventana de 30 días se pasa siempre | Prórroga dentro de los 30 días previos `[P]` (MinVivienda) | S · post |
| **Ensayos de cilindros** | Programa 7/14/28 días desde la fundida y avisa | `compute_deadline` (días calendario) | S | Nadie recuerda el día 28 | NSR-10 (Ley 400/1997, Decreto 926/2010) y NTC 673 `[?]` | M · post (requiere paquete de reglas seleccionable) |
| **Avance y cortes** | Programado vs. ejecutado, curva S | — | M | — | Sin norma; requiere línea base | M–L · post |
| **APU / presupuesto** (M4) | Precios unitarios y cantidades | — | L | — | Sin norma; entidad de precios | L · post |

---

### 3.8 Psicología / terapia

Dolor: sesiones recurrentes, pagos, documentación (`PERFILES.md` §2.6). Nada clínico.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Horas de supervisión** (F) | Horas acumuladas vs. meta del programa | — | S | Una hoja de cálculo que se pierde | Meta del programa, no de ley `[?]` | S · post |
| **Licencias de pruebas** (B) | Vigencia de test y materiales | `create_item` | S | — | Contrato del proveedor del test `[?]` | S · post |
| **Paquetes de sesiones** | Sesiones prepagadas y saldo | — | M | — | Sin norma; entidad de pagos | M–L · post |

Marco citado sin detalle: Ley 1090 de 2006 (deontología e historia clínica) `[?]`; Orbit no guarda notas clínicas.

---

### 3.9 Docencia (colegio o universidad)

Dolor: cierres, notas, asistencia, acudientes (`PERFILES.md` §2.4, §7.22).

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Cierre de periodo** (A + E) | Fechas de cierre por curso y pendientes por calificar | `create_item` | M | — | Cada colegio fija su calendario y SIEE: **Decreto 1290 de 2009** `[V]` | S · post |
| **Definitiva por curso** (C) | Pesos y notas → definitiva; "cuánto falta" | Ninguna | S | Excel por curso; aquí se explica y se comparte | Pesos definidos por el SIEE, nunca por Orbit `[V]` | S · post |
| **Planeación semanal** (D) | Bloques de preparación antes de cada clase | `schedule_block` | M | — | — | S–M · post |
| **Asistencia** | Lista por curso y sesión | — | L | — | Datos de menores: minimización y permiso `[?]` | L · post |

*Punto fino:* el Decreto 1290 da autonomía de evaluación a cada establecimiento; por eso el módulo **no trae** porcentajes por defecto, los pide.

---

### 3.10 Ingeniería industrial

Dolor: costos, OEE, inventario (`PERFILES.md` §7.1). `PERFILES.md` §10 propone justo esto como demo barata de 5 s; hoy el segundo perfil es sistemas, así que no entra al video.

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Calculadora de planta** (C) | OEE, punto de equilibrio, EOQ, takt time | Ninguna | M (2 columnas) | Excel: una hoja por fórmula y sin unidades | Fórmulas estándar, sin norma `[?]` | S por fórmula · post |
| **Indicadores** (F/M8) | KPI con meta y semáforo | — | M | — | Definición interna | M · post |
| **Inventario con reorden** (M1) | Lotes, consumo, punto de pedido | — | L | — | Sin norma; entidad nueva | L · post |
| **Mantenimiento por uso** (M5) | Plan por horas/ciclos | — | L | — | Manual del fabricante `[?]` | L · post |

---

### 3.11 Diseño gráfico / marketing / freelancer creativo

Dolor: cobrar, aprobaciones y licencias (`PERFILES.md` §2.9, §7.19–7.20).

| Módulo | Qué hace / datos | Acción del asistente | Caja | Diferencial | Reglas y fuentes | Esf. · ¿cabe? |
|---|---|---|---|---|---|---|
| **Calendario editorial** | Piezas por canal y estado (idea→publicada) | `create_item` + `due_date` | M | — | Sin norma; estado = columnas del espacio | S–M · post |
| **Licencias de fuentes/imágenes** (B) | Vigencia y alcance de uso | `create_item` | S | — | Contrato de licencia `[?]` | S · post |
| **Rondas de cambios** (F) | Cambios usados vs. incluidos | — | S | — | Contrato del encargo | M (dato nuevo) · post |
| **Cotizador** (C) | Horas × tarifa / precio por pieza | Ninguna | S | — | Sin norma | S · post |

---

## 4. Tabla resumen

Impacto en el video: **Alto** = se ve en un paso grabado y lo mejora; **Medio** = se ve en el catálogo o un cambio de perfil; **Bajo** = solo roadmap/portafolio.

| Carrera | Módulo | Renderer | Esf. | Impacto video | Cuándo |
|---|---|---|---|---|---|
| Abogado | Radar de términos | A | M | Medio (compite con `due`) | post |
| Abogado | Documentos con vigencia | B | S | Bajo | post |
| Abogado | Reloj del término | A-detalle | S | Bajo (ya en panel de cálculo) | post |
| Abogado | Honorarios y tiempo | — | L | Bajo | post |
| Estudiante sist. | **Plan por bloques** | D | **S** | **Alto (paso 5)** | **hoy, si hay hueco** |
| Estudiante sist. | **Nota necesaria** | C | **S** | **Alto (paso 5)** | **hoy, si hay hueco** |
| Estudiante sist. | Carga y choques | E | S | Medio | opcional |
| Estudiante sist. | Créditos / malla | F | M | Bajo | post |
| Estudiante sist. | Horario semanal | — | M | Bajo | post |
| Ing. sistemas pro | Certificados y dominios | B | S | Bajo | post |
| Ing. sistemas pro | Incidentes | — | S–M | Bajo | post |
| Ing. sistemas pro | Costos de nube | — | M–L | Bajo | post |
| Ing. sistemas pro | Dependencias vulnerables | — | L | Bajo | post |
| Contaduría | Calendario por cliente | A + motor | L | Medio (solo si se habla) | post |
| Contaduría | Cierre mensual | E | S–M | Bajo | post |
| Contaduría | UVT / retención | C | M | Bajo | post |
| Contaduría | Cartera | — | L | Bajo | post |
| Medicina | Autorizaciones y certificados | B | S | Bajo (catálogo) | post |
| Medicina | Controles por paciente | A | S–M | Bajo | post |
| Medicina | Insumos y equipos | — | L | Bajo | post |
| Enfermería | Turnos | — | M | Bajo | post |
| Enfermería | Horas del mes | F | S | Bajo | post |
| Enfermería | Certificaciones | B | S | Bajo | post |
| Civil / arq. | Licencias y pólizas | B | S | Bajo | post |
| Civil / arq. | Ensayos de cilindros | Motor + regla | M | Bajo (pero gran demo futura) | post |
| Civil / arq. | Avance y cortes | — | M–L | Bajo | post |
| Civil / arq. | APU | — | L | Bajo | post |
| Psicología | Horas de supervisión | F | S | Bajo | post |
| Psicología | Licencias de pruebas | B | S | Bajo | post |
| Psicología | Paquetes de sesiones | — | M–L | Bajo | post |
| Docencia | Cierre de periodo | A | S | Bajo | post |
| Docencia | Definitiva por curso | C | S | Bajo | post |
| Docencia | Planeación semanal | D | S–M | Bajo | post |
| Docencia | Asistencia | — | L | Bajo | post |
| Ing. industrial | Calculadora de planta | C | S | Bajo | post |
| Ing. industrial | Indicadores | F | M | Bajo | post |
| Ing. industrial | Inventario con reorden | — | L | Bajo | post |
| Ing. industrial | Mantenimiento por uso | — | L | Bajo | post |
| Diseño / marketing | Calendario editorial | — | S–M | Bajo | post |
| Diseño / marketing | Licencias | B | S | Bajo | post |
| Diseño / marketing | Rondas de cambios | F | M | Bajo | post |
| Diseño / marketing | Cotizador | C | S | Bajo | post |

---

## 5. Recomendación

### 5.1 Regla de oro

Con el jurado a menos de 24 h y los pasos 3/4/5 aún 🔴 (`DEMO.md`), **el mejor módulo es el que no se construye**. Orden:
1. Verdes los pasos 3, 4 y 5 sobre `main`.
2. Congelar.
3. Solo entonces, si el líder acepta el riesgo de tocar el tablero del estudiante, los dos `S` de abajo.

### 5.2 Los 3–5 con mejor impacto/esfuerzo

| # | Qué | Por qué | Esf. | Dueño probable | Criterio de aceptación |
|---|---|---|---|---|---|
| 1 | **Neutralizar la etiqueta "Creando la actuación"** en `tools.ts:116` (y revisar `find_project`/`compute_deadline`) | El paso 5 muestra el timeline del asistente en el perfil estudiante; una palabra de abogado rompe "otro oficio, otra app" | S (~10 min) | builder-conexiones | El timeline dice "Registrando el elemento" o el sustantivo del perfil; prueba de `loop.test.mjs` sigue verde |
| 2 | **Plan por bloques** (D) en el tablero del estudiante | Convierte los bloques del `schedule_block` en la prueba visible del paso 5; sin dato nuevo ni core | S (~3 h) | builder-app | Tras el paso 5, la caja lista bloques por materia con cuenta atrás; vacío → estado vacío claro; sin desbordar a 1280 |
| 3 | **Nota necesaria** (C) en catálogo + tablero del estudiante | El jurado lo entiende sin explicación y es dolor real de estudiante | S (~2 h) | builder-app | 2.6/70 % + final 30 % → 3.9; muestra fórmula; casos "ya pasaste" e "imposible"; sin `eval` |
| 4 | (Opcional) **Carga y choques** (E) | Refuerza "sin choques" del paso 5 | S (~3 h) | builder-app | Dos entregas el mismo día se marcan; barras por día; sin minutos inventados |
| 5 | (Solo decisión del líder) **Contador/Médica como "Próximamente"** en el onboarding | El guion del paso 2 pide verlos "de pasada"; hoy están ocultos (`Onboarding.tsx:9-10` vs `DEMO.md:27`) | S (~30 min), pero **contradice lo aprobado en T20** | builder-app o líder cambia el guion | Tarjetas deshabilitadas con "Próximamente" (H3), sin poder elegirlas; o `DEMO.md` deja de pedirlas |

**No hacer ahora (y decirlo en el video como roadmap):** radar de términos, calendario DIAN, medicina, inventario, cualquier entidad nueva, cualquier cambio en `crates/core`.

### 5.3 Qué perfiles añadir al catálogo y qué llevan en `profiles.json`

**Hoy:** no habilitar ninguno. Un perfil `available:true` con `space_ids: []` produce un tablero sin espacios (`apply_profile` no crea nada; `mainSpace` devuelve `undefined` y el kanban queda sin espacio). Eso es peor que "Próximamente".

**Contador (cuando exista el paquete DIAN).** Parche mínimo sobre `crates/store/data/profiles.json`:

```json
{
  "profile": {
    "id": "profile:accountant",
    "kind": "accountant",
    "name": "Contador público",
    "space_ids": ["space:clientes", "space:obligaciones", "space:cierres"],
    "vocabulary": { "project": "cliente", "item": "obligación", "event": "vencimiento" },
    "pre_actions": [
      { "id": "pre:client", "label": "Nuevo cliente", "action": "create_item:project", "conversational": true },
      { "id": "pre:filed", "label": "Marcar presentada", "action": "create_item:task", "conversational": false },
      { "id": "pre:docs", "label": "Pedir documentos", "action": "create_item:task", "conversational": true }
    ],
    "rule_ids": ["dian-iva-bimestral", "dian-retencion-mensual", "dian-renta-anual"],
    "default_view": "today",
    "available": true
  },
  "spaces": ["… mismos tres espacios con columnas Pendiente/En curso/Hecho …"]
}
```

Requisitos antes de habilitarlo: (a) motor multi-calendario, (b) tabla DIAN del año con fuente y fecha, (c) casos de prueba validados por un contador (L5.1), (d) pre-acción "Nuevo cliente" que pida NIT y tipo (hoy no existe ese formulario).

**Médica.** Dejar `kind: "custom"` y `available:false`. Nombre "Médica" ya coincide con "soy médica" (`trade.ts:22-32`). Si se quiere `kind: "doctor"`, hay que tocar `ProfileKind` (`core/profile.rs:13-20`), regenerar TS y decidir su tablero: es cambio de core y contrato. Añadir `space_ids/pacientes`, `citas`, `administración` y pre-acciones (`Nueva cita`, `Programar control`, `Autorización EPS`) cuando exista el paquete; sin él, solo "Próximamente".

**Todos los demás oficios** (arquitecto, docente, psicóloga, enfermera, ingeniero industrial, diseñador): no necesitan variante de `kind` si aceptan el tablero genérico; necesitan `name`, `vocabulary`, `pre_actions`, `spaces` y `rule_ids`. El cuello real no es `profiles.json`, es el paquete de reglas y el renderer correspondiente.

### 5.4 La deuda que sí importa (post-video)

`docs/IDEA.md` §7.2 dice que el perfil **trae** módulos; hoy los trae el código por `kind` (`layouts.ts:66-83`). Con dos perfiles no se nota; con 23, sí. Propuesta para después del video (contrato nuevo → líder; **no** tocarlo antes):

- `Profile` gana `default_modules: Vec<String>` (serde `default`, vacío = tablero actual). Aditivo, no rompe nada.
- `layouts.defaultBoard` prefiere `profile.default_modules` y cae al tablero por `kind`.
- Cada paquete de oficio lleva sus cajas en `profiles.json`; el catálogo deja de ser código.
- Esfuerzo **M** (core + tipos + app + seed + pruebas). Impacto: responde a la pregunta del jurado "¿cómo escalan a 23 carreras?" con una frase verdadera.

### 5.5 Riesgos y verificaciones que pediría a QA

- **Layout guardado:** añadir un panel al tablero por defecto no se ve si `localStorage` tiene layout del perfil (`layouts.ts:93`). Antes de grabar: "Restablecer" o perfil nuevo.
- **H4/H3:** un módulo con datos de ejemplo debe venir del seed, no de constantes en el componente. Nada de "pacientes demo" hardcodeados.
- **L8.2:** toda caja que calcule una fecha o un número muestra norma/fórmula y entradas.
- **L8.4:** a 1280 px, `M` con dos columnas no debe desbordar; `L` no cabe en la mitad del tablero.
- **L5.1:** ninguna regla nueva sin caso validado. Los actuales están `pending-lawyer`; no empeorar.
- **Motor único:** si el video dice "sirve para contadores", que sea futuro ("así funcionará"), no presente. La prueba está en `calendar.rs:12`.

---

## 6. Si el líder quiere una sola frase para el video

> "Cada oficio trae sus cajas: al abogado le trae los términos y los documentos que vencen; al estudiante, el plan de estudio y la nota que necesita. Es el mismo motor, con el paquete de cada profesión."

Es verdad con lo construido + los dos módulos `S`, y deja el resto como roadmap sin mentir.

---

## 7. Resumen de 10 líneas (para el brief)

1. Revisé IDEA §7.2/§23, PERFILES Parte 2, el tablero real y el motor de reglas: hay material para 23 carreras, pero el tablero solo soporta dos tableros fijos.
2. La forma barata de escalar son 6 renderers (radar, vigencia, calculadora, plan por bloques, carga, contador) con paquete de datos por oficio.
3. Lo único que cabe hoy y mejora el video: **Plan por bloques** (S, 3 h) y **Nota necesaria** (S, 2 h) para el estudiante del paso 5.
4. Antes, un arreglo de 10 minutos: el timeline del asistente dice "Creando la actuación" en el perfil estudiante.
5. No construir el radar de términos: duplica "Vence pronto" y pone en riesgo el paso 3.
6. No construir el calendario DIAN: el motor carga un solo calendario y una sola tabla (`calendar.rs:12,121`); es L, no JSON.
7. `profiles.json` ya tiene Contador y Médica, pero sin espacios ni reglas: habilitarlos deja un tablero vacío. Mejor "Próximamente" (H3).
8. El onboarding oculta esos dos oficios y el guion del paso 2 los pide: decidir guion o tarjetas deshabilitadas.
9. Los módulos de todas las demás carreras están especificados con datos, acción del asistente, caja, diferencial, normas y esfuerzo; casi todos son post.
10. Deuda estructural: `Profile.default_modules` (M, post-video). Sin eso, "el perfil trae sus cajas" sigue siendo código, no datos.

---

## 8. Fuentes

**Del repositorio (usadas como fuente primaria de reglas y dolores):**
- `docs/IDEA.md` §6–§12, §16, §21–§23; `docs/PERFILES.md` Parte 1 §2 y Parte 2 §6–§10 (con su lista de fuentes del 3 dic 2026).
- `docs/PERFILES.md` §9: DIAN (Decreto 2229 de 2023, Decreto 1625 de 2016), RIPS (Res. 2275 de 2023, derogada por Res. 948 de 2026), prórroga de licencias (concepto MinVivienda), SECOP II, SGA (Decreto 1496 de 2018), BPM (Res. 2674 de 2013), reglamento eléctrico (Res. 40117 de 2024, 40284 de 2026), BPA (Res. ICA 30021 de 2017, 75487 de 2020), TRM (Superfinanciera / datos.gov.co).
- Código citado por archivo y línea en §1 y en cada ficha.

**Verificado en esta sesión:**
- `[V]` **Decreto 1290 de 2009** — reglamenta la evaluación del aprendizaje y promoción en básica y media; cada establecimiento define su SIEE. Función Pública, Gestor Normativo; también en el portal del Ministerio de Educación. (Bing mostró ambos resultados; no pude abrir la página completa por falta de búsqueda web.)

**Conocimiento propio sin verificar hoy (`[?]`) — validar antes de publicar una regla:**
- Ley 1090 de 2006 (deontología del psicólogo; historia clínica), Ley 266 de 1996 y Ley 911 de 2004 (enfermería), Resolución 1995 de 1999 (historia clínica) y Resolución 3100 de 2019 (habilitación de servicios de salud), NSR-10 (Ley 400 de 1997 / Decreto 926 de 2010) y NTC 673, Resolución 40117 de 2024 y 40284 de 2026 (reglamento eléctrico, ya citadas en PERFILES), NTC/ISO de OEE y EOQ.
- Prácticas sin norma (control a 30 días, ventana de prórroga, metas de supervisión, turnos): son configuración del oficio, no ley.

**Límite explícito:** sin búsqueda web no verifiqué cifras, tasas ni valores (UVT, interés moratorio, TRM). Cualquier módulo que las use debe cargarlas como **dato con fuente y fecha** (`PERFILES.md` §9) y avisar si están vencidas.

---

## 9. Addendum de vigencia (11 dic, ~12:15) — releído tras el reinicio

El cuerpo del documento es de cuando los pasos 3/4/5 estaban 🔴. Mientras lo escribía, el equipo fusionó cosas que cambian parte de la §5. Lo verifico en `main` para que nadie actúe sobre una recomendación ya resuelta. No reescribo el cuerpo: lo anoto aquí.

1. **§5.2 #5 (Contador/Médica como «Próximamente») — OBSOLETO.** T26a (#30) los habilitó de verdad: `profiles.json:259` y `:360` con `available: true`, tres espacios cada uno y seed ficticio. El onboarding filtra por `available` (`Onboarding.tsx:10`), así que ya aparecen como elegibles y «soy contador» / «soy médica» arman su tablero. La duda brief↔guion del paso 2 quedó cerrada por la vía de construirlos, no de ocultarlos.
2. **Renderer A (radar por entidad) y B (documentos con vigencia) — parcialmente cubiertos por T26 (#27).** El catálogo real ya tiene `Ficha 360`, `Semáforo`, `Semana académica`, `Matriz de obligaciones` y `Calculadora de oficio` (`sections.ts:71`). Cubren «qué vence y de quién es» por cliente/paciente/materia, pero **no** la agrupación por proceso con «días sin movimiento» ni la renovación de documentos; esa parte sigue como post.
3. **§5.2 #2 (Plan por bloques) — matiz.** La caja `Plan del día` ya existía (`modules.tsx:56`) desde antes de este informe; lo que faltaba y llega con T36 (`plan_blocks`, PR #40, aún abierto al escribir esto) es que el **asistente** reparta los bloques. La caja no hay que crearla; hay que mostrar lo que la herramienta produzca.
4. **§5.2 #1 (etiqueta «Creando la actuación») — SIGUE ABIERTO** en `main`: `apps/desktop/src/assistant/tools.ts:127`. Es el arreglo de 10 minutos con mejor relación impacto/esfuerzo del documento, y sigue siendo el primero de la lista.
5. **Nota necesaria (nota mínima de aprobación)** — no existía al escribir esto; `tradecalc` es otra cosa (OEE, caída de tensión, dosificación). **Superado el 12 dic: `required-grade` ya está construida** (ver §10.1).

*Sin datos personales. Sin claves. Sin envíos. Este documento no cambia el producto: propone.*

---

## 10. Actualización 12 dic — módulos que solo tienen sentido en su oficio

> **Por qué existe esta sección.** El cuerpo de arriba (11 dic) clasifica por *renderers* (radar, vigencia, calculadora…). La persona dijo que eso **no basta** (D64, brief R2): quiere módulos **propios del oficio**, no una caja genérica con otro nombre. R2 ya cubrió menú y 8 perfiles; aquí no repito menú. Aquí queda: (a) qué de lo propuesto ya se construyó, (b) un test para saber si un módulo es de oficio o genérico, (c) los módulos que siguen faltando en las carreras que R2 no tocó, (d) orden de construcción y el `profiles.json` de los 3 perfiles siguientes.
>
> **Límite de fuentes:** la búsqueda web volvió a fallar (`websearch` HTTP 402; `webfetch` con error de transporte). Las normas nuevas van marcadas `[?]` y **no se presentan como verificadas**. `[P]` = ya citado en `docs/PERFILES.md`; `[V]` = verificado el 11 dic (Decreto 1290 de 2009).

### 10.1 Reconciliación con el código (12 dic)

El catálogo real tiene 27 módulos (`apps/desktop/src/board/sections.ts:40-69`). Estos son los que ya existen; **no hay que volver a proponerlos**:

| Propuesto en R1 | Estado real hoy | Módulo en la app |
|---|---|---|
| Radar de términos | **Existe** (agrupado por proceso, con "Ver cálculo") | `judicial-terms` |
| Ficha del proceso | **Existe** | `case-file` |
| Audiencias y preparación | **Existe** (checklist de dependencias) | `hearing-prep` |
| Plan por bloques | **Existe** | `study-blocks` |
| Carga y choques | **Existe** (minutos, choques, entregas) | `study-load` |
| Nota necesaria | **Existe** | `required-grade` |
| Calendario DIAN | **Existe** (tabla 2026 embebida, con aviso de validación) | `dian-calendar` |
| Semáforo por cliente | **Existe** | `client-status` |
| Controles por paciente | **Parcial**: agenda + recordatorio 15 min + seguimiento | `control-agenda`, `patient-followup` |
| Semáforo / Ficha 360 / Semana / Matriz | **Existen** (T26) | `semaphore`, `entity`, `week`, `matrix` |
| Calculadora de oficio | **Existe** con 3 fórmulas (OEE, caída de tensión, dosis por peso) | `tradecalc` |

**Sigue sin construirse:** documentos con vigencia (B), autorizaciones EPS, cierre mensual del contador, UVT/retención, turnos de enfermería, ensayos de cilindros, prórroga de licencia, paquetes de sesiones, cierre de periodo docente, costeo industrial, calendario editorial, incidentes, certificados TLS/dominios, malla/prerrequisitos.

**Hallazgo que sigue abierto y es el arreglo más barato del informe:** el timeline del asistente dice **"Creando la actuación"** en todos los perfiles (`apps/desktop/src/assistant/tools.ts:131`). En el perfil estudiante o médica se lee mal. Cambiar la etiqueta a un sustantivo neutro o al vocabulario del perfil: **S, ~15 min**. No lo toqué (soy investigador).

### 10.2 El test de los 4 tiros (para no llamar "de oficio" a lo genérico)

Un módulo es **propio del oficio** solo si responde sí a 1–3 y **no** a 4:

1. **Dato propio:** usa un dato que solo existe en esa profesión (NIT y dígito, término y tipo de providencia, cilindro y edad de ensayo, turno y jornada, rúbrica y peso, autorización y EPS, UVT, periodo de carencia).
2. **Regla o fórmula propia:** aplica una norma, una fórmula técnica o una convención del gremio, y puede mostrar de dónde sale.
3. **Reemplaza un artefacto:** sustituye un Excel, un cuaderno, una hoja de cálculo o una llamada que hoy se hace a mano.
4. **Renombrable:** si al cambiarle el nombre sigue sirviendo en otra carrera sin tocar su lógica, es un renderer genérico. Está bien tenerlo, pero **no cuenta** como "Orbit se siente hecho para ese oficio".

Aplicado a lo ya construido: `judicial-terms` pasa el test (tipo de providencia, días hábiles, vacancia). `semaphore` no (es "lo que vence, por proyecto"). `matrix` tampoco (es una tabla de meses). `dian-calendar` sí (NIT, periodicidad, tabla anual). `control-agenda` a medias: agenda genérica + recordatorio; le falta la autorización EPS, que es el dato propio.

### 10.3 Los que faltan y sí son de oficio

Formato: módulo · dato propio · regla/fórmula · cómo lo alimenta el asistente · caja · esfuerzo. Todos usan `items`/`projects` + `tags` o una tabla JSON; **ninguno pide entidad nueva** salvo donde se dice.

#### Derecho (abogado litigante)

| Módulo | Dato propio | Regla / fórmula | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Liquidación de crédito** | Capital, fecha de corte, abonos, tasa moratoria del periodo | Interés moratorio = capital × tasa × días / 360; indexación con IPC. Cada periodo con su tasa y fuente; el resultado muestra la fórmula y los periodos | Hoy **ninguna**: no hay herramienta de cálculo monetario. El asistente puede crear la nota con el resultado dictado, no calcularlo | L (tabla de periodos + total) | **M** |
| **Cuantía y competencia** | Pretensiones, cuantía, SMLMV del año | Suma de pretensiones; mínima / menor / mayor cuantía; única instancia para mínima. Umbrales en tabla con año y fuente | Ninguna; formulario (2–3 campos) | S (resultado + "por qué") | **S** |
| **Bitácora de notificación** | Fecha, canal (estado, mensaje de datos, personal), providencia | La fecha de notificación es el **inicio** del término; cada canal tiene su regla. Enlaza al cálculo del motor | *"Me notificaron por estado ayer"* → `create_item` con la fecha y `compute_deadline` | M (lista por proceso) | **S/M** |

**Por qué no es genérico:** los umbrales de cuantía y las tasas de mora no existen fuera de derecho; y la notificación por estado es el dato que hoy obliga al abogado a abrir otra pestaña.
**Fuentes:** interés moratorio 1,5 × interés bancario corriente (art. 884 C.Co.) y certificación de la Superfinanciera `[?]`; cuantía arts. 17 y 25 del CGP `[?]`; notificación por estado y por mensaje de datos, Ley 2213 de 2022 `[P]`.
**Riesgo:** una tasa mal cargada produce una liquidación falsa. La tabla va como dato con fuente, fecha y aviso; no se publica sin revisión de un abogado (L5.1).

#### Contaduría pública

| Módulo | Dato propio | Regla / fórmula | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Cierre mensual por cliente** | Cliente, mes, documentos recibidos, pasos del cierre | Checklist instanciado por cliente y mes; % de avance; bloqueo si falta un documento | *"Crea el cierre de noviembre para mis clientes"* → hoy exige una llamada por cliente; lote = **M** | M (tabla cliente × estado) | **S/M** |
| **UVT y retención** | UVT del año, concepto, base, tarifa | UVT ↔ COP; retención básica; sanción mínima. Tabla del año con fuente | Ninguna; formulario | S | **M** |
| **Conciliaciones pendientes** | Cliente, cuenta, fecha del extracto | Lista de conciliaciones abiertas por antigüedad; aviso a X días | `create_item` con tag `conciliacion` | S | **S** |

**Por qué no es genérico:** el cierre y la UVT son obligaciones del estatuto tributario, no tareas de proyecto.
**No hacer:** cartera con montos. No hay campo de dinero (`packages/shared/types/Item.ts`): exigiría entidad + migración + sync (**L**).

#### Medicina (lado administrativo, nada clínico)

| Módulo | Dato propio | Regla / práctica | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Autorizaciones EPS** | Entidad, número de autorización, fecha de emisión, vigencia, estado | La autorización vence y hay que repetir el trámite; aviso con margen. **Sin diagnóstico ni procedimiento clínico**: solo "autorización", número y fechas | *"La autorización de la señora X vence el 20"* → `create_item` con tag `autorizacion` | S (3–5 filas) | **S** |
| **Certificaciones y educación continua** | Curso, créditos, entidad, vencimiento | Vigencia de cursos obligatorios y certificaciones; créditos acumulados vs. meta | `create_item` con fecha | S | **S** |
| **Controles administrativos** | Paciente (iniciales), próxima cita, autorización asociada | "Control en 30 días" es práctica, no norma; configurable | `schedule_reminder` + `compute_deadline` | M | **S/M** |

**Límite duro:** Orbit no guarda historia clínica ni RIPS (`PERFILES.md` §2.5). La autorización se guarda como documento administrativo, no como dato de salud.
**Ojo con una contradicción existente:** `tradecalc` ya incluye "dosificación por peso" (`apps/desktop/src/data/trade-formulas.json`), que es apoyo clínico aritmético aunque no guarde datos. Para sostener "nada clínico", esa fórmula se oculta en perfiles de salud o el perfil dice explícitamente que es una calculadora de apoyo y no reemplaza la ficha del medicamento. Decisión del líder, no mía.
**Fuente:** habilitación de servicios, Res. 3100 de 2019 `[?]`; RIPS cambió en 2026 (Res. 948 de 2026, ya citada `[P]`) → fuera de alcance.

#### Enfermería

| Módulo | Dato propio | Regla / práctica | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Turnos de la semana** | Turno (día/noche), servicio, cambio de turno | Rejilla semanal; horas por turno; descanso entre turnos y tope de jornada como **configuración**, no como ley inventada | *"Cambio mi turno del jueves"* → `create_item:event` con tag `turno` | M (rejilla 7 × 3) | **M** |
| **Horas del mes** | Turnos registrados vs. jornada del contrato | Suma de horas; alerta si pasa el tope. Jornada de 42 h desde jul-2026 (Ley 2101 de 2021) `[?]` | Ninguna; deriva de turnos | S | **S** |
| **Certificaciones** | RCP/BLS, curso, vigencia | Aviso con margen antes del vencimiento | `create_item` | S | **S** |

Boceto del primero:

```
┌ Turnos · semana del 14 ─────────────── M 520×340 ┐
│        lun   mar   mié   jue   vie   sáb   dom   │
│ Día     —     —    ⬛     —    ⬛     —     —    │
│ Noche   ⬛    ⬛    —     ⬛    —     —     ⬛    │
│ 40 h programadas · tope 42 h · 2 cambios         │
└──────────────────────────────────────────────────┘
```

**Por qué no es genérico:** la rejilla de turnos, el conteo de horas y los cambios son el trabajo real de enfermería; un calendario normal no los cuenta.

#### Arquitectura / ingeniería civil

| Módulo | Dato propio | Regla / fórmula | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Ensayos de cilindros** | Fecha de fundida, edad de ensayo, f'c, resultado | Programa 7 / 14 / 28 días; aviso del ensayo que toca; compara resultado vs. f'c. Al registrar la fundida se crean los 3 hitos | *"Se fundió la placa del piso 3 hoy"* → `create_item` de la fundida + `compute_deadline` en días calendario | M (lista + cuenta atrás) | **S/M** |
| **Prórroga de licencia y pólizas** | Licencia, fecha de vencimiento, estado de la obra | La prórroga se pide dentro de los 30 días previos y certificando que la obra empezó; aviso al abrir la ventana | `compute_deadline` en meses/días | S | **S** |
| **Cortes de obra** | Programado vs. ejecutado, periodo | % de avance por corte; curva S simple. Requiere línea base | `create_item` de corte y avance | M | **M** |

**Fuentes:** NSR-10 (Ley 400 de 1997 / Decreto 926 de 2010) y NTC 673 para ensayos `[?]`; prórroga de licencias urbanísticas, concepto MinVivienda (ya citado `[P]`).
**No hacer:** APU con precios de mercado. Sin entidad de precios es **L** y el jurado no lo distingue en 2 minutos.

#### Psicología / terapia

| Módulo | Dato propio | Regla / práctica | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Paquetes de sesiones** | Paquete (4/8/10), sesiones usadas, vigencia | Saldo de sesiones; aviso cuando quedan 1–2 o vence el paquete | `create_item` de sesión con tag `paquete:<id>` | S | **S** |
| **Inasistencias** | Sesión, cancelada por el consultante, aviso | Contador de inasistencias; política del consultorio (cobrar / reagendar) como configuración | `create_item` + cambio de estado | S | **S** |
| **Horas de supervisión** | Sesión de supervisión, horas, supervisor | Horas acumuladas vs. meta del programa de formación | Ninguna; deriva de sesiones | S | **S** |

**Límite:** nada de notas clínicas ni evolución (Ley 1090 de 2006 `[?]`). El paquete es administrativo, no clínico.

#### Docencia

| Módulo | Dato propio | Regla / práctica | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Cierre de periodo** | Curso, periodo, actividades por calificar | Fecha de cierre por curso; cuenta actividades sin nota; aviso antes del cierre | `create_item` con tag `calificar:<curso>` | M | **S/M** |
| **Definitiva por curso** | Pesos del SIEE, notas por estudiante | Definitiva = suma ponderada; "cuánto falta". Cada colegio define sus pesos: el módulo **no trae** porcentajes por defecto | Ninguna; formulario | S | **S** |
| **Riesgo académico** | Estudiante, nota acumulada, umbral | Lista de estudiantes por debajo del mínimo. Requiere lista de estudiantes (dato de menores): **L** y con permiso | — | M | **L** |

**Fuente:** Decreto 1290 de 2009 da autonomía de evaluación a cada establecimiento `[V]`; por eso los pesos se piden, nunca se asumen.

#### Ingeniería industrial

| Módulo | Dato propio | Regla / fórmula | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Costeo por producto** | BOM, precio de materia prima, volumen | Costo unitario, margen, punto de equilibrio. Precios como dato con fecha | Ninguna; formulario | M | **M** |
| **Reorden y ABC** | Consumo, lead time, stock | Punto de reorden, stock de seguridad, EOQ, clasificación ABC | — | M | **M** |
| **Acciones 5S / Kaizen** | Hallazgo, responsable, fecha, estado | Seguimiento de acciones con vencimiento | `create_item` con tag `5s` | S | **S** |

OEE ya está en `tradecalc`; **no duplicarlo**.

#### Diseño y marketing

| Módulo | Dato propio | Regla / práctica | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Rondas de cambios** | Encargo, rondas incluidas, rondas usadas | Contador por entregable; aviso al agotar la ronda | `create_item` con tag `ronda` | S | **S** |
| **Licencias de fuentes e imágenes** | Recurso, alcance de uso, vencimiento | Aviso antes de vencer; sin licencia no se publica | `create_item` | S | **S** |
| **Calendario editorial** | Canal, pieza, estado (idea → borrador → revisión → publicada) | Fechas por canal; aviso de pieza sin aprobar. Usa las columnas del espacio, no una entidad nueva | `create_item` con `due_date` | M | **S/M** |

#### Ingeniería de sistemas / desarrollador (profesional)

| Módulo | Dato propio | Regla / práctica | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Incidentes** | Severidad, servicio, inicio, cierre | Tiempo abierto y MTTR por severidad; reincidencia por servicio | `create_item` con tag `sev:1..4` | M | **S/M** |
| **Certificados y dominios** | Dominio, TLS, cuenta de servicio, vencimiento | Aviso 30/7 días; un dominio vencido tumba la demo | `create_item` con fecha | S | **S** |
| **Costos de nube** | Servicio, entorno, gasto del mes, presupuesto | Gasto vs. presupuesto; alerta al pasar el umbral. Sin integración: carga manual | — | M | **M/L** |

**No hacer:** CVEs y dependencias. Exige escáner externo (**L**). El perfil "estudiante de ingeniería de sistemas" ya tiene `study-load`, `study-blocks` y `required-grade`; el profesional necesita **otro** perfil (hoy no existe: `profiles.json` solo tiene el de materias).

#### Finanzas / economía (analista)

| Módulo | Dato propio | Regla / fórmula | Asistente | Caja | Esf. |
|---|---|---|---|---|---|
| **Panel de variables** | TRM, IBR, IPC, tasa de política, fuente y fecha | Serie con umbral y aviso; si el dato está viejo, se marca | — | M | **M** |
| **Valoración** | Flujos, tasa, periodo | VPN, TIR, amortización, conversión efectiva ↔ nominal | Ninguna; formulario | S | **S** |
| **Calendario de publicaciones** | DANE, BanRep, informes | Fechas de publicación que la persona sigue | `create_item` con fecha | S | **S** |

**Fuente:** TRM de la Superfinanciera / datos.gov.co (ya citada `[P]`). Las fechas de publicación no son ley: se cargan como dato `[?]`.

### 10.4 Orden recomendado (impacto / esfuerzo)

**Antes de grabar: cero módulos nuevos.** El documento original ya decía que el mejor módulo es el que no se construye; sigue vigente. Lo único permitido es el arreglo de 15 min de la etiqueta "Creando la actuación", si el líder lo aprueba.

**Después de la demo, en este orden:**

| # | Módulo | Carrera | Esf. | Por qué primero |
|---|---|---|---|---|
| 1 | **Autorizaciones EPS** | medicina | S | Reusa el patrón de vencimientos; dolor real; no hay dato clínico; perfil Médica ya existe y está habilitado |
| 2 | **Ensayos de cilindros** | arquitectura | S/M | Alimenta el motor desde una fecha de fundida; muy visual; nadie lo tiene en una app de productividad |
| 3 | **Liquidación de crédito** | derecho | M | Es lo que más tiempo ahorra al abogado, pero exige tabla de tasas validada: no antes de tener un abogado que la revise |
| 4 | **Cierre mensual** | contaduría | S/M | Se repite cada mes, que es lo que hace valioso un módulo; hoy el contador ya tiene calendario DIAN |
| 5 | **Turnos e horas** | enfermería | M | Oficio totalmente ausente del catálogo; la rejilla y el tope de jornada son un demo propio |

**Descartar por ahora:** malla/prerrequisitos (M, poco video), cartera y costos con dinero (L, sin campo de montos), APU (L), riesgo académico (L, datos de menores), CVEs (L), RIPS (regulatorio y clínico).

### 10.5 Próximos perfiles en `profiles.json`

Tres perfiles nuevos, con `kind: "custom"` (no tocar `ProfileKind`; el perfil Médica ya usa ese atajo) y `available: false` hasta que existan sus espacios, su seed y sus módulos. El wrapper es el de siempre: `profile`, `trade_modules`, `default_menu`, `spaces`. **`trade_modules` y `default_menu` van fuera de `profile`** (así los lee `trade-catalog.ts`).

```json
[
  {
    "profile": {
      "id": "profile:architect",
      "kind": "custom",
      "name": "Arquitecta",
      "space_ids": ["space:obras", "space:cortes", "space:documentos-obra"],
      "vocabulary": { "project": "obra", "item": "actividad", "event": "comité" },
      "pre_actions": [
        { "id": "pre:pour", "label": "Registrar fundida", "action": "create_item:event", "conversational": true },
        { "id": "pre:cut", "label": "Nuevo corte", "action": "create_item:task", "conversational": true }
      ],
      "rule_ids": [],
      "default_view": "today",
      "available": false
    },
    "trade_modules": ["ensayos", "prorroga"],
    "default_menu": ["today", "space:space:obras", "space:space:cortes", "calendar"],
    "spaces": ["… tres espacios con columnas Pendiente / En curso / Hecho …"]
  },
  {
    "profile": {
      "id": "profile:nurse",
      "kind": "custom",
      "name": "Enfermera",
      "space_ids": ["space:turnos", "space:certificaciones"],
      "vocabulary": { "project": "servicio", "item": "turno", "event": "turno" },
      "pre_actions": [
        { "id": "pre:shift", "label": "Nuevo turno", "action": "create_item:event", "conversational": true },
        { "id": "pre:swap", "label": "Cambiar turno", "action": "create_item:event", "conversational": false }
      ],
      "rule_ids": [],
      "default_view": "today",
      "available": false
    },
    "trade_modules": ["turnos", "horas-turno", "certificaciones"],
    "default_menu": ["today", "space:space:turnos", "calendar"],
    "spaces": ["… dos espacios …"]
  },
  {
    "profile": {
      "id": "profile:psychologist",
      "kind": "custom",
      "name": "Psicóloga",
      "space_ids": ["space:consultantes", "space:sesiones", "space:paquetes"],
      "vocabulary": { "project": "consultante", "item": "sesión", "event": "sesión" },
      "pre_actions": [
        { "id": "pre:session", "label": "Nueva sesión", "action": "create_item:event", "conversational": true },
        { "id": "pre:package", "label": "Nuevo paquete", "action": "create_item:task", "conversational": false }
      ],
      "rule_ids": [],
      "default_view": "today",
      "available": false
    },
    "trade_modules": ["paquetes", "inasistencias", "supervision"],
    "default_menu": ["today", "space:space:consultantes", "space:space:sesiones", "calendar"],
    "spaces": ["… tres espacios …"]
  }
]
```

**Dos avisos de honestidad:** `pre_actions` y `default_menu` están declarados pero **nadie los lee todavía** (H109, H110); incluirlos no cambia la app, es contrato para cuando T45 los pinte. Y los IDs de módulo (`ensayos`, `prorroga`, `turnos`, `paquetes`…) son nombres nuevos: no existen en `ModuleKey` hasta implementarlos.

**Requisitos antes de poner `available: true`** (si no, se repite el error que R1 advirtió: perfil visible con tablero vacío):

1. Los módulos existen en `ModuleKey`, `MODULE_TITLES`, `MODULE_META` y `ModuleBody` (4 sitios; `sections.ts:2-69`, `view-layout.ts:30-60`, `modules.tsx:187-244`).
2. Cada `trade_modules` va también en `addableModules` (hoy `view-layout.ts:82-84` ya une `ADDABLE` + los del perfil, así que sale gratis).
3. Seed ficticio en `crates/cli` (H4: nada de datos demo dentro del componente).
4. Columnas de los espacios con `status` válidos (`todo`, `in_progress`, `done`).
5. Si un módulo necesita un dato nuevo (tasas, UVT, resultados de ensayo), la tabla va en JSON con `source`, `reviewed_on` y `validation`, como `trade-formulas.json` ya hace.

**Deuda de datos que no se debe disfrazar:** sin campo de dinero ni entidad de documento, "cartera", "costos de nube", "APU" y "honorarios" van con `tags` (`monto:…`, `vigencia:…`). Es un `HUECO` consciente para la hackatón; presentarlo como feature pulida sería mentir (H4).

### 10.6 Fuentes de esta actualización

- Código leído el 12 dic: `apps/desktop/src/board/sections.ts`, `view-layout.ts`, `modules.tsx`, `TradeModules.tsx`, `JudicialModules.tsx`, `AcademicModules.tsx`, `AccountingModules.tsx`, `MedicalModules.tsx`, `lib/trade-engines.ts`, `lib/trade-modules.ts`, `crates/store/data/profiles.json`, `packages/shared/types/Item.ts`, `Profile.ts`, `ProfileKind.ts`, `apps/desktop/src/assistant/tools.ts`.
- `docs/PERFILES.md` Parte 2 y su lista de fuentes del 3 dic 2026 (citadas como `[P]`).
- `[V]` Decreto 1290 de 2009 (verificado el 11 dic en Función Pública / MinEducación).
- `[?]` sin verificar hoy: art. 884 C.Co. y tasa de usura; arts. 17 y 25 CGP; NSR-10 / NTC 673; Ley 2101 de 2021 (42 h); Ley 1090 de 2006; Ley 266 de 1996 y Ley 911 de 2004; Res. 3100 de 2019; calendario de publicaciones DANE/BanRep. **No se publica ninguna regla sin validación del oficio** (L5.1).

### 10.7 Resumen de 10 líneas (12 dic)

1. R1 sigue siendo el mapa de 23 carreras, pero la persona tiene razón: varios "módulos" eran renderers genéricos con otro nombre.
2. El código ya construyó una docena larga de los 35 propuestos: términos, ficha, audiencias, bloques, carga, nota necesaria, DIAN, semáforo por cliente, controles y los de T26 (semáforo, Ficha 360, semana, matriz, calculadora). No hay que repetirlos.
3. Un módulo es de oficio si usa un dato que solo existe ahí (NIT, cilindro, turno, autorización, cuantía) y reemplaza un Excel o una llamada.
4. Faltan y sí son propios: liquidación y cuantía (derecho), autorizaciones EPS (medicina), turnos (enfermería), ensayos y prórroga (arquitectura), cierre y UVT (contaduría), paquetes (psicología), cierre y definitiva (docencia), costeo (industrial), rondas y editorial (diseño), incidentes y certificados (sistemas).
5. Casi todos son S/M porque usan `items` + `tags` + el motor de fechas; los de dinero o estudiantes son L y no van.
6. Antes de grabar: cero módulos nuevos. Solo el arreglo de 15 min de "Creando la actuación" (`assistant/tools.ts:131`, sigue abierto).
7. Después, en orden: autorizaciones EPS, ensayos de cilindros, liquidación, cierre contable, turnos.
8. El asistente solo puede crear ítems, calcular fechas y agendar bloques/recordatorios: **no llena calculadoras**. Eso hace que cuantía, UVT y liquidación sean formulario, no voz, hasta que exista una herramienta de cálculo (M).
9. `profiles.json` puede añadir Arquitecta, Enfermera y Psicóloga con `kind:"custom"`; mantener `available:false` hasta tener módulos, seed y espacios. Contador y Médica ya están habilitados y no necesitan perfil nuevo.
10. Lo que no se construye se dice como roadmap. Lo que se construye, con fuente, validación pendiente y "Ver cálculo". Sin eso, "hecho para tu oficio" es marketing.
