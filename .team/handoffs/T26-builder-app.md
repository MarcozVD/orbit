# T26 — builder-app — HECHO (a la espera de T26a para verlo con perfiles reales)

**Rama / commit:** `feat/t26-trade-modules` (desde `feat/t23-section-boards`, PR apilado sobre #24).

## Qué se hizo
Cinco cajas nuevas, en el catálogo «+ Añadir módulo» de cualquier sección (D52):
1. **Ficha 360** (`entity`): todo de un proyecto (proceso, cliente, paciente): vencimientos con «Ver cálculo», citas y bloques, tareas y notas. Elige el proyecto (o toma el del elemento seleccionado). **Paciente: iniciales por defecto** (L4.10), con «Mostrar nombre».
2. **Semáforo** (`semaphore`): un renglón por proyecto con su vencimiento abierto más cercano, días restantes (rojo ≤ 3 d o vencido, ámbar ≤ 14 d, verde después) y «Ver cálculo» cuando el motor lo guardó.
3. **Semana académica** (`week`): rejilla lun–dom con los bloques del asistente (✓ aceptado, ○ sugerido) y lo que vence cada día, más «Plan de estudio» (bloques y horas por materia junto a la cuenta atrás de su próximo vencimiento).
4. **Matriz de obligaciones** (`matrix`): filas = proyectos (clientes), columnas = 6 meses (navegables), celdas = obligaciones con su estado (pendiente, cumplida, vencida). Sin tabla DIAN ni datos propios: si no hay ítems, estado vacío que explica que se llena a mano o con el asistente.
5. **Calculadora de oficio** (`tradecalc`): fórmulas como datos (`src/data/trade-formulas.json`), evaluadas por un intérprete aritmético propio (`lib/formulas.ts`, **sin `eval`**), con rastro de cada paso con los valores puestos, fuente y estado de validación. Tres reales: **OEE**, **caída de tensión** (cobre, mono/trifásico) y **dosificación por peso**. Sin valores de ejemplo precargados.

**Tableros por oficio** (`todayBoxes` en `board/sections.ts`, sección Hoy): abogado = base + Semáforo + Ficha 360; estudiante = base + Semana académica; contador = Matriz, Ficha 360, Semáforo, Plan del día, Kanban; médica = Ficha 360, Semáforo, Agenda, Plan del día. Los nombres de pacientes salen como iniciales también en Plan, Agenda, Vence pronto, Semáforo y Matriz.

## Evidencia
- `bash scripts/check.sh` → verde. Pruebas nuevas `apps/desktop/test/trade.test.mjs` (21): evaluador, las 3 fórmulas con cifras comprobadas a mano, validación de entradas, semáforo, ficha, semana, plan de estudio, matriz, máscara de iniciales, tableros por oficio sin solapes.
- Navegador (Chromium, API simulada con 4 perfiles y datos de prueba, **no** el seed real): los 4 tableros en claro y oscuro, 0 errores de consola; calculadora (20 kg · 15 mg/kg/día · 3 tomas · 50 mg/mL → 2 mL) y diálogo «Ver cálculo». Capturas `.team/capturas/T26-{abogado,estudiante,contador,medica}-{claro,oscuro}.png`, `T26-calculadora-oficio.png`, `T26-ver-calculo.png`.

## Atajos tomados
| Dónde | Qué | Por qué | Cómo taparlo |
|---|---|---|---|
| `board/sections.ts` `todayBoxes` | El tablero de cada oficio vive en el código, por id de perfil (`HUECO`) | `Profile` no trae módulos; añadirlo es cambio de contrato (R1 §5.4) | Campo `default_modules` en el perfil |
| Tableros ya guardados | Un Hoy guardado antes de T26 no muestra los módulos nuevos | Se guarda por perfil en localStorage | «Restablecer» (o perfil nuevo) |
| Fórmulas (`trade-formulas.json`) | Estado «pendiente de validar por un profesional» (L5.1); límite 3 % de caída de tensión citado como referencia | No hay un validador del oficio en el equipo | Revisión por un ingeniero electricista / industrial / profesional de la salud |
| Semáforo, Matriz | Derivados de `items` y `projects`; no hay tipo «obligación» ni «documento» | Sin entidades nuevas (D52) | Entidad propia post-hackatón |
| Fichas de contador y médica | Sin probar con los perfiles reales | T26a (builder-nucleo) aún no los activa: hoy `available: false` y sin espacios | Repetir el recorrido «soy contador» / «soy médica» cuando entre T26a |

## NO EJECUTADO
- Onboarding «soy contador» / «soy médica» sobre el seed real (depende de T26a).
- Ventana Tauri y `pnpm demo --ui`: el puerto 1420 lo ocupa un vite de otra copia del repo.
- Medición de contraste AA de las cajas nuevas (usan los mismos tokens que las demás).

## Actualización tras el merge de main (7841e6e)
- `git merge origin/main` hecho; conflictos solo en `sections.ts` y `modules.tsx` (unión de claves: `workflows` + los cinco módulos de oficio). `check.sh` verde.
- Caja **Flujos** añadida al Hoy de abogado, contador y médica (el estudiante y el tablero genérico quedan igual). Pruebas de tableros actualizadas.
- Navegador (API simulada): contador y abogado en claro y oscuro, 0 errores; 6 y 7 cajas.
- Sigue sin probarse con el seed real: contador y médica están `available: false` en main (falta T26a) y los puertos 1420/8765 los ocupa otra copia.
