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
5. **Nota necesaria (nota mínima de aprobación)** — no existe aún; `tradecalc` es otra cosa (OEE, caída de tensión, dosificación). Si el líder retoma el paso 5, esta calculadora sigue siendo S y sigue sin datos nuevos.

*Sin datos personales. Sin claves. Sin envíos. Este documento no cambia el producto: propone.*
