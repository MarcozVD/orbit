# T17 — builder-nucleo — HECHO

**Tiempo usado:** ~12 min de 240 tras el desbloqueo · **Rama / commit:** `feat/t17-deska` / `abc5658` · **PR:** [#23](https://github.com/MarcozVD/orbit/pull/23).

## Qué se hizo

- `apps/deska` genera Orbit Lite como carpeta Vite con `panel.json` y recursos locales. La calculadora TypeScript incorpora festivos, vacancia y términos desde los JSON de `rules/`.
- El panel muestra el vencimiento explicado y los días excluidos. Hoy lista y agrega pendientes en hora de Bogotá mediante `deska.storage`. Cada alta tiene una clave propia para evitar sobrescrituras entre copias del panel.
- MCP declarado con SDK 4. `compute_deadline` y `list_today` leen; `add_item` escribe. La app usa el mismo motor para el formulario y para el agente. README incluye compilación, carga y llamada de ejemplo.

## Evidencia

- `pnpm --filter orbit-deska test` → 10 verdes, incluidos los siete casos de `rules/tests`, validación de acciones y escrituras simultáneas.
- `pnpm --filter orbit-deska build` → `apps/deska/dist/` con manifiesto, entrada, JS, CSS y dos fuentes, 437.704 bytes.
- `bash scripts/check.sh` → exit 0. Build y pruebas Rust, Clippy, tipos sin cambios, typecheck, ESLint y pruebas JS.
- Edge con SDK simulado → cálculo y festivo excluido, tres acciones, recarga con persistencia de la prueba, tema oscuro y ancho de 330 px sin desborde. Cero solicitudes externas. Inspección visual en 620 y 390 px sin avisos.

## Criterio de aceptación

- [x] Casos de `rules/tests` pasan en TypeScript.
- [x] Paquete Vite, manifiesto y README «Orbit en Deska».
- [x] `check.sh` verde y PR abierto.
- [ ] NO EJECUTADO en Deska real. Instalar una versión compatible con paneles y SDK 4, cargar `apps/deska/dist/`, abrir Orbit Lite en el lienzo, probar las tres acciones y verificar persistencia tras cerrar y volver a abrir. Guardar captura `.team/capturas/T17-*.png`.
- [ ] NO EJECUTADO en Deska real. Desde una tarea local supervisada, pedir a un agente que descubra el panel y llame `compute_deadline` por MCP con `{ "start_date": "2026-12-07", "rule_id": "reposicion" }`. Verificar `due_date: "2026-12-11"` y guardar captura o log. Repetir con el panel cerrado para probar la página oculta si la versión lo admite.

## Ruta de demo

- Paso 6b pendiente de validación en Deska real. La prueba de Edge usa un SDK simulado y sirve como evidencia de desarrollo.

## Atajos tomados

Ninguno.

## Preguntas abiertas

- Instalación y prueba real en Deska a cargo de la coordinación del líder.

## Limpieza

- Vista previa detenida, capturas temporales de Edge retiradas y worktree limpio. El paquete local queda en `apps/deska/dist/`.

## Seguimiento de QA y Deska real · 2026-12-11

**Rama / commit:** `fix/t17-deska-package` / `cf5e3ba` · **PR:** [#25](https://github.com/MarcozVD/orbit/pull/25) · **Base:** `75bf60b`.

- [x] MAYOR de empaquetado. `pnpm --filter orbit-deska run package` generó `apps/deska/orbit-lite.zip` dos veces en Windows. Los seis archivos coinciden byte por byte con `dist/`. `panel.json` e `index.html` están en la raíz del ZIP. README actualizado.
- [x] Sugerencias de costo bajo. `list_today` admite un `input` omitido y sigue rechazando `null` y claves extra. Si falla `deska.ready()`, Hoy explica el problema y la calculadora sigue operativa. Diez pruebas del panel y `scripts/check.sh` verdes. Prueba en Edge con SDK simulado confirmó la recuperación visual.
- `add_item` mantiene la respuesta de escritura exigida por Deska. El manifiesto rechaza `output` para escrituras. La clave de almacenamiento ocupa hasta 220 caracteres de los 256 admitidos por el SDK. Quedan fuera de este parche la gestión de pendientes y los calendarios posteriores a 2027. [MCP para paneles](https://deska.dev/es/docs/panel-mcp) · [Referencia del SDK](https://www.deska.dev/docs/panel-sdk).
- [ ] NO EJECUTADO. La persona informó que instaló Deska. El ejecutable no aparece en Inicio, procesos, registros de instalación ni rutas de esta sesión. Solo se ubicó la caché del instalador 1.16.0. La herramienta gráfica `node_repl` requerida por `computer-use` tampoco está expuesta en esta sesión. Se pidió la ubicación de la instalación.
- [ ] Pendiente cargar el panel real y ejecutar «¿cuándo vence un recurso de reposición notificado hoy?» desde una tarea supervisada. Para el 11/12/2026 en Bogotá, el motor devuelve `2026-12-16`; este resultado se comprobó fuera de Deska. Guardar evidencia real en `.team/capturas/T17-deska-*.png`. Paso 6b pendiente. El ZIP queda local y la revisión de Deska sigue sin solicitarse.
