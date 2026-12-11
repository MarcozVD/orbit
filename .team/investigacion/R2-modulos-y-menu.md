# R2 — Módulos propios del oficio y menú lateral por perfil

**Para:** líder (y para T44/T45/T42, que son quienes lo construyen) · **Fecha:** 11 dic 2026 · **Timebox:** 90 min
**Entrega:** este archivo · **Base:** `R1-modulos-por-carrera.md` (no repito lo que ya está allí; aquí va lo que falta: **menú por perfil** y **módulos que solo tiene ese oficio**).

> Regla de lectura: lo que es hecho verificado en el código va sin marca. Lo que es supuesto o no lo pude comprobar hoy va con `[?]`. Las fuentes web van con URL y fecha de consulta (11 dic 2026) en §6.

---

## 0. Resumen para el líder (10 líneas)

1. Hoy el menú lateral es **el mismo para todos**: Inicio, Hoy, Bandeja, Flujos, Calendario, Agentes + espacios + Configuración (`App.tsx:125-154`). No hay menú por perfil.
2. Ya existe un precedente de oficio en el tablero: `defaultViewModules` mete cajas distintas en **Hoy** según `kind` (abogado/estudiante/contador/médica) (`view-layout.ts:66-98`). El menú no tiene nada equivalente.
3. La persona ya lo pidió y el equipo lo tiene abierto: **T44** (motores propios + `trade_modules`/`default_menu` en `profiles.json`, D64) y **T45** (menú por perfil + “Añadir vista”, dentro de T42). Este documento es el insumo de datos para ambos.
4. Propongo que el menú sea **dato, no código**: cada perfil declara 5–8 rutas en `profiles.json`; la app las pinta en orden; si falta una, la salta.
5. Los módulos “propios” no son Kanban con otro nombre: cada uno tiene **lógica y datos del oficio** (términos CGP, nota necesaria, matriz cliente×obligación, controles, horas de supervisión…). Abajo van 8 perfiles con 3–5 cada uno.
6. Catálogo de vistas añadibles: **universales** (Hoy, Bandeja, Calendario, Proyectos, Documentos, Notas) y **de oficio** (Términos, Audiencias, Obligaciones, Pacientes, Repos, Propuestas…). Cada una dice con qué datos se arma.
7. Lo que más rinde para la demo: **menú por perfil** (S/M) y 4 módulos de oficio (3 S + radar de términos M). Ver §7.
8. Lo que **no** conviene ahora: entidades y conectores nuevos (Finanzas, Propuestas, Repos, Notas de sesión) y todo lo que toque `crates/core`. Es roadmap (§7.4).
9. Ventaja real frente a Clio/SimplePractice/Notion/Alegra: **el asistente vive en el mismo tablero**, en español, con los datos en tu equipo y el proveedor del modelo configurable (la clave no sale del equipo); ellos son fuertes en gestión pero el asistente está aparte o es un add-on. Límite honesto: no somos un ERP legal/contable/EHR.
10. Si el líder quiere una frase: *“El perfil no cambia solo el nombre: cambia el menú y las cajas. Al abogado le abre Términos y Audiencias; al estudiante, Materias y Notas; al desarrollador, Agentes y Repos. Y cada uno puede añadir vistas.”*

---

## 1. Estado del código (hechos que condicionan el diseño)

Verificado en esta sesión sobre el árbol de trabajo, 11 dic 2026.

| Hecho | Dónde | Consecuencia |
|---|---|---|
| El sidebar es fijo para todos los perfiles | `apps/desktop/src/App.tsx:125-154` | No hay menú por perfil; hay que añadirlo. |
| `Profile` no tiene campo de menú ni de módulos | `crates/core/src/profile.rs:57-73` (`kind`, `space_ids`, `vocabulary`, `pre_actions`, `rule_ids`, `default_view`, `available`) | El menú no puede salir del perfil todavía; hace falta campo aditivo (`default_menu`). |
| Precedente de oficio en Hoy | `board/view-layout.ts:66-98` | Abogado/contador/médica reciben `entity`,`semaphore`,`workflows`; estudiante `week`. Ya hay lógica por oficio, pero en código. |
| Módulos existentes | `board/sections.ts:2-20` | 18 keys: `due, plan, agenda, kanban, list, calendar, inbox, projects, detail, calculator, agents, chat, entity, semaphore, week, matrix, tradecalc, workflows`. |
| “Añadir módulo” ofrece 13 | `board/view-layout.ts:50-51` (`ADDABLE`) | El catálogo de módulos ya existe; falta el de **vistas**. |
| Rutas actuales | `board/sections.ts:53-60` + `App.tsx` | `home, today, inbox, calendar, agents, workflows, space:<id>, project:<id>, settings, about, account`; el id del espacio ya incluye `space:`, así que la ruta queda `space:space:procesos`. |
| `ProjectsView` existe pero no tiene ruta de primer nivel | `views/ProjectsView.tsx` | “Proyectos” se puede añadir al menú casi sin trabajo (S). |
| `Item` no tiene metadatos libres | `crates/core/src/item.rs:65-94` | Trae `tags`, `estimated_minutes`, `depends_on`, `recurrence`, `calculation_id`, `due_date`. Para “documento con emisor/número” no alcanza: o va en `description` o hace falta entidad nueva. |
| LLM propio: clave en el llavero del sistema, no en la webview | `crates/llm/src/lib.rs:17-19,76-99`; `secrets.rs:13-20` | Servicio `orbit`, cuenta `groq_api_key`; `.env` `GROQ_API_KEY`; `ORBIT_LLM_MODEL`; proveedor OpenAI-compatible permitido por CONTRATOS §13b; el modelo lo fija el servidor. |
| T44/T45 | `.team/briefs/T44-builder-nucleo.md`, `T45-builder-app.md`; handoff `T44`; canal `10:14`, `10:33` | T44 **ya entregó** PR #42 (`c9bdd17`): `trade-catalog.ts`, `trade_modules` y `default_menu` en `profiles.json` (rama `feat/t44-trade-engines`), con menú mínimo de 4–6 rutas. T45 lo pinta y añade “+ Añadir vista”. R2 propone el menú ideal y los añadidos; contrastar con el seed de #42. |

**Conclusión de diseño:** el menú por perfil debe ser **una lista de rutas en el paquete del perfil**, no un `switch` en React. Así T44/T45 lo leen, y añadir un oficio nuevo no toca la app.

---

## 2. Contrato de datos propuesto (lo que T44/T45 pueden copiar)

### 2.1 Campos aditivos en `profiles.json`

En cada paquete de `profiles.json` (al mismo nivel que `profile`, como lo dejó T44):

```json
"default_menu": [
  "today",
  "space:space:procesos",
  "deadlines",
  "calendar",
  "space:space:clientes",
  "documents",
  "inbox"
],
"trade_modules": ["judicial-terms", "case-file", "hearing-prep"]
```

- **Formato de ruta de espacio (importante):** `spaceOf` hace `key.slice(6)` (`sections.ts:59`), y el id del espacio ya empieza por `space:`. Por eso la ruta correcta es `space:` + id completo = **`space:space:procesos`**. T44 ya lo sembró así; T45 debe respetarlo.

- `default_menu`: rutas en orden. Puede usar rutas existentes (`today`, `space:space:<id>`, `calendar`, `agents`, `workflows`) y rutas nuevas (`projects`, `deadlines`, `documents`, `notes`, `finance`, `repos`, `proposals`, `grades`, `supervision`). **La app ignora una ruta desconocida** (degradación limpia), así un perfil puede declarar de más sin romper.
- `trade_modules`: ids de cajas que se montan en **Hoy**. Usa los ids que T44 ya entregó (`judicial-terms`, `case-file`, `hearing-prep`, `study-load`, `study-blocks`, `required-grade`, `dian-calendar`, `client-status`, `control-agenda`, `patient-followup`) y suma ids nuevos solo cuando la lógica es nueva.
- `menu_extra` (opcional, post): vistas que el perfil trae apagadas y puede activar desde “+ Añadir vista”. Si no está, se usa el catálogo global.

> T44 dice “trade_modules (IDs de módulos de Hoy)” y “default_menu (rutas sugeridas)”. Esto encaja: **no hay contrato HTTP nuevo**. Los campos viven en el seed JSON y los lee `trade-catalog.ts`; `Profile` en la API conserva sus campos. Si más adelante se quieren exponer por la API, sería aditivo con `#[serde(default)]`.

### 2.2 Cómo se pinta

```
┌───────────────────────────────┐
│  PERFIL: ABOGADO              │      PERFIL: INGENIERÍA DE SISTEMAS
│  ● Hoy                        │      ● Hoy
│  ▸ Procesos                   │      ▸ Proyectos
│  ▸ Términos      ← nuevo      │      ▸ Tareas
│  ▸ Audiencias                 │      ▸ Agentes
│  ▸ Poderdantes                │      ▸ Flujos
│  ▸ Documentos    ← nuevo      │      ▸ Reuniones
│  ▸ Bandeja                    │      ▸ Repos      ← nuevo
│                               │      ▸ Bandeja
│  + Añadir vista               │      + Añadir vista
└───────────────────────────────┘
```

Mismo armazón, distinto contenido. El cambio de perfil se anima una vez (T42 ya tiene transiciones); no se recarga la app.

### 2.3 Reglas del menú

1. **5–8 entradas.** Menos de 5 se siente vacío; más de 8 deja de ser un menú y es un catálogo.
2. **Orden por frecuencia de uso**, no alfabético: Hoy primero; luego lo que el oficio mira a diario; al final Bandeja.
3. **Un solo nivel.** Las sub-vistas van como pestañas dentro de la vista (ya existe `tabsFor`, `view-layout.ts:213-228`), no como hijos del sidebar. Así “Procesos” puede tener Tablero/Lista/Vencimientos sin inflar el menú.
4. **“+ Añadir vista”** abre el catálogo de §4 (Command/Dialog de shadcn, como pide T45), con buscador, y permite añadir/quitar/reordenar. Guardado por perfil (`localStorage` o store), igual que ya se guardan los módulos (`storageKey`, `view-layout.ts:132`).
5. **Si una vista depende de un conector** (Repos, Finanzas), al abrirla muestra estado vacío con “Conectar…” y no bloquea el resto.

---

## 3. Menús y módulos propios por perfil (8 perfiles)

Convención de esfuerzo: **S** ≤ 3 h, **M** 1–2 días, **L** > 2 días o toca core/entidad nueva.
“Acción del asistente” se refiere a herramientas existentes (`assistant/tools.ts`: `find_project:92`, `create_item:129`, `compute_deadline:202`, `schedule_block:274`, `schedule_reminder:336`, `list_spaces:418`, `run_workflow:433`, `navigate:479`, `plan_blocks:544`, `list_today:770`) o a una herramienta nueva marcada `[nueva]`.
Los ids entre paréntesis son los que **T44 ya declaró** en #42 (`judicial-terms`, `case-file`, `hearing-prep`, `study-load`, `study-blocks`, `required-grade`, `dian-calendar`, `client-status`, `control-agenda`, `patient-followup`); los marcados `[nuevo]` son propuesta de R2 para T44/T45.

T44 sembró un menú **mínimo** (4–6 rutas) para no bloquear #42. R2 propone el menú ideal de 5–8: las tablas de abajo marcan qué añadir y en qué orden. Para el estudiante de ingeniería de sistemas R2 **mantiene** `agents`/`workflows` en el menú (8 entradas); para estudiantes de otras carreras van al catálogo activable (T45).

---

### 3.1 Abogado litigante (perfil del video)

**Menú (7):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Audiencias y términos de hoy; chat | Sí |
| 2 | `space:space:procesos` — Procesos | Tablero de procesos; cada proyecto = un proceso | Sí (espacio) |
| 3 | `deadlines` — Términos | Radar de vencimientos por proceso, con estado y “ver cálculo” | **Nueva** (derivada) |
| 4 | `calendar` — Audiencias | Calendario filtrado a eventos de tipo audiencia | Sí (falta filtro) |
| 5 | `space:space:clientes` — Poderdantes | Ficha de cliente y sus procesos | Sí (espacio) |
| 6 | `documents` — Documentos | Poderes, certificados y su vigencia | **Nueva** |
| 7 | `inbox` — Bandeja | Lo que llegó y pide decisión | Sí |

**Módulos propios (4):**

| Módulo | Qué hace (lógica, no etiqueta) | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Radar de términos por proceso** (`judicial-terms`) | Línea de tiempo por proceso: cada término con fecha, regla aplicada, estado (cumplido / en riesgo / vencido) y “próximo”. Ordena por riesgo, no por fecha. Incluye “Ver cálculo” (ya en T44). | `Item(kind=deadline, due_date, calculation_id)` + `Project` | `compute_deadline` crea el término; `create_item` registra el auto; `navigate` abre el proceso | **M** (T44 lo entregó) |
| **Ficha de proceso** (`case-file`) | Actuaciones, próximo término y “días sin movimiento”. Si no hay actuación en X días, lo marca. | `Item` del proyecto + `Calculation` | `find_project` + `create_item`; el asistente resume “qué pasó y qué sigue” | **S** (T44 lo entregó) |
| **Preparación de audiencia** (`hearing-prep`) | Checklist por audiencia (testigos, pruebas, escrito, notificación), cuenta atrás y faltantes. | `Item(kind=event)` + `Item(kind=task)` con `depends_on` | `schedule_reminder` y `create_item` por voz: “Agéndame la audiencia y recuérdame las pruebas” | **S/M** |
| **Documentos con vigencia** (`document-expiry`) `[nuevo]` | Poderes, certificados y su fecha de expedición; avisa si están “viejos” para un trámite. | `Item(kind=deadline)` con `due_date` + `description` | `create_item` + `schedule_reminder` | **S/M** |

**`default_menu`:** `["today","space:space:procesos","deadlines","calendar","space:space:clientes","documents","inbox"]`
**`trade_modules`:** `["judicial-terms","case-file","hearing-prep","document-expiry"]` (T44 ya entrega los 3 primeros; `document-expiry` es el añadido de R2).

---

### 3.2 Estudiante de ingeniería de sistemas (paso 5 del video)

**Problema que reportó la persona:** “si cambio de materia el menú sigue siendo el mismo”. Dos lecturas, las dos hay que resolver:
- (a) el menú no cambia al cambiar de **perfil/carrera** → lo resuelve `default_menu`;
- (b) al cambiar de **materia** no cambia el contexto → el menú debe tener un grupo dinámico “Mis materias” (los `space:space:<id>` del perfil) y la vista de materia debe fijar el espacio activo. Los apuntes van como pestaña dentro de la materia, no como entrada fija.

**Menú (8):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Entregas y parciales próximos; plan del día | Sí |
| 2 | `space:space:materias` — Materias | Tablero por materia; grupo dinámico con cada materia | Sí (espacio) |
| 3 | `space:space:entregas` — Entregas | Lista/kanban de entregas con fecha | Sí (espacio) |
| 4 | `calendar` — Parciales | Calendario filtrado a eventos de tipo parcial/examen | Sí (falta filtro) |
| 5 | `grades` — Notas | Nota necesaria y promedio ponderado por materia | **Nueva** (derivada, sin entidad) |
| 6 | `agents` — Agentes | Agentes del estudiante que trabaja con ellos | Sí |
| 7 | `workflows` — Flujos | Automatizaciones del estudiante | Sí |
| 8 | `inbox` — Bandeja | Avisos y pendientes | Sí |

**Módulos propios (4):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Nota necesaria** (`required-grade`) | Con ponderaciones y notas actuales, calcula qué nota hace falta para aprobar; estados “ya pasaste” / “imposible” / “necesitas X”. Muestra la fórmula. | Notas y ponderaciones por materia (config del proyecto o `tags`; si no, nueva entidad `Grade` → L) | “¿Qué necesito en el final?” → `[nueva] set_grade`/`compute_grade` | **S** con config; **M** con entidad (T44 lo entregó) |
| **Carga y choques** (`study-load`) | Barras por día con `estimated_minutes` y entregas; marca dos entregas el mismo día. | `Item.due_date`, `estimated_minutes`, `project_id` | `create_item` con estimación por voz | **S/M** (T44 lo entregó) |
| **Plan por bloques de estudio** (`study-blocks`) | Reparte bloques de estudio por materia y día; cuenta atrás. | `Item(kind=time_block)` + `plan_blocks` (T36) | `plan_blocks` ya existe | **S** (T44 lo entregó) |
| **Promedio ponderado** (`weighted-average`) `[nuevo]` | Promedio por materia y del semestre, con pesos; avisa si baja del mínimo. | Notas + pesos | “¿Cómo voy en cálculo?” | **S** |

**`default_menu`:** `["today","space:space:materias","space:space:entregas","calendar","grades","agents","workflows","inbox"]`
**`trade_modules`:** `["study-load","study-blocks","required-grade","weighted-average"]` (T44 ya entrega los 3 primeros, con nota necesaria y promedio dentro de `required-grade`; si se separan, `weighted-average` es el añadido de R2).

> Honestidad: hoy no hay entidad de notas. La “nota necesaria” se puede demostrar con una **configuración por materia** (pesos + notas guardadas como texto/JSON en el proyecto) sin tocar core; si se quiere persistente y consultable, es entidad nueva (**M/L**). R1 ya lo marcó S con supuestos; lo mantengo, pero digo dónde vive el dato.

---

### 3.3 Contador público

**Menú (7):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Obligaciones que vencen y clientes en riesgo | Sí |
| 2 | `space:space:clientes-contables` — Clientes | Un proyecto por cliente (NIT, régimen, responsable) | Sí (espacio) |
| 3 | `deadlines` — Obligaciones | Matriz cliente × obligación con vencimiento y estado | **Nueva** (derivada; la caja `matrix` ya existe) |
| 4 | `calendar` — Calendario DIAN | Fechas del calendario tributario por NIT | Sí (falta tabla/motor multi-calendario) |
| 5 | `documents` — Documentos | Qué envió cada cliente y qué falta | **Nueva** |
| 6 | `finance` — Cartera | Honorarios, facturado, cobrado, vencido | **Nueva** (entidad `Invoice` → L) |
| 7 | `inbox` — Bandeja | Requerimientos y avisos | Sí |

**Módulos propios (4):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Matriz cliente × obligación** (`dian-calendar`) | Cruza clientes con obligaciones del periodo; pinta vencimiento según NIT y estado. Dato con fuente y fecha. | `Project` (cliente) + tabla DIAN cargada + `Item(kind=deadline)` | `compute_deadline` por cliente; “calcula el IVA de este cliente” | **M** (T44 lo entregó) |
| **Semáforo por cliente** (`client-status`) | Verde/ámbar/rojo por cliente según obligaciones vencidas y documentos faltantes. | `Item` + docs | `list_today` + `navigate` | **S** (T44 lo entregó) |
| **Checklist de cierre mensual** (`closing-checklist`) `[nuevo]` | Pasos por cliente/mes (extractos, conciliación, provisión, presentación); no deja cerrar si falta un documento. | `Item(kind=task)` con `depends_on` y plantilla | `create_item` por voz; “cierra el mes de este cliente” | **M** |
| **Calculadora tributaria** (`tax-calc`) `[nuevo]` | UVT↔pesos, retención básica, sanción mínima, intereses; guarda fórmula y fecha del dato. | `Calculation` + tabla UVT/tasas | `compute_deadline`/`[nueva] compute_tax` | **S** |

**`default_menu`:** `["today","space:space:clientes-contables","deadlines","calendar","documents","finance","inbox"]`
**`trade_modules`:** `["dian-calendar","client-status","closing-checklist","tax-calc"]` (T44 ya entrega los 2 primeros; los otros 2 son añadidos de R2).

> Límite: no es un ERP contable. Alegra/Siigo llevan la facturación electrónica y el libro; Orbit es el **centro de mando personal** del contador (qué vence, qué falta, qué cliente está en riesgo) con asistente.

---

### 3.4 Médica (independiente)

**Menú (6):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Citas y controles de hoy | Sí |
| 2 | `space:space:pacientes` — Pacientes | Un proyecto por paciente (datos ficticios en demo) | Sí (espacio) |
| 3 | `calendar` — Agenda | Citas y bloques de consulta | Sí |
| 4 | `deadlines` — Controles | Próximo control por paciente y recordatorios | **Nueva** (derivada) |
| 5 | `documents` — Documentos | Licencias, cursos, certificaciones y su vigencia | **Nueva** |
| 6 | `inbox` — Bandeja | Autorizaciones y pendientes administrativos | Sí |

**Módulos propios (3):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Agenda de controles** (`control-agenda`) | Próximo control por paciente, con cuenta atrás y recordatorio; “hace X días que no viene”. | `Item(kind=deadline/reminder)` + `Project` | `schedule_reminder` + `create_item`; “recuérdame el control de Marta en 3 meses” | **S/M** |
| **Seguimiento administrativo** (`patient-followup`) | Contacto, próxima cita, autorización EPS, documentos; **nada clínico**. | `Item` del proyecto + `tags` | `find_project` + `create_item` | **S** (extiende `entity`) |
| **Credenciales y certificaciones** (`credential-expiry`) | Cursos obligatorios, créditos de educación continua, licencia; avisa antes. | `Item(kind=deadline)` con `due_date` y `description` | `create_item` + `schedule_reminder` | **S** |

**`default_menu`:** `["today","space:space:pacientes","calendar","deadlines","documents","inbox"]`
**`trade_modules`:** `["control-agenda","patient-followup","credential-expiry"]` (T44 ya entrega los 2 primeros; `credential-expiry` es el añadido de R2).

> Privacidad: el módulo no muestra diagnóstico ni historia clínica; el aviso va en la vista y en el estado vacío. En demo, pacientes ficticios del seed, nunca datos reales (H4/H3).

---

### 3.5 Docente (colegio o universidad)

**Menú (7):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Clases, entregas por calificar, avisos | Sí |
| 2 | `projects` — Cursos | Un proyecto por curso/grupo | **Nueva ruta** (componente ya existe) |
| 3 | `calendar` — Clases | Horario semanal y evaluaciones | Sí |
| 4 | `space:space:evaluaciones` — Evaluaciones | Entregas y exámenes por curso | Sí (espacio nuevo en el paquete) |
| 5 | `grades` — Notas | Definitivas con ponderaciones y estudiantes en riesgo | **Nueva** (derivada) |
| 6 | `documents` — Materiales | Guías, rúbricas y su versión | **Nueva** |
| 7 | `inbox` — Bandeja | Mensajes y pendientes | Sí |

**Módulos propios (4):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Libro de notas con definitivas** (`gradebook`) | Por curso: actividades, pesos, definitiva automática; muestra fórmula. | Notas + pesos (config del proyecto; entidad `Grade` → L) | “Ponle 4.2 a la exposición de Juan” `[nueva] set_grade` | **M** |
| **Estudiantes en riesgo** (`at-risk`) | Lista los que están por debajo del mínimo y qué nota necesitan. | Derivado de notas | “¿Quién va perdiendo?” | **S** (si hay notas) |
| **Carga de clases y choques** (`class-load`) | Horario por grupo/salón; marca choques y semanas saturadas. | `Item(kind=event)` + `starts_at/ends_at` | `schedule_block` | **S** |
| **Rúbricas y banco de preguntas** (`rubrics`) | Plantillas reutilizables por tema. | Entidad nueva `Template` | `[nueva] save_template` | **L** (roadmap) |

**`default_menu`:** `["today","projects","calendar","space:space:evaluaciones","grades","documents","inbox"]`
**`trade_modules`:** `["gradebook","at-risk","class-load"]`.

> No es un LMS. No compite con Google Classroom en repartir tareas; compite en **la carga personal del docente**: qué curso está en riesgo, qué falta calificar, qué semana se choca.

---

### 3.6 Psicólogo / terapeuta

**Menú (6):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Sesiones de hoy y pendientes administrativos | Sí |
| 2 | `space:space:pacientes` — Pacientes | Un proyecto por consultante (sin datos clínicos en el título) | Sí (espacio) |
| 3 | `calendar` — Sesiones | Agenda de sesiones y paquetes | Sí |
| 4 | `documents` — Notas y licencias | Notas de sesión (privadas) y licencias de pruebas | **Nueva** |
| 5 | `supervision` — Supervisión | Horas acumuladas vs. requeridas | **Nueva** (derivada) |
| 6 | `inbox` — Bandeja | Pendientes | Sí |

**Módulos propios (3):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Paquete de sesiones** (`session-package`) | Saldo de sesiones pagadas (8/12), usadas y por vencer. | `Item` + conteo por proyecto | “Descuenta la sesión de hoy” | **M** (necesita modelo de paquete) |
| **Horas de supervisión** (`supervision-hours`) | Suma horas de supervisión y formación vs. requisito; avisa si falta. | `Item(kind=time_block)` con tag `supervision` | `create_item` + `[nueva] sum_hours` | **S** |
| **Licencias de pruebas** (`test-license`) | Vigencia de licencias de instrumentos y materiales. | `Item(kind=deadline)` | `schedule_reminder` | **S** |

**`default_menu`:** `["today","space:space:pacientes","calendar","documents","supervision","inbox"]`
**`trade_modules`:** `["session-package","supervision-hours","test-license"]`.

> Notas de sesión: **no** en la demo. Requieren cifrado y una política de privacidad que no existe; si se muestran, que sean `Item(kind=note)` sin contenido clínico y con aviso. Es roadmap (L).

---

### 3.7 Ingeniero de sistemas / desarrollador que trabaja con agentes

**Menú (8):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Qué está corriendo, qué espera aprobación, qué vence | Sí |
| 2 | `projects` — Proyectos (repos) | Proyectos y su repo/rama | **Nueva ruta** (componente ya existe) |
| 3 | `space:space:tareas` — Tareas | Kanban/lista de issues | Sí (espacio) |
| 4 | `agents` — Agentes | Equipo, preguntas, aprobaciones | Sí |
| 5 | `workflows` — Flujos | Automatizaciones y su historial | Sí |
| 6 | `calendar` — Reuniones | Reuniones y bloques de foco | Sí |
| 7 | `repos` — Repos | PRs, CI, issues, certificados | **Nueva** (conector) |
| 8 | `inbox` — Bandeja | Avisos de agentes y CI | Sí |

**Módulos propios (4):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Cola de agentes** (`agent-queue`) | Cuenta agentes corriendo, esperando aprobación y con pregunta; ordena por bloqueo. | Agentes/eventos (T35) | El asistente responde/aprueba; `[nueva] approve_agent` | **S/M** (T35 ya tiene la vista) |
| **Salud de repos** (`repo-health`) | PRs abiertos, CI rojo, issues asignados, último deploy. | Conector GitHub/GitLab (API + token) | “¿Qué está rojo?” `[nueva] repo_status` | **M** (conector) |
| **Costos de nube/API** (`cloud-cost`) | Gasto del mes vs. presupuesto por proyecto. | Conector + `Item` de presupuesto | “¿Cuánto llevamos de API?” | **M** |
| **Certificados y dominios** (`cert-expiry`) | TLS/dominio por vencer; avisa con margen. | `Item(kind=deadline)` + `description` | `create_item` + `schedule_reminder` | **S** |

**`default_menu`:** `["today","projects","space:space:tareas","agents","workflows","calendar","repos","inbox"]`
**`trade_modules`:** `["agent-queue","repo-health","cloud-cost","cert-expiry"]`.

**Cómo se conecta un LLM propio (hecho verificado):**
- La app habla con `/api/assistant/*` en la API local; la **webview nunca ve la clave** (`crates/llm/src/lib.rs:1-19`).
- La clave vive en el **llavero del sistema** (servicio `orbit`, cuenta `groq_api_key`) con fallback `.env` `GROQ_API_KEY` (`secrets.rs:13-20`).
- El modelo de chat se elige con `ORBIT_LLM_MODEL`; por defecto GPT-OSS 120B en Groq (`lib.rs:76-99`).
- `CONTRATOS.md` §13b permite **cualquier proveedor OpenAI-compatible**; el modelo lo fija el servidor para que la webview no gaste cuota ajena (`routes.rs:162-163`).
- Los agentes se conectan por las tres vías de `docs/IDEA.md` §13.2 (MCP, Code Mode/API, aprobaciones desde el móvil) — `[?]` el detalle exacto de cada vía para la demo, pero el apartado existe en el producto.

> Diferencia con Linear: Linear tiene issues + agentes, pero es SaaS y el agente vive en su nube. Orbit puede enseñar **la misma cola de agentes junto a las tareas, reuniones y el calendario del resto de la vida**, y aprobar sin salir.

---

### 3.8 Freelancer creativo (diseño, foto, redacción)

**Menú (7):**

| # | Vista | Qué muestra | ¿Existe? |
|---|---|---|---|
| 1 | `today` — Hoy | Entregas y cobros de hoy | Sí |
| 2 | `projects` — Encargos | Un proyecto por encargo/cliente | **Nueva ruta** |
| 3 | `proposals` — Propuestas | Cotizaciones enviadas, aceptadas, vencidas | **Nueva** (entidad `Proposal` → L) |
| 4 | `space:space:clientes` — Clientes | Ficha y contacto | Sí (espacio) |
| 5 | `finance` — Cobros | Facturado, cobrado, vencido | **Nueva** (entidad `Invoice` → L) |
| 6 | `calendar` — Calendario | Rodajes, revisiones, entregas | Sí |
| 7 | `inbox` — Bandeja | Pedidos y cambios | Sí |

**Módulos propios (4):**

| Módulo | Qué hace | Datos | Acción del asistente | Esf. |
|---|---|---|---|---|
| **Cotizador por horas o pieza** (`quote-calc`) | Tarifa × horas o precio por pieza, impuestos y margen; guarda fórmula. | `Calculation` + tarifa del perfil | “Cotiza 3 días de rodaje” `[nueva] quote` | **S** |
| **Semáforo de cobros** (`collection-semaphore`) | Facturas vencidas/por vencer/pagadas; antigüedad de cartera. | Entidad `Invoice` (L) | “¿Quién me debe?” | **M** (depende de entidad) |
| **Rondas de cambios** (`revision-rounds`) | Cuenta revisiones incluidas vs. usadas por encargo; avisa al agotarse. | `Item` con tag `revision` + config | “Suma una ronda a este encargo” | **M** |
| **Licencias de fuentes/imágenes** (`asset-license`) | Vigencia y alcance de licencias usadas en piezas. | `Item(kind=deadline)` + `description` | `schedule_reminder` | **S** |

**`default_menu`:** `["today","projects","proposals","space:space:clientes","finance","calendar","inbox"]`
**`trade_modules`:** `["quote-calc","collection-semaphore","revision-rounds","asset-license"]`.

> HoneyBook es la referencia (propuestas, contratos, facturas, pagos) pero **solo opera en EE. UU., Canadá, Reino Unido y Australia** (su web lo dice, 11 dic 2026). Mercado hispano desatendido; Orbit puede empezar por el cotizador y los cobros, no por el contrato.

---

## 4. Catálogo de vistas añadibles

### 4.1 Universales (cualquier perfil; disponibles desde “+ Añadir vista”)

| Vista | id | Con qué datos se arma | Esf. | Nota |
|---|---|---|---|---|
| Inicio | `home` | resumen de `items`, `projects`, perfil | — | Ya existe. |
| Hoy | `today` | `items` de hoy + `plan` | — | Ya existe; es la vista por defecto. |
| Bandeja | `inbox` | `items` en `backlog/todo` sin fecha | — | Ya existe. |
| Calendario | `calendar` | `items` con `starts_at/ends_at` o `due_date` | — | Ya existe; falta filtro por tipo. |
| Proyectos | `projects` | `Project` + `items` agrupados | **S** | `ProjectsView.tsx` ya existe; falta ruta y scope. |
| Tareas | `list`/`kanban` | `items` por espacio/proyecto | — | Ya existe como módulo; puede ser vista. |
| Vencimientos | `deadlines` | `items(kind=deadline)` + `Calculation` | **S/M** | Universal; cada oficio lo filtra. |
| Documentos | `documents` | `items` con `due_date` + `description` (o entidad `Document`) | **M** | Universal; alto valor cross-oficio. |
| Notas | `notes` | `items(kind=note)` | **S** | Universal; búsqueda por texto. |
| Agentes | `agents` | agentes/eventos (T35) | — | **Activable** para todos (T45). |
| Flujos | `workflows` | workflows + historial | — | **Activable** para todos (T45). |
| Búsqueda | `search` | índice local de `items/projects` | **S/M** | Hoy hay paleta de comandos; una vista es otra cosa. |

### 4.2 De oficio (solo aparecen si el perfil las declara o si el paquete las trae)

| Vista | id | Perfiles | Con qué datos se arma | Esf. |
|---|---|---|---|---|
| Términos | `deadlines` (filtro `rules`) | Abogado | `Item(kind=deadline)` + `Calculation` + `rule_ids` | **M** |
| Audiencias | `calendar` (filtro `event=audiencia`) | Abogado | `Item(kind=event)` + checklist | **S** |
| Poderdantes/Clientes | `space:space:clientes` o `clients` | Abogado, contador, psicólogo, freelancer | `Project` en el espacio + `items` | **S** |
| Obligaciones | `deadlines` (filtro DIAN) | Contador | `Project` cliente + tabla DIAN + `Item` | **M** |
| Cartera/Finanzas | `finance` | Contador, freelancer | entidad `Invoice`/`Payment` | **L** |
| Pacientes | `space:space:pacientes` o `patients` | Médica, psicólogo | `Project` + `items` (sin datos clínicos) | **S** |
| Controles | `deadlines` (filtro recordatorio) | Médica | `Item(kind=deadline/reminder)` | **S** |
| Sesiones | `calendar` (filtro sesión) + paquete | Psicólogo | `Item(kind=event)` + saldo | **M** |
| Supervisión | `supervision` | Psicólogo | `Item(kind=time_block)` con tag | **S** |
| Cursos | `projects` (scope) | Docente | `Project` + `items` | **S** |
| Notas/Definitivas | `grades` | Docente, estudiante | notas + pesos (config o entidad) | **M** |
| Entregas | `space:space:entregas` o `list` | Estudiante | `Item(kind=task)` | **S** |
| Repos | `repos` | Desarrollador | conector GitHub/GitLab | **M** |
| Reuniones | `calendar` (filtro reunión) | Desarrollador, freelancer | `Item(kind=event)` + notas | **S** |
| Propuestas | `proposals` | Freelancer | entidad `Proposal` | **L** |
| Materiales | `documents` (filtro material) | Docente | `items` + versión | **M** |

### 4.3 Reglas del catálogo

1. **Toda vista se declara con id estable** y se puede montar como pantalla o como módulo. Si no hay datos, muestra estado vacío con la acción que la llena.
2. **Agentes y Flujos no son solo de desarrolladores** (T45): cualquier perfil los activa; si no hay LLM, la vista ofrece “Conectar modelo” (enlaza a Ajustes/T43).
3. **Las de oficio no se muestran a todos**: salen del `default_menu` o del paquete; si el perfil no las trae, no aparecen ni en el catálogo (o aparecen con “no aplica”).
4. **Datos:** `Profile → Space → Project → Item → Calculation` ya alcanza para la mayoría de las vistas (todo lo que sea fecha, estado o texto). Las que necesitan entidad nueva están marcadas **L** (Finance, Proposals, Grade persistente, Notas de sesión); Repos necesita un conector, no una entidad.

### 4.4 Modelo de datos (ASCII)

```
Profile (kind, vocabulary, default_menu, trade_modules)
  └─ Space (Procesos, Materias, Pacientes…)
       └─ Project (proceso, materia, cliente, paciente, repo…)
            ├─ Item (task/event/deadline/note/milestone/reminder/time_block)
            │    ├─ due_date, starts_at/ends_at, estimated_minutes
            │    ├─ calculation_id ──► Calculation (regla, entradas, fórmula, fuente/fecha)
            │    └─ tags, depends_on, recurrence
            └─ [nuevo] Document / Invoice / Proposal / Grade / Template
```

Lo nuevo que pide R2 se puede casi todo con lo que ya hay; el cuello son **Documentos con metadatos** y **dinero**. Por eso el orden de §7.

---

## 5. Qué hacen las apps reales y dónde puede ganar Orbit

| App / oficio | Qué hace (verificado en su web, 11 dic 2026) | Dónde gana Orbit con el asistente | Límite honesto |
|---|---|---|---|
| **Clio** (derecho) | Gestión de casos, facturación, intake, borradores con IA; el calendario legal **calcula plazos desde reglas** y convierte avisos judiciales en eventos borrador; workflows; “pregunta a Clio” sobre tus asuntos. Fuente: `clio.com/features/`, `clio.com/features/legal-calendaring-software/`, `clio.com/features/legal-ai-software/`. | Mismo cálculo de términos, pero en español, con los datos en tu equipo y el proveedor del modelo configurable: “registra este auto y calcula el término” sin atar el expediente a un SaaS de gestión. El cálculo muestra la regla (L8.2). | Clio tiene 300+ integraciones, SOC 2, facturación y equipo. No lo reemplazamos; cubrimos al abogado solo/pequeño. `[?]` precios y cuota de mercado. |
| **LegalZoom** (derecho/trámites) | Constitución de LLC, planes de patrimonio, formularios y asistencia legal. Fuente: `legalzoom.com/business/business-formation/llc-overview.html`. | No competimos en trámites societarios. Orbit organiza el **día a día** del abogado; LegalZoom vende el acto. | Son mercados distintos; no usar como comparación de features. |
| **SimplePractice** (salud mental) | EHR para terapeutas: agenda, telehealth, facturación, mensajería segura, portal del cliente, plantillas, seguros. Fuente: `simplepractice.com/features/`. | Orbit es **solo administración**: controles, registros, credenciales, sin historia clínica. Más barato, con los datos en tu equipo y sin PHI. | SimplePractice es un EHR completo y HIPAA. No somos sustituto clínico; el aviso va en la app. `[?]` precios. |
| **Notion** (estudiantes/general) | Bases de datos, calendario, notas de reunión, IA (“AI team”), plantillas de estudiante; plan educativo gratis. Fuente: `notion.com/product/ai`, `notion.com/templates/students`. | Notion es lienzo en blanco: tú armas el sistema. Orbit **trae el sistema del oficio** (menú + cajas + motor de fechas) y el asistente crea ítems por voz. | Notion es más flexible y colaborativo. Nuestra apuesta es opinión + foco, no generalidad. |
| **Alegra / Siigo** (contabilidad CO) | Facturación electrónica, contabilidad, POS, nómina y calendario tributario. Fuentes: `alegra.com/colombia/`, `alegra.com/colombia/calendario-tributario/`, `siigo.com/`. | Orbit no lleva el libro; es el **centro de mando del contador**: clientes, obligaciones, documentos faltantes y asistente. | Sin facturación electrónica ni contabilidad formal. Integración futura, no reemplazo. `[?]` alcance exacto de cada plan. |
| **Google Classroom** (docencia) | Gestión de clase: tareas, calificaciones, anuncios, materiales. Fuente: `edu.google.com/workspace-for-education/products/classroom/`. | Orbit ve **la carga del docente entre cursos** (choques, notas, en riesgo) y su resto de vida; Classroom ve una clase. | No es LMS: no reparte tareas ni gestiona alumnos. |
| **Linear** (desarrollo) | Issues, proyectos, iniciativas, documentos y agentes (Workbench, MCP). Fuente: `linear.app/features`. | Orbit junta **agentes + tareas + reuniones + calendario personal** en un solo tablero con los datos en tu equipo; aprueba agentes sin salir. | Linear es superior en planificación de ingeniería y CI. No competimos en el IDE. |
| **HoneyBook** (freelancer) | Plataforma de relación con clientes con IA: propuestas, contratos, facturas, pagos, agenda. Fuente: `honeybook.com/features`. | Orbit puede ser **en español, multi-oficio y con los datos en tu equipo**; HoneyBook solo opera en EE. UU., Canadá, Reino Unido y Australia (su web lo dice). | HoneyBook tiene contratos/pagos; nosotros empezamos por cotizador y cobros. `[?]` comisiones. |

### 5.1 La ventaja concreta (una frase por oficio)

- **Abogado:** “Sube el auto, el asistente calcula el término, lo pone en el radar y te recuerda la audiencia.” Clio lo hace, pero con el expediente en su nube; Orbit lo hace en tu equipo y muestra la regla.
- **Estudiante:** “Dime qué nota necesito y ármame la semana.” Notion no trae el motor de fechas ni la nota necesaria; Orbit sí, con el plan por bloques.
- **Contador:** “¿Qué clientes están en riesgo y qué documentos faltan?” Alegra lleva el libro; Orbit lleva **la relación y el riesgo**.
- **Médica:** “Recuérdame el control de Marta y que renuevo la licencia.” SimplePractice es clínico; Orbit es administrativo y con los datos en tu equipo.
- **Docente:** “¿Quién va perdiendo y qué semana se me choca?” Classroom ve una clase; Orbit ve **tu** semana.
- **Psicólogo:** “¿Cuántas horas de supervisión llevo y cuántas sesiones le quedan?” SimplePractice factura; Orbit controla el paquete y la supervisión.
- **Desarrollador:** “¿Qué agente espera aprobación y qué CI está rojo?” Linear lo hace en su nube; Orbit lo junta con tu día.
- **Freelancer:** “Cotiza esto y dime quién me debe.” HoneyBook no lista a LatAm entre sus países; Orbit sí puede operar allí.

---

## 6. Fuentes

### 6.1 Código (verificado en esta sesión, 11 dic 2026)

- `apps/desktop/src/App.tsx:125-154` — grupos del sidebar, fijos.
- `apps/desktop/src/board/sections.ts:2-20,30-60` — `ModuleKey`, `MODULE_TITLES`, `CATALOG`, `SectionKey`, `spaceOf/projectOf`.
- `apps/desktop/src/board/view-layout.ts:50-51,66-98,213-228` — `ADDABLE`, `tradeModules`, `defaultViewModules`, `tabsFor`.
- `crates/core/src/profile.rs:57-73` — campos de `Profile`.
- `crates/core/src/item.rs:65-94` — campos de `Item`.
- `crates/store/data/profiles.json` — espacios de abogado/estudiante/contador/médica.
- `apps/desktop/src/assistant/tools.ts:92,129,202,274,336,418,433,479,544,770` — herramientas del asistente.
- `crates/llm/src/lib.rs:17-19,76-99`; `crates/llm/src/secrets.rs:13-20`; `crates/llm/src/routes.rs:162-163` — conexión del LLM y custodia de la clave.
- `.team/briefs/T44-builder-nucleo.md`, `T45-builder-app.md`, `T42-builder-app.md` — destino de este insumo.
- `.team/handoffs/T44-builder-nucleo.md` + rama `feat/t44-trade-engines` (`c9bdd17`), `crates/store/data/profiles.json` y `apps/desktop/src/lib/trade-catalog.ts` — ids y menús ya sembrados (consultados 11 dic 2026).

### 6.2 Web (consultada 11 dic 2026)

- Clio — `https://www.clio.com/features/`
- Clio, calendario legal — `https://www.clio.com/features/legal-calendaring-software/`
- Clio, IA legal — `https://www.clio.com/features/legal-ai-software/`
- LegalZoom, LLC — `https://www.legalzoom.com/business/business-formation/llc-overview.html`
- SimplePractice, features — `https://www.simplepractice.com/features/`
- Notion, IA — `https://www.notion.com/product/ai`
- Notion, plantillas de estudiante — `https://www.notion.com/templates/students`
- Alegra Colombia — `https://www.alegra.com/colombia/`
- Alegra, calendario tributario — `https://www.alegra.com/colombia/calendario-tributario/`
- Siigo — `https://www.siigo.com/`
- Google Classroom — `https://edu.google.com/workspace-for-education/products/classroom/`
- Linear — `https://linear.app/features`
- HoneyBook — `https://www.honeybook.com/features`

### 6.3 Lo que NO verifiqué (marcado `[?]` y por qué)

- Precios, cuota de mercado y planes de Clio, SimplePractice, HoneyBook, Alegra, Siigo y Linear: sus páginas de pricing no se abrieron en esta sesión.
- El detalle de funciones de Google Classroom, Alegra y Siigo viene de su portada/navegación; no abrí las páginas internas de producto. `[?]` antes de afirmar una función concreta.
- Detalle exacto de las tres vías de conexión de agentes (`IDEA.md` §13.2): existe el apartado, no lo repliqué en código.
- Que el motor de reglas soporte **multi-calendario** (DIAN por NIT) en la demo: R1 ya verificó que hoy carga un solo calendario (`calendar.rs`); T44 lo aborda.
- Que “Nota necesaria” y “Libro de notas” tengan entidad persistente: hoy no existe; por eso van con **M/L** y config por proyecto como puente.

---

## 7. Orden de construcción recomendado (impacto / esfuerzo)

### 7.1 Fase 0 — Contrato de datos (S, hecho por T44) · dueño: T44

- **Ya entregado** en PR #42 (`c9bdd17`): `default_menu` y `trade_modules` en `profiles.json`, `tradeCatalog(profileId)` en `apps/desktop/src/lib/trade-catalog.ts`, `check.sh` verde (164/164). El contrato HTTP `Profile` no cambió.
- R2 confirma el formato y propone **ampliar** los menús mínimos (4–6) a 5–8 y sumar los módulos `[nuevo]`; T45 los consume.
- Ojo: la ruta de espacio es `space:space:<id>` (doble prefijo), como ya está en #42. No “corregir” a `space:<id>`.
- Criterio: cambiar de perfil cambia el array; un perfil sin campo se ve igual que hoy.

### 7.2 Fase 1 — Menú por perfil + “Añadir vista” (M) · dueño: T45/T42

- Sidebar pinta `default_menu` en orden; grupo dinámico “Mis espacios/materias” para `space:space:<id>`.
- Botón “+ Añadir vista” con catálogo de §4 (universales siempre; de oficio según perfil), añadir/quitar/reordenar, guardado por perfil.
- Criterio: abogado vs. desarrollador con menús distintos (captura T45); añadir y quitar una vista; `check.sh` verde.

### 7.3 Fase 2 — Cuatro módulos de oficio para la demo (S/M) · dueño: T44 + app

| Orden | Módulo | Perfil | Por qué primero | Esf. |
|---|---|---|---|---|
| 1 | **Nota necesaria** (`required-grade`) | Estudiante | Se entiende sin explicación; dolor real; cierra el paso 5 | **S** |
| 2 | **Radar de términos** (`judicial-terms`) | Abogado | Es *el* diferencial del oficio; reusa `compute_deadline` | **M** (bajar a S si solo lista y ordena) |
| 3 | **Controles con recordatorio** (`control-agenda`) | Médica | Demuestra oficio distinto con poco código | **S** |
| 4 | **Cotizador** (`quote-calc`) `[nuevo]` | Freelancer | Muestra que el menú y las cajas cambian por oficio | **S** |

> Si el tiempo aprieta: 1 y 2. La nota necesaria y el radar son los que un jurado recuerda.

### 7.4 Fase 3 — Documentos con vigencia (M) · cross-oficio

- Un solo motor de “documento que vence” sirve a abogado (poderes), contador (certificados), médica (licencias), psicólogo (pruebas), freelancer (licencias) y dev (TLS/dominios).
- Modelo puente: `Item(kind=deadline)` con `due_date` + `description` (emisor/número) y `calculation_id` si aplica. Si se quiere consulta por emisor, entidad `Document` (**L**).
- Criterio: alta, aviso con margen, estado “vigente/por vencer/vencido”, sin datos inventados.

### 7.5 Fase 4 — Entidades nuevas (L, post-hackathon)

Orden por impacto:
1. `Invoice` + `Payment` → Cartera/cobros (contador, freelancer).
2. `Proposal` → Propuestas (freelancer).
3. `Document` → Documentos con metadatos.
4. `Grade` → Notas persistentes (estudiante, docente).
5. `Template` → Rúbricas, banco de preguntas, plantillas de cierre.

### 7.6 Fase 5 — Roadmap (L)

- Repos/CI (conector GitHub/GitLab).
- Notas de sesión cifradas (psicólogo) — requiere política de privacidad.
- Multi-calendario DIAN por NIT (contador) — motor de reglas.
- Costos de nube/API (dev).
- Fiscalizaciones y reportes oficiales (contador, médico): Orbit registra, no reporta.

### 7.7 Lo que NO hacer ahora

- No meter 8 perfiles completos en la demo: se ven 4 como máximo (abogado, estudiante, contador, médica) y los otros 4 en el menú/catálogo como “próximamente”.
- No crear entidades nuevas antes de T42: multiplican el trabajo de UI y de migración.
- No hardcodear menús en React: eso vuelve a dejar el problema para el siguiente oficio.
- No prometer “23 carreras” en el video: prometer “el paquete del oficio trae menú y cajas”, que es verdad y escala.

---

## 8. Riesgos y verificaciones

1. **Rutas inexistentes:** un `default_menu` con `repos` o `finance` antes de construirlas debe degradar (saltar o mostrar “próximamente”), no romper. Probar perfil con una ruta desconocida.
2. **Layout guardado:** si el perfil ya tiene `orbit.view.*` en `localStorage`, el nuevo default no se ve. QA: perfil nuevo o “Restablecer vistas”.
3. **Menú ≠ permisos:** el menú es orden, no seguridad. Una vista oculta no debe ser la única barrera de un dato.
4. **Privacidad:** médico y psicólogo no muestran datos clínicos; el aviso va en la vista. Nada de pacientes reales en el seed.
5. **Reglas:** todo módulo que calcule fecha/número muestra regla, entradas y fuente/fecha (L8.2); los de ley, `validated_by: pending-<oficio>` hasta que un profesional los valide (L5.1).
6. **i18n:** los labels del menú salen de `vocabulary`/`space.name` o de claves de traducción; no literales en el componente.
7. **Ancho:** 8 entradas + grupos + “Añadir vista” deben caber a 1280 px con el sidebar plegado; probar claro/oscuro.
8. **Un solo motor, muchos paquetes:** si dos oficios necesitan “documentos que vencen”, es el mismo motor con distinto paquete, no dos módulos.

---

## 9. Resumen de 10 líneas (para el brief)

1. El menú actual es fijo; la solución es declararlo por perfil en `profiles.json` (`default_menu`), no en React.
2. Cada perfil lleva 5–8 entradas: Hoy primero, lo del oficio en medio, Bandeja al final; “+ Añadir vista” para el resto.
3. Abogado: Hoy, Procesos, Términos, Audiencias, Poderdantes, Documentos, Bandeja.
4. Estudiante: Hoy, Materias, Entregas, Parciales, Notas, Agentes, Flujos, Bandeja; los apuntes van como pestaña de la materia y el grupo de materias se actualiza al cambiar de materia.
5. Contador: Hoy, Clientes, Obligaciones, Calendario DIAN, Documentos, Cartera, Bandeja.
6. Médica: Hoy, Pacientes, Agenda, Controles, Documentos, Bandeja. Docente y psicólogo: cursos/notas y pacientes/sesiones/supervisión.
7. Desarrollador: Hoy, Proyectos, Tareas, Agentes, Flujos, Reuniones, Repos, Bandeja; el LLM se conecta por el llavero del sistema (clave fuera de la webview).
8. Los módulos propios no son etiquetas: nota necesaria, radar de términos con cálculo, matriz cliente×obligación, controles, horas de supervisión, cotizador.
9. Orden: contrato (S, ya en #42) → menú (M) → 4 módulos de oficio (S/M) → documentos (M) → entidades nuevas (L).
10. Ventaja frente a Clio/Notion/Alegra/SimplePractice: el asistente en el mismo tablero, en español y con los datos en tu equipo; límite: no somos ERP/EHR/LMS.
