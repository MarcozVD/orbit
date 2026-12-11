# T32 — builder-app — HECHO (falta captura en ventana de escritorio)

**Rama / commit:** `feat/t32-shell` @ `8c343a9`. Incluye, hasta que entren a main, T27 recortado (#32) y T26 (#27) (merge limpio de ambos). `bash scripts/check.sh` verde.

## Qué se hizo
1. **Barra superior única** (`shell/TopBar.tsx`, como R-spotify-barra): menú lateral, atrás, adelante e Inicio a la izquierda; búsqueda al centro (abre la paleta, Ctrl K); avisos y minimizar/maximizar-restaurar/cerrar a la derecha, **dentro de la misma barra** (`shell/WindowControls.tsx`). Sin foto de perfil. Las zonas vacías arrastran la ventana (`data-tauri-drag-region`). Sustituye a `TitleBar` y a la barra «Calendario · Añadir módulo · Restablecer»: ahora cada vista lleva su título y un menú «⋯» con «Añadir módulo» y «Restablecer».
2. **Historial atrás/adelante** propio (`lib/nav-history.ts`, puro): ignora repetidos, corta lo de «adelante» al ir a otro sitio, limita a 50 y **poda vistas que ya no existen** (un proyecto borrado).
3. **Paleta** (`shell/CommandPalette.tsx`, `lib/palette.ts`): ir a cualquier vista, proyecto o espacio, cambiar de tema, añadir módulo, restablecer; sin tildes ni mayúsculas, empieza-por primero; teclado completo.
4. **Avisos** (`shell/NoticesPopover.tsx`): campana con punto y panel con lo que espera respuesta. **HUECO:** T35 mueve aquí las aprobaciones de la Bandeja.
5. **Scroll propio:** fino y con los colores del tema, claro y oscuro (tokens `--scroll-thumb*`). `.orbit-scroll` (sin temblor) intacta.
6. **Sin funciones de navegador** (`lib/kiosk.ts` + `shell/Kiosk.tsx`, solo dentro de Tauri): bloquea menú contextual nativo, F5/F3/F12, Ctrl+R/P/F/G/U/S/O, zoom (Ctrl +/−/0 y Ctrl+rueda), herramientas de desarrollo y Alt+←/→; deja Ctrl+K, Ctrl+J, copiar/pegar/deshacer. **Menú contextual propio:** Copiar / Cortar / Pegar / Seleccionar todo, y «Abrir» en cualquier elemento con `data-item-id` (**HUECO:** aún ninguna fila lo lleva; T33 lo pone en las tarjetas).
7. **Espaciado:** Configuración, Sobre mí y Cuenta ocupan el ancho (rejilla de 2 columnas, 3 en pantallas muy anchas; los planes ocupan todo el ancho).
8. **Movimiento con GSAP** (`shell/motion.ts`, dependencia `gsap` 3.15.1): entrada de vista (180 ms, 6 px), paneles flotantes (160 ms) y plegado de la barra lateral (260 ms). Solo `opacity`/`transform`/ancho de la barra; se salta con `prefers-reduced-motion`.

## Skills (D58)
- **impeccable (principal):** `context.mjs` sobre `apps/desktop` (sin PRODUCT.md: refinamiento sobre el sistema vigente, sin bloquear; queda pendiente ofrecer `init`), `reference/craft-floor.md` y `polish.md` como lista de verificación (contraste, estados, movimiento «de un solo momento», sin tarjetas dentro de tarjetas, sin degradados ni halos) y `detect.mjs` sobre los archivos tocados: solo avisa de Geist como «fuente muy usada», que el brief exige.
- **genjutsu (`cast`, `_jutsu/motion-principles`):** reglas de tiempos y curvas (micro 100–150 ms, transiciones 200–300 ms, entradas ease-out, la regla de frecuencia me hizo bajar la entrada de vista de 220 a 180 ms y 6 px). No usé sus pipelines completos (`paint`, `bunshin`) ni instalé nada por su cuenta.
- **gsap:** solo la librería (tweens `fromTo`/`to` en `motion.ts`); la skill es la variante de vídeo (HyperFrames) y no aplica a la app.
- Otras: ninguna.

## Evidencia
- 71 pruebas JS verdes; nuevas `apps/desktop/test/shell.test.mjs` (historial, atajos bloqueados y permitidos, menú contextual, paleta).
- Navegador (Chromium con Tauri simulado para activar el modo app, API simulada): menú contextual nativo, F5, Ctrl+R/P/F/+ y Ctrl+rueda bloqueados; Ctrl+C no; menú propio aparece; Ctrl+K → «cal» → Enter abre Calendario; atrás vuelve a Hoy y adelante a Calendario. Capturas `.team/capturas/T32-{barra,paleta,avisos,menu-contextual,configuracion,cuenta}-{claro,oscuro}.png` (navegador).

## Atajos tomados / NO EJECUTADO
- **NO EJECUTADO — capturas en la ventana de escritorio y el arrastre/maximizar reales:** los puertos 1420/8765 los ocupa otro Orbit (de otra copia); en el navegador los controles de ventana se ven pero no actúan.
- «Abrir» del menú contextual y aprobaciones en la campana: HUECO (T33 y T35).

## D59 (R-app-objetivo) aplicado a la armazón
Miga pequeña con ícono sobre un título de vista grande y sobrio; barra lateral con grupos separados por líneas finas, ítem activo con superficie y borde de 1 px, espacios con punto de color (como las carpetas de la referencia) y **tarjeta de plan** abajo («Plan Gratis · Ver planes», abre Cuenta). Superficies planas, borde de 1 px, sin sombras, 8/6 px. Las tarjetas de cifras, paneles con control a la derecha y rejilla de tarjetas se aplican en las vistas (T33/T34). Commit `ea5…` → ver `git log` de `feat/t32-shell`. `check.sh` verde.
