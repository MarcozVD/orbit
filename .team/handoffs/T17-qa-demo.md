# T17 — qa-demo — APROBADO

**Rama / commit:** `feat/t17-deska` @ `abc5658` (PR #23) · **QA:** relevo (Claude), familia distinta del builder (Codex/GPT).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree temporal `orbit-wt/qa-t17` (detached, build fresco, eliminado al terminar). Deska real no instalada: no probada (por instrucción del líder).

## Qué se hizo

`pnpm install --frozen-lockfile`, pruebas del panel, typecheck, build Vite, lint/typecheck/test JS del repo, inspección de `dist/` (red) y un humo propio fuera del repo (`%TEMP%/qa-t17-smoke/smoke.mjs`) que llama `createActions(...).run()` con el motor TS cargado desde los JSON reales de `rules/`. El diff con `origin/main` no toca Rust (`crates/`, `Cargo*`, `*.rs`: ninguno), así que no se ejecutó `scripts/check.sh` completo.

## Evidencia

- `pnpm --filter orbit-deska test` (`node --test`) → **10 pruebas, 10 pasan, 0 fallan**: los 7 casos de `rules/tests` (`calendar-units.json`, `cgp-business-days.json`) comparan `due_date`, `norm` y `excluded_days` exactos; más reglas con nombre, despacho de las 3 acciones vía SDK simulado con validación contra los esquemas de `panel.json`, y escrituras concurrentes.
- `tsc --noEmit` (deska) → exit 0. `pnpm lint` (eslint + lint-repo) → exit 0. `pnpm typecheck` repo → OK. `pnpm test` repo → desktop 44/44, deska 10/10.
- `pnpm --filter orbit-deska build` → `dist/` con `panel.json` (3,7 KB), `index.html`, JS 272 KB, CSS 20 KB, 2 fuentes woff2. `index.html` solo carga `/__deska/sdk.js` y `./assets/*`. **0 `fetch(`** en el bundle; las URL que aparecen son de metadatos `source` de los JSON de festivos y namespaces SVG/React, no peticiones.
- `panel.json`: `sdk: 4`, `permissions: ["agent"]`, sin `network`, 3 acciones (`compute_deadline` read, `list_today` read, `add_item` write); todos los strings con `maxLength`, el array con `maxItems: 80`, `additionalProperties: false`.
- **Humo con reglas reales** (salida resumida):
  - `compute_deadline {start_date:"2026-12-07", rule_id:"reposicion"}` → `ok, due_date "2026-12-11"`, norma CGP art. 318, explica la exclusión del 08/12 (Inmaculada Concepción). Igual `apelacion-auto` y `ejecutoria` → 2026-12-11; `contestacion-verbal` → 2027-01-27.
  - `reposicion` desde 2026-12-18 → 2027-01-14 (vacancia judicial, 24 días excluidos). 10 `calendar_days` → 2026-12-17. 1 `months` desde 2026-11-30 → 2027-01-12 (13 días excluidos).
  - Errores limpios (`ok:false` + mensaje en español, sin excepción): fecha `07/12/2026`, regla `nope`, `__proto__`, `constructor`, `amount: 1.5`, `unit: "years"`, falta `calendar`, `null`, año sin datos (2028).
  - `list_today {}` → `{ok, date:"2026-12-10", total:0, items:[]}`; con clave extra → `Entrada no válida`.
  - `add_item {title:"Radicar: memorial / 50% ñ"}` → `ok`, `revision` hex 32. Rechaza (`invalid`): 161 caracteres, `\n`, U+202E, número, clave extra, `{}`.
  - 100 altas de 150+ caracteres → `list_today` `total 101`, `items 80`, JSON 16,5 KB (< 65 536).

## Criterio de aceptación

- [x] Casos de `rules/tests` verdes en TS (7/7, mismos fixtures que el motor Rust).
- [ ] Panel cargado en Deska real — NO EJECUTADO (Deska no instalada; declarado por el builder).
- [ ] Agente de Deska llama `compute_deadline` — NO EJECUTADO (ídem). Por SDK simulado y humo: correcto.
- [x] README «Orbit en Deska». `check.sh`: no requerido (PR sin Rust); lint/typecheck/test JS verdes.

## Hallazgos

Sin BLOQUEANTE.

1. **MAYOR** — Paso 6b del guion sigue sin evidencia real: falta captura `.team/capturas/T17-*.png` y log de un agente de Deska llamando `compute_deadline`. No frena el merge (atajo declarado como NO EJECUTADO), pero el paso no puede ponerse 🟢 en `DEMO.md` hasta probarlo en Deska (H4).
2. **MAYOR** — Brief punto 4 pide «script que empaqueta la carpeta»: no existe (`apps/deska/package.json:7-11` solo `build`/`preview`/`typecheck`/`test`). El README indica cargar la carpeta `dist/` directamente, lo que puede bastar si Deska no exige zip. Confirmar con la doc de Deska o añadir `pack`.
3. **SUGERENCIA** — `apps/deska/public/panel.json:83-91`: `add_item` no declara `output` mientras las otras dos sí; devuelve `{ok, revision}` o `{ok:false, error:"invalid"|"failed"}` (`apps/deska/src/actions.ts:105,110`), códigos distintos al resto de acciones (mensaje en español). Declarar el esquema y unificar errores ayuda al agente que llama.
4. **SUGERENCIA** — `apps/deska/src/actions.ts:100`: `list_today` con `input` `undefined` devuelve `Entrada no válida`. Si Deska envía la acción sin input para un esquema vacío, fallaría. Aceptar `undefined` como `{}`.
5. **SUGERENCIA** — `apps/deska/src/main.tsx:108-115`: si `deska.ready()` rechaza, no se llama `render()` → panel en blanco (solo un `console.warn`). Renderizar con estado de error.
6. **SUGERENCIA** — `apps/deska/src/actions.ts:87`: el título se guarda dentro de la clave de storage (~60 + 160 caracteres). Si Deska limita longitud de clave, fallaría como `failed`. Sin acción para completar o borrar pendientes.
7. **SUGERENCIA** — Datos: festivos solo 2026-2027 (`rules/co/holidays/`); términos que cruzan a 2028 devuelven error claro. HUECO de datos, no de código.

## Ruta de demo

- Paso 6b: 🔴 pendiente de Deska real (código listo y verificado fuera de Deska). No toqué `DEMO.md` (estado lo actualiza quien pruebe en Deska).

## Para huecos

- Hallazgos 2–7 como HUECO no bloqueante.
- Probar en Deska real: cargar `apps/deska/dist/`, captura, y `panel_action compute_deadline {start_date:"2026-12-07", rule_id:"reposicion"}` → `2026-12-11`.

## Limpieza

Worktree `orbit-wt/qa-t17` eliminado con `git worktree remove --force`; script de humo en `%TEMP%/qa-t17-smoke/` (fuera del repo).

---

## #25 (empaquetado) · 2026-12-11 01:05 · APROBADO — `cf5e3ba`

**Rama:** `fix/t17-deska-package` @ `cf5e3ba` (base `75bf60b`) · **Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree temporal `%TEMP%/opencode/qa-t17-wt` (detached, `pnpm install --frozen-lockfile`, target propio), Chromium 1255 headless con `window.deska` simulado servido en local. **Sin Deska real** (declarado por el builder). Revisado el diff `75bf60b..cf5e3ba` (7 archivos).

### Reproducido
- `pnpm --filter orbit-deska test` → **10/10**, incluidas las dos aserciones nuevas: `list_today` sin `input` → `total:1`; con `null` → `ok:false`.
- `pnpm --filter orbit-deska run package` **dos veces** → exit 0; `apps/deska/orbit-lite.zip` 234.861 B. Extraído y comparado por SHA-256: **6 archivos, mismo listado y 0 diferencias** con `dist/`; `panel.json`, `index.html` y `assets/` en la raíz. `tar -tf` confirma `panel.json` en raíz.
- Humo propio `%TEMP%/opencode/qa-t25/smoke.mjs` (servidor local + SDK simulado): **18/18**.
  - Cálculo `2026-12-07 + reposicion` → «Vence el 11/12/2026», norma art. 318, exclusión del 08/12; `2026-12-18` → 14/01/2027 (vacancia).
  - `add_item` aparece en Hoy y persiste tras recargar; `agent.action compute_deadline` → `{ok:true,due_date:"2026-12-11"}`; `list_today` sin input → `{ok:true,total:1}`; con `null` → `ok:false`.
  - `ready()` rechazado → panel **no** queda en blanco: mensaje «Deska no pudo iniciar el almacenamiento…», «Agregar» deshabilitado y calculadora operativa; sin SDK → «Abre el panel en Deska…».
  - 0 peticiones externas, 0 errores de consola, 330 px sin desbordamiento.
- `bash scripts/check.sh` @ `cf5e3ba` → **✓ check passed**, EXIT=0: Rust 90 pruebas en 28 binarios, clippy `-D warnings`, tipos al día, typecheck y lint limpios, shared 3/3, deska 10/10, desktop 44/44.
- `git check-ignore apps/deska/orbit-lite.zip` → ignorado (`.gitignore:14`), no se commitea (L6.2).

### Criterio de aceptación (T17)
- [x] Casos de `rules/tests` verdes en TS (7/7 dentro de los 10).
- [x] Paquete Vite + script `package` + README «Orbit en Deska» (comando único y salida del ZIP comprobados).
- [x] `check.sh` verde.
- [ ] **Panel/agente en Deska real** — NO EJECUTADO: no hay captura `T17-*` ni llamada MCP real. Se mantiene MAYOR; el paso 6b sigue 🔴 (H4).

### Hallazgos
Sin BLOQUEANTE.
1. **MAYOR (se mantiene de #23)** — Paso 6b sin evidencia real en Deska: el ZIP y el panel están listos, pero el video no puede marcar 6b hasta cargarlo y probar `compute_deadline` por MCP.
2. **SUGERENCIA** — `README.md:64` exige Deska ≥ 1.26 (SDK 4), pero el builder solo encontró el instalador 1.16.0 en la máquina. Confirmar la versión instalada antes de grabar 6b.
3. **SUGERENCIA** — `apps/deska/scripts/package.mjs:13`: el staging `.orbit-package-*` vive dentro de `apps/deska`; si el proceso muere antes del `finally`, queda una carpeta sin ignorar. Añadirla a `.gitignore` o usar `os.tmpdir()`.
4. **SUGERENCIA** — El ZIP no es bit-reproducible (el rebuild cambia mtimes y el ZIP guarda timestamps); el contenido sí es idéntico. No afecta a Deska.

### Ruta de demo
- Paso 6b: 🔴 (sin Deska real). `DEMO.md` actualizado con hora.

### Para huecos
- Hallazgos 2–4; el 1 va al líder/coordinación para la prueba real en Deska.

**Veredicto: APROBADO** para #25 @ `cf5e3ba`; el integrador puede mergear. El paso 6b queda pendiente de la prueba real en Deska, fuera del alcance de este PR.
