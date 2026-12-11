# T36 — builder-conexiones — HECHO

**Tiempo usado:** ~95 de 150 min · **Rama / commit:** `feat/t36-study-plan` @ `f72a278` **apilada sobre `feat/t34-home-agent`** (`a66f418`); PR #40.

## Qué se hizo

1. **`plan_blocks` (`mutates:true`)** en el asistente, con zod estricto: 1–6 compromisos (`title`, `due_date`, `hours`, `space_id`/`project_id`/`item_id` opcionales), `daily_max_hours` (1–8, 4 por defecto), jornada (`start_hour` 8, `end_hour` 22). Crea el pendiente de cada fecha si no existe y devuelve los ids, los bloques y lo que no cupo.
2. **Planificador puro** (`apps/desktop/src/assistant/planning.ts`): bloques de **60–120 min** repartidos desde el día anterior a la fecha hacia atrás, sin solapar eventos, clases ni bloques existentes, dentro de la jornada, **fuera de horas de silencio** (22:00–07:00, cruzada o del mismo día), con **tope diario**; los bloques existentes de tipo `time_block` cuentan para el tope. Si no cabe, devuelve los minutos sin ubicar con el motivo, sin inventar huecos.
3. **Cualquier oficio**: los títulos vienen del pedido («Audiencia del martes», «Parcial de cálculo»); no hay lógica de estudiante en el código.
4. **Con T34**: tras crear, publica `requestNavigation("calendar", primer_bloque)`; el workspace cambia y resalta el bloque con GSAP.
5. **Seed del estudiante con choques**: `Clase — Cálculo II` (mañana 08–10), `Laboratorio — Ingeniería de Software` (14–16) y `Estudio en grupo — Cálculo II` (18–20) en `crates/cli/src/seed.rs`. Las pruebas del seed siguen verdes.
6. **Refresco tras error**: `AssistantHost` recarga las vistas también cuando el run termina en error pero hubo pasos `ok` (caso real: 429 del proveedor después de crear los bloques). El resaltado espera a que los datos lleguen (`items` en las dependencias del efecto).

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (build/tests/clippy Rust, tipos sin drift, lint, landing; `apps/desktop` **129/129** JS).
- **Pruebas nuevas** (`planning.test.mjs`, 11): calendario lleno sin solapes, todo antes de la fecha, tope diario, horas de silencio cruzada y del mismo día, dos compromisos que comparten calendario, tamaños 60–120 con cola útil, fecha de hoy sin hueco, y herramienta completa con API falsa (crea pendiente y bloques, navega; sin hueco no navega y explica; validación).
- **Cadena real con Groq** (clave de `C:/Users/mvale/Documents/orbit/.env` copiada al worktree, nunca impresa): perfil Estudiante, «parcial de cálculo el 12 (4 h) y entrega del proyecto de software el 15 (3 h), sin chocar con mis clases» → **4 bloques**: 11/12 08:00–10:00 y 11:30–13:30; 14/12 08:00–10:00 y 10:30–11:30. Calendario abierto y primer bloque resaltado. Comprobado contra la API: **0 solapamientos** con las clases/eventos del seed y **0 bloques en 22–07**. El hueco 10:00–11:30 del día 11 esquiva dos controles del seed (10:00–10:30 y 11:00–11:30), prueba real de que mira el calendario.
- La respuesta final del modelo llegó con **429 de Groq** (cuota del proveedor) ya con las herramientas completas; por el punto 6 los bloques se ven igual en la UI.
- Capturas: `.team/capturas/T36-inicio.png`, `T36-calendario.png`.

## Criterio de aceptación

- [x] `plan_blocks (mutates:true)` con compromisos y horas; crea lo que falta y reparte 1–2 h antes, sin choques, fuera de silencio y con tope diario.
- [x] Sirve para cualquier oficio (títulos y espacios vienen del pedido).
- [x] Con T34: navega a Calendario y resalta el primer bloque.
- [x] Pruebas: calendario lleno, fecha límite, «no cabe» sin inventar.
- [x] Seed del estudiante con clases y bloque de estudio para chocar.
- [x] `check.sh` verde.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Horas de silencio | 22:00–07:00 fijas dentro del planificador | T31 (#35) aún no está en `main`; el brief lo permite | Al entrar T31, leer `QuietHours` del API y pasarlo como `quiet` (la firma ya lo acepta) |
| Rama | Apilada sobre `feat/t34-home-agent` | `plan_blocks` usa el bus y el resaltado de T34 | Rebase sobre `main` cuando #39 entre |
| Cierre del modelo | Sin texto final por 429 de Groq | Cuota del proveedor en esta sesión | Repetir en una ventana sin límite; los datos y la UI ya están |

## Preguntas abiertas

- ¿El tope diario (4 h) debe venir de Configuración en vez de un parámetro de la herramienta? Hoy el modelo puede pasarlo, pero no hay ajuste persistido.
- ¿Los bloques creados deben llevar `estimated_minutes` (hoy sí) y algún `recurrence` de repaso espaciado? No pedido; se puede añadir después.

## Limpieza

- API temporal, Vite, `.env.local`, `.env` copiado, `data/` sembrada y temporales borrados; ejemplo temporal eliminado. `git status` limpio. Capturas conservadas. Disco > 15 GB.

## P2 (ronda 1) — #40

- **MAYOR fechas:** `due_date` exige fecha real (`2026-02-31` rechazada) y el tool exige un rango **ayer…hoy+365** antes de cualquier IO; `planWork` además corta el horizonte a 366 días, así que `9999-12-31` no congela. Pruebas: fecha imposible en zod, fecha lejana y pasada rechazadas sin crear nada, planificador con 9999 < 1 s.
- **Tope diario en código:** `planWork` recorta a **240 min/día** aunque el modelo pida 8 h; el esquema limita `daily_max_hours` a 4. Prueba con 480 min → ≤ 240/día.
- **Ids:** `space_id` y `project_id` se validan contra el store antes de planificar; si no existen, error y **cero** escrituras. Prueba por cada caso.
- **Escritura segura:** se planifica primero y solo después se crean pendientes/bloques; si falla una creación, el error enumera los pendientes y bloques ya creados. Prueba de fallo en el segundo `POST`.
- **Límite de 24 bloques por llamada** (motivo «Límite de 24 bloques por plan»); prueba con 60 h.
- **Duplicados:** compromisos con mismo título y fecha se planifican una vez (`ignored_duplicates`). Prueba.
- `check.sh` → **✓** (desktop **139/139**).
