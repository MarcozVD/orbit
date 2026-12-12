# T57 — builder-app (Opus) — zoom que cortaba la app y destello blanco al redimensionar — HECHO

**Rama:** `fix/t57-zoom-fondo` @ `f3ea5d3` (desde main `4f05179`) · **PR #56** · worktree `orbit-wt/t4b-app`

## Causa
- **Zoom.**
  - «Tamaño de la app» (T50 Q30) aplicaba CSS `zoom` en `<html>` encima del `set_zoom(0.9)` nativo.
  - El CSS `zoom` escala la página pero no el viewport: la barra lateral `h-svh` y las alturas a pantalla completa siguen midiendo la ventana. A 100 % o más se cortaban las esquinas, y a 80 % el borde inferior no llegaba.
  - En el navegador lo tapaba el zoom de pestaña, como dijo la persona; en escritorio Kiosk lo bloquea.
- **Destello.** `tauri.conf.json` tenía un `backgroundColor` claro fijo (`#f4f5f8`). Al redimensionar, WebView2 pinta ese fondo antes de que la página repinte.

## Arreglo (un solo mecanismo)
- **`src-tauri/src/lib.rs`.**
  - Comando `set_app_zoom(factor)`, validado entre 0,5 y 2 y que rechaza NaN e infinito → `WebviewWindow::set_zoom`.
  - Comando `set_app_background(dark)` → `set_background_color`, con los colores de los tokens `--background` (#060606 en oscuro, #e6e6e6 en claro).
  - Pruebas `appearance_tests`.
- **`tauri.conf.json`:** `backgroundColor` pasa a `#060606`, el oscuro por defecto. La ventana sigue oculta hasta el primer pintado y entonces toma el tema real.
- **`shell/appearance.ts`.**
  - Sin CSS zoom: `applyAppearance` solo pone acento y tipografía, y borra un `zoom` heredado.
  - `applyZoom` invoca `set_app_zoom` en Tauri.
  - `syncWindowBackground` se llama en cada cambio de tema (`App.tsx`).
  - En el navegador, el control de tamaño queda desactivado con el texto «En el navegador, usa Ctrl + y Ctrl −».
- **Pruebas:** `shell/appearance.test.mjs` comprueba:
  - que se use el zoom nativo y nunca `setProperty("zoom")`;
  - que el fondo inicial de `tauri.conf` sea el token oscuro;
  - que los colores de Rust sean iguales a los tokens de `styles.css`.
  - Sustituye la prueba de `cssZoom`, que ya no existe.

## Evidencia
- `bash scripts/check.sh` → **✓ check passed**, incluidas `appearance_tests::*` y las pruebas de la app.
- **Ventana Tauri real** (`tauri build --debug --no-bundle`, base sembrada aparte, puerto 8768, WebView2 temporal, CDP en loopback). El zoom se eligió con los botones de Configuración.
  - A 80/90/100/125 %, en claro y oscuro, el viewport cambia como corresponde (1580×988 / 1404×878 / 1264×791 / 1011×633). Siempre `scrollHeight == innerHeight` y `scrollWidth == innerWidth`, sin CSS zoom.
  - Redimensionado a 1024×700, 1600×950 y de vuelta a 1280×800, con captura (PrintWindow) justo después de mover: en oscuro, 0,4–0,8 % de píxeles claros, sin franja. 0 errores de consola.
- Capturas: `.team/capturas/T57-{claro,oscuro}-{80,90,100,125}.png` y `…-125-{pequena,grande}-inmediato.png`.

## Atajos tomados
Ninguno.

## Notas
- No incluye T56 (#55): va aparte desde main. Si se fusionan los dos, no chocan; `App.tsx` y `PageViews.tsx` se tocan en zonas distintas.
- Limpieza: ventana y procesos de prueba cerrados y scratchpad borrado. Queda un `lockfile` de 0 KB de WebView2 retenido por el sistema; se borra solo.
