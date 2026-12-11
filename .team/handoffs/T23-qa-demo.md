# T23 — qa-demo — RECHAZADO

**Tiempo usado:** ~150 min (timebox de QA) · **Rama / commit:** `feat/t23-section-boards` @ `fdd721d` (base `main` `9c60e8e`, PR #24, MERGEABLE/CLEAN; CI `check` SUCCESS)
**Vuelta con el builder:** FALLO en `.team/canal.md` a las 02:42. **No llegó `CORREGIDO`** ni commit nuevo en la rama hasta el cierre (03:1x). Persisten los BLOQUEANTES; no hay segunda pasada.

## Qué se hizo
- Copia de QA `orbit-wt/qa` en `fdd721d`; instalación con lockfile; `bash scripts/check.sh` (log `t23-check-fdd721d.log`).
- Arnés Playwright de humo (51 comprobaciones: fixture con la forma de `crates/cli/src/seed.rs`, API simulada por ruta) en 1280, 1920 y 900, teclado, arrastre, tirador, maximizar, persistencia por perfil/sección, localStorage corrupto, Configuración/Sobre mí/Cuenta, chat compartido, contraste, API caída y 25 muestras de temblor.
- **Ventana Tauri real** (obligatorio del brief): exe de la rama en mi copia, API embebida en 8801 (base de datos sembrada en temporal), Vite en 4601, WebView2 con CDP y zoom 100 %. Medido a 1280×800 (ventana por defecto de `tauri.conf.json`), 1440×900 y 1920×1080, con captura.
- Revisión de diff: seguridad, contratos, H2/H3/H4, L3.1/L3.4/L5.3, dependencias, pruebas.

## Evidencia
- `bash scripts/check.sh` → **EXIT 0**: Rust 92 (28 bins), shared 3/3, deska 10/10, desktop 66/66; clippy `-D warnings` y tipos generados al día.
- `node smoke.mjs` (navegador, 1280/1920/900) → **45/51**; fallos: `A1b`, `N2` (foco del Chat arrastra el tablero), `N1` (1280 apilado), `G1`/`G1b` (contraste oscuro 3.96), `C6b` (orbe tapa el tirador de esquina).
- Tauri real, **1280×800** (por defecto): `innerWidth 1280`, tablero `clientWidth 990`, `grid=false` (una columna), tras armar Hoy `scrollTop 1118` y primer módulo en `top −1044`; foco en `TEXTAREA:Pregúntale algo a Orbit…`. Captura `T23-qa-tauri-1280x800.png`.
- Tauri real, **1920×1080**: `grid=true`, tablero 1614 px, Calendario+Chat+Procesos lado a lado, **25/25 muestras idénticas** de cajas y tablero, 0 barra horizontal, 0 errores de consola. Capturas `T23-qa-tauri-1920x1080.png` y `T23-qa-tauri-1920x1080-calendario.png`.
- Tauri real, **1440×900**: `grid=true`, `scrollTop 0` y `top 74` con el foco en el Chat → el salto del punto 2 es síntoma del apilado, no del foco solo.
- `C4` teclado: abrir ⋯ con Enter y «Mover a la derecha» con flechas cambia la caja (`x 0 → 1`, guardado). `C3` tamaño Grande `w=8` (798 → 1069 px). `C6` tirador 528×420 → 528×516. `C7/C8` maximizar/restaurar. `D1–D4` persistencia por perfil/sección y datos corruptos. `E1–E7` Configuración/Sobre mí/Cuenta y «Restablecer los tableros». `F1/F2` orbe y caja Chat con el mismo estado «Asistente sin conectar». `K1` API caída → estado de error con «Reintentar», sin pantalla en blanco. `L1/L2` 0 errores de consola y 0 endpoints no previstos.

## Criterio de aceptación (brief T23)
- [x] Hoy, Bandeja, Calendario, Agentes, cada espacio y proyecto abren su tablero por defecto — `B` 2/2/2/4/4 cajas.
- [ ] En Calendario se añade Chat y Kanban al lado y se mueven/redimensionan/persisten — **a 1920 sí** (`C1–C10`, Tauri real), **a 1280×800 no se puede montar**: el tablero está apilado (ver BLOQUEANTE 1).
- [x] Cajas sin pestañas, menú de tamaño, quitar, maximizar y alternativa por teclado — `C1–C10`, `C4`.
- [x] Configuración, Sobre mí y Cuenta sin datos falsos; «Cambiar plan» desactivado y explicado — `E1–E7`.
- [x] `check.sh` verde y pruebas de persistencia por sección — 66/66 desktop; `scroll.test.mjs` nuevo.
- [x] Capturas del builder presentes; añadidas `T23-qa-*` (navegador y Tauri).
- [ ] Temblor a 1280×800 y 1920×1080 con ambas barras — **1920 estable en Tauri real**; **1280 NO EJECUTADO como escenario**: sin rejilla no hay Calendario a la derecha ni barra horizontal (BLOQUEANTE 1).
- [ ] Claro/oscuro con contraste AA — oscuro **3.96** en «Ver cálculo» (13 px, `rgb(91,131,235)` sobre `rgb(31,42,74)`); claro mínimo 4.67. **Pre-existente en `main`** (token `soft` idéntico), no del diff.
- [x] 0 errores de consola en navegador y en Tauri real.
- [ ] Textos de interfaz vía i18n (L3.1 [O]) — `SectionBoard.tsx` usa `t()` **0 veces**; `sections.ts` también escribe títulos en duro. Claves `board.*`/`section.*` añadidas a `i18n.ts` sin usar.

## Ruta de demo
- Pasos 2, 3, 5 y 6 tocados. **`main` (`9c60e8e`) sigue como estaba** (este PR no ha entrado); el riesgo es si #24 entra: a 1280×800 (ventana por defecto) el tablero de Hoy abre apilado y desplazado al Chat, y el Calendario no puede mostrar Chat/Kanban al lado.
- Paso 6b sigue 🔴 por Deska real (H4), sin cambios.

## Atajos tomados (del builder; declarados, no son fallo)
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `PageViews.tsx` / `config.ts` | «Cambiar plan» desactivado, sin panel de planes | landing sin publicar; falta plugin opener | `VITE_ORBIT_LANDING_URL` + opener (T24) |
| `PageViews.tsx` | Configuración sin avisos/horas de silencio | la API no los expone | T22/T13 |
| `sections.ts` | Calendario por defecto sin Chat/Kanban al lado | se añaden a mano | ajustar `defaultBoxes("calendar")` |
| contraste AA / ventana Tauri | no medidos por el builder | tiempo | esta QA los midió: contraste oscuro falla (pre-existente), Tauri estable a 1920 |

## Para huecos
1. **Contraste AA oscuro 3.96** en «Ver cálculo» (`packages/ui/src/today/DeadlineCard.tsx:51`, `Button variant="soft"` → `bg-accent-soft text-accent`; `packages/ui/src/components/button.tsx:15`). Pre-existente en `main`; 13 px exige 4.5. Afecta a la demo solo si el tema oscuro muestra «Vence pronto» con cálculo; severidad media.
2. **El orbe tapa el tirador de esquina** (`packages/ui/src/assistant/AssistantLauncher.tsx:37`, `fixed bottom-5 right-5 z-[1900]`) cuando una caja cae justo en la esquina inferior derecha; no se puede redimensionar desde ahí. Pre-existente el orbe, nuevo el choque con cajas. UX, baja.
3. **Falta prueba del umbral de ancho**: `scroll.test.mjs` guarda el CSS pero nada protege “1280 = rejilla / <1024 = columna”; por eso pasó la regresión. Añadir prueba pura sobre el umbral (ventana) además de la de navegador.
4. **Títulos de módulo con alcance**: el módulo Kanban añadido en Calendario se titula «Procesos» (nombre del espacio), no «Tablero» (`sections.ts` `MODULE_TITLES` vs cabecera con alcance). Confunde poco; decidir si es intencional.

## Preguntas abiertas
- ¿“Por debajo de 1024 px” es de ventana (como `main`, `(max-width: 1023px)`) o del contenedor? El brief de QA pide rejilla a 1280×800 y la ventana Tauri por defecto es 1280×800; QA lo interpreta como **ventana**.
- ¿Quién arregla el contraste del token `soft` si es pre-existente (fuera de builder-app)?

## Limpieza
- Detenidos: `orbit-desktop` (Tauri), Vite 4601, CDP 9223, API embebida 8801; borrado el directorio temporal de la base de datos. `git status` de la copia de QA: solo logs del arnés (sin tocar el árbol del builder).
- No se tocó el puerto 1420 (web de la persona) ni `.team/` del worktree del builder.
