# T4a — qa-demo — APROBADO

**Tiempo usado:** ~35 de 45 min · **Rama / commit:** `feat/t4-ui` @ `d98fcdd` (PR #2, último commit tras D24) · copia limpia `orbit-wt/qa-t4` (detached).
**Entorno:** Windows · node 22.19 · pnpm 10.33 · Playwright chromium 1255 · playground en `http://127.0.0.1:5183` (puerto propio, `127.0.0.1`).

## Qué se hizo
Instalación en limpio (`pnpm --dir packages/ui install --ignore-workspace`), `tsc --noEmit`, arranque del playground y pruebas de humo automatizadas con Playwright (`qa-smoke.mjs`, en la copia temporal): estados ready/loading/empty/error, claro/oscuro sin recargar, panel «Ver cálculo», desborde a 1280 y 1920, foco de teclado, y consola/errores de página. Revisión del diff completo (`git diff origin/main...HEAD`, 35 archivos, todos en `packages/ui/`). Revisión del último commit `d98fcdd` (D24: contenido principal dentro de una tarjeta).

## Evidencia
- `pnpm --dir packages/ui install --ignore-workspace` → `Done in 19.6s` · `npx tsc --noEmit` → **exit 0** (0 errores).
- `pnpm --dir packages/ui dev` → `VITE v8.4.2 ready in 590 ms` → `http://127.0.0.1:5183/`.
- Smoke Playwright (todos **PASS**, 0 errores de consola/página):
  - `ready: sidebar + Hoy header visible` · `2 deadline cards with Ver cálculo`.
  - `Ver cálculo opens calculation panel (L8.2)` → panel con «Norma», «Días contados», «Días excluidos», «Vence».
  - `dark toggle switches without reload` → `dark=true body=rgb(20,20,22)`.
  - `state=loading|empty|error` → cada uno muestra su estado (skeleton / «Día despejado» / «No pudimos cargar tu día» + «Reintentar»).
  - `no horizontal overflow @1920` → 1920/1920 · `@1280 (colapsado)` → 1280/1280.
  - `keyboard focus` → `BUTTON outline=solid 2px`.
- `git diff --name-only origin/main...HEAD` → nada fuera de `packages/ui/`.
- Revisado también el commit nuevo `d98fcdd`: la tarjeta grande (radio `rounded-frame`, `bg-surface`) envuelve el contenido, `topBar` fuera de la tarjeta, sin regresión en las pruebas de humo.
- Capturas del builder presentes en `.team/capturas/T4-hoy-{claro,oscuro,calculo,claro-1280,carga,error,vacio}.png`.

## Criterio de aceptación (del brief T4)
- [x] `pnpm --dir packages/ui dev` muestra Hoy; claro/oscuro cambia sin recargar — verde (playground + smoke).
- [x] `tsc --noEmit` sin errores — exit 0.
- [x] Capturas claro y oscuro a 1920×1080 sin desbordes — presentes; reproducido sin desborde a 1920 y 1280.
- [x] Panel de cálculo con norma, días contados y excluidos — verde (L8.2).
- [x] Estados vacío/carga/error presentes — verde (L8.1).
- Extra comprobado: teclado/foco visible (L8.3), sin desbordes (L8.4), datos de ejemplo etiquetados (H3), nada técnico en la ruta principal — Agentes vive en su grupo propio (H10), licencias en `THIRD_PARTY.md` (L9.1), sin tocar nada fuera de `packages/ui/`.

## Hallazgos
Ninguno `BLOQUEANTE`. Todo lo demás es no bloqueante (ver §Para huecos).

## Ruta de demo
- Pasos 2–5: el **sistema de diseño** (Hoy, shell, claro/oscuro) queda listo y en verde como base. `DEMO.md` **sigue 🔴** en 2–5: el paso 2 necesita onboarding/voz y el paso 3–5, backend real (T2/T5). El playground usa datos de ejemplo etiquetados (H3), por lo que **no** pone ningún paso en verde (H4). No se edita el estado de `DEMO.md`.

## Atajos tomados por el builder (revisados)
| Atajo | Declarado | Comentario |
|---|---|---|
| Fixtures de ejemplo (`playground/fixtures.ts`) | sí (H3) | Etiquetados «ejemplo»/«datos de ejemplo» en cabecera, barra del playground y perfil. Cálculos «ilustrativos, no validados» — declarado. OK. |
| Tipos locales en `src/types.ts` | sí (`// HUECO: replace with generated types from crates/core (T1)`) | Marcado en código. OK. |
| `liquid-gooey` instalado y sin usar | sí | Sin código, sin `HUECO` requerido. OK. |
| «Mover» y micrófono solo visuales | sí | Sin backend aún. OK. |
| `playwright` como devDependency | sí | Autorizado por el brief («Playwright o playwright-cli») pero **no** está en la lista preaprobada de `LINEAMIENTOS.md`; D26 no lo incluye. Ver huecos. |

## Para huecos (no bloqueante)
- H · **L3.1 [O]:** los textos de interfaz están **embebidos en los componentes** («Ver cálculo», «No pudimos cargar tu día», «PLAN DEL DÍA», …), sin i18n. T1 ya dejó el patrón (`apps/desktop/src/i18n.ts`, «UI text, in Spanish, kept out of the components (L3.1)»). Es una regla [O]; lo dejo como IMPORTANTE porque no lo ve el jurado ni expone al usuario y el brief T4 no lo pidió — el líder decide si lo sube a BLOQUEANTE (afectaría también a T3).
- H · `playwright` como devDependency sin estar en la lista preaprobada ni en D26; conviene anotarlo en Dependencias/D26 o quitarlo del paquete.
- H · Fixtures con cálculos no validados por el motor ni por un abogado (`fixtures.ts`); reemplazar por datos del seed/`rules/tests` cuando exista backend.
- H · `AppShell` reasigna `--surface`/`--surface-2` con variables CSS anidadas para separar por color; funciona en la captura, pero documentarlo ayuda a quien reutilice el shell (no es fallo).
- H · En el playground, enviar texto en el cuadro del asistente no produce efecto (sin backend); esperado.

## Limpieza
- `qa-smoke.mjs` (prueba propia) vive en la copia temporal, no en la rama. Worktree `qa-t4` se elimina al cerrar. No se tocó el árbol del builder ni Recursos protegidos.

## Conteo
N pruebas en el PR #2: **10 comprobaciones de humo automatizadas (Playwright) — 10 pasan, 0 fallan**; `tsc` 0 errores; 0 errores de consola. Sobre el último commit `d98fcdd`.
