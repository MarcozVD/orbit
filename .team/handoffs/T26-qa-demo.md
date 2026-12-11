# T26 — qa-demo — APROBADO

**Tiempo usado:** ~45 min de 45 · **Rama / commit:** `feat/t26-trade-modules` @ `03a6dee` (PR #27, apilado sobre `#24`) · build fresco en worktree QA `orbit-wt/qa` (fuera del repo), puertos propios 4601/8801/9223, ventana Tauri real (D54).

## Qué se hizo

QA del diff completo de #27, suite completa en build fresco, y **recorrido en ventana de escritorio** de los cuatro oficios con el **seed real** (no API simulada, que era lo único que había probado el builder): tableros por oficio, los 5 módulos, calculadora con las 3 fórmulas, tamaños S/M/L, claro/oscuro y bordes de la calculadora. Además probé la **base combinada con T26a** (`qa/t26-combined` = `03a6dee` + cherry-pick de `7f20b66`) porque #27 no tiene perfiles activos hasta que entre #30.

## Evidencia

- `bash scripts/check.sh` @ `03a6dee` → **exit 0**. Rust 98 passed / 0 failed / 3 ignored; clippy `-D warnings` OK; tipos al día; `pnpm typecheck` OK; `pnpm lint` exit 0; `pnpm test` exit 0 (**desktop 104/104**, incl. las 21 de `test/trade.test.mjs`).
- `bash scripts/check.sh` @ `qa/t26-combined` → **exit 0**, desktop **104/104**. #30 y #27 no se pisan.
- **Ventana Tauri real** (Vite 4601, API 8801, CDP 9223, base sembrada con `orbit seed`), `desktop-t26.mjs` → **24/24 PASS**:
  - onboarding con los 4 oficios; «soy contador» → Hoy = Matriz de obligaciones, Ficha 360 · Cliente, Semáforo de clientes, Plan del día, Tablero, Flujos.
  - Matriz: filas Cliente Demo Alfa/Beta, celdas «2 · pendiente» / «1 · pendiente». Ficha 360: las 2 obligaciones de Alfa («Conciliar movimientos del mes» hoy, «Revisar soportes del cierre» mañana) y «0 de 2 hechos». Semáforo: un renglón por cliente con días («hoy», «5 d»).
  - Calculadora: vacío → lista de errores `role=alert`, no pantalla en blanco; OEE 480/60/1/360/342 → **71,3 %** con rastro (420 min, 0,875, …); fuente Nakajima y «pendiente de validar por un ingeniero industrial» visibles; sin aviso cuando el dato es coherente.
  - Tamaños: Matriz 1129 → 368 (S) → 749 (L) px, guardado en `orbit.board.profile:accountant.today`.
  - Médica: Ficha 360 · Paciente, Semáforo de pacientes, Agenda · citas, Plan, Flujos; pacientes **A. R. / L. M. por iniciales** con «Mostrar nombre», ningún nombre real por defecto; controles «Control de seguimiento — A. R./L. M.» 10:00–10:30 y 11:00–11:30.
  - Calculadora de la médica abre en Dosificación por peso: 20 kg × 15 mg/kg/día ÷ 3 ÷ 50 mg/mL → **2 mL**, con «no reemplaza el criterio clínico» y «Orbit no guarda estos datos».
  - Estudiante: «Semana académica» (lun 07 → dom 13) y «Semana libre».
  - Modo oscuro aplica; **0 errores de consola, 0 respuestas API 4xx/5xx**.
- Bordes, `t26-edge.mjs` → **9/9 PASS**: los 5 módulos aparecen en «Añadir módulo» de cualquier sección; entrada no numérica («abc») → error claro, sin `NaN` en pantalla; negativo donde hay mínimo → «debe ser al menos 1»; decimal con coma («480,5») se lee bien; dato imposible (2000 unidades) → aviso «El rendimiento pasa de 100 %…»; cambio de fórmula a Caída de tensión → corre mono/trifásico y da %; el módulo **sobrevive un reload**; a 1280 de ancho no hay desbordamiento lateral (`scrollWidth 1265 ≤ 1280`).
- Contraste medido en los módulos nuevos (light/dark, texto 10,5 px): Matriz 17 / 15,19; rastro de la calculadora 5,08 / 5,62; «Fuente» 5,89 / 6,68; días del Semáforo 4,76 / 6,6; aviso ámbar 4,67 (light). Todo ≥ 4,5. **Cierra el NO EJECUTADO «medición AA» del builder** para lo nuevo.
- Abogado (paso 2/3, con seed real): Hoy = Plan, Vence pronto, **Semáforo de procesos**, **Ficha 360 · Proceso** (Pérez vs. Gómez), Agenda · audiencias, Flujos, Chat; «Ver cálculo» desde el Semáforo abre **«Cómo se calculó»** con norma «CGP, art. 318 · Recurso de reposición», el texto «3 días hábiles desde el 04/12/2026 vence el 10/12/2026… se excluyó el 08/12/2026 (Inmaculada Concepción)» y la lista de días contados/excluidos.
- Revisión de diff: `lib/formulas.ts` es un intérprete aritmético propio (**sin `eval` ni `new Function`**), sin `fetch` nuevo, sin `innerHTML`, sin secretos; `data/trade-formulas.json` con `source` y `validation` en las 3 fórmulas; sin cambios en `crates/*` ni en `CONTRATOS.md`; las pruebas existentes solo se **refuerzan** (se añade `workflows` a las aserciones, no se borra ninguna).

## Criterio de aceptación

- [x] Onboarding «soy contador» y «soy médica» arma su tablero propio — verificado en ventana Tauri real sobre la base combinada con T26a (sin T26a los perfiles no están disponibles, como avisó el builder).
- [x] Los 5 módulos funcionan con datos del seed — Matriz, Ficha 360, Semáforo, Semana académica y Calculadora con datos reales del seed; claro y oscuro; tamaños S/M/L probados en la Matriz.
- [x] Pruebas por renderer — `test/trade.test.mjs` (21) + `desktop 104/104`.
- [x] `bash scripts/check.sh` verde — exit 0 en `03a6dee` y en la base combinada.
- [x] Capturas `.team/capturas/T26-qa-*.png` (contador, médica, estudiante en oscuro, abogado, calculadora OEE/tensión/dosis, «Ver cálculo» desde el Semáforo, contador a 1280).

## Ruta de demo

- Pasos verificados: 2 (contador y médica de pasada; abogado con Ficha 360 y Semáforo) y 5 (Semana académica en el tablero del estudiante). Estado: **verde en lo que toca a T26**.
- Paso 3 mejora con T26: el «Ver cálculo» del Semáforo muestra norma y días excluidos con el seed real.
- La regresión de #24 sigue: a 1280×800 (ventana por defecto de Tauri) el tablero sale apilado. Ya escalada al líder en `.team/canal.md` (03:58). T26 no la empeora y todos los módulos siguen legibles y sin desbordar.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno en el PR. | Los cinco atajos del builder (`todayBoxes` por id, tableros guardados, fórmulas pendientes de validar, Semáforo/Matriz derivados de `items`/`projects`, fichas sin probar con perfiles reales) están **declarados con `HUECO`** y los tres primeros los verifiqué. | — |

Atajos propios de QA (no del builder): el harness Playwright vive fuera del repo (`%TEMP%/opencode/qa-t26/`); cuatro aserciones mías estaban de más (nombre largo de la tarjeta «Estudiante de ingeniería de sistemas», tercera obligación que es de Beta, «Agenda · citas» en minúscula, SÁB/DOM en mayúsculas) y las corregí yo; no son hallazgos.

## Preguntas abiertas

- Ninguna para el líder. Orden de merge indiferente: #30 y #27 compilan y pasan juntos (verificado).

## Para huecos (no bloqueante)

1. **Un tablero guardado antes de T26 oculta los módulos nuevos** (`IMPORTANTE` de demo, no de código): el Hoy se guarda por perfil en localStorage; con un `orbit.board.profile:<id>.today` viejo, Matriz/Ficha 360/Semáforo no aparecen hasta «Restablecer». Reproducido: la base nueva abrió con el Hoy de contador de la corrida anterior y sin módulos nuevos. Para grabar: perfil nuevo o «Restablecer» antes del take; o declararlo en `HUECOS.md` como ya hace el builder.
2. **Calculadora: entrada no numérica se reporta como «Falta «…»»** (`SUGERENCIA`): `lib/formulas.ts:177-179` trata `NaN` como ausente. Un texto como «abc» debería decir «no es un número». No afecta la demo (el campo es decimal y el mensaje frena igual).
3. **Contraste heredado en oscuro**: el botón «Ver cálculo» (variante `soft`) sigue en 3,96 en oscuro, también dentro de los módulos nuevos. Es el hallazgo ya conocido de T23/T26a, no de este PR; la grabación final es en claro (D20).
4. **Aviso ámbar en oscuro** no medido (solo claro, 4,67). Bajo, y el aviso solo aparece con datos imposibles.

## Limpieza

- App de escritorio (PID 29964 / ventana propia `app.orbit.qa.t26`), Vite 4601 y CDP 9223 detenidos al cerrar. Base temporal `target/qa-t26.sqlite` propia. `git status` del worktree solo con logs de QA sin seguimiento; nada del árbol del builder tocado.
