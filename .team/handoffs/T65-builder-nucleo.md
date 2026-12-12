# T65 — builder-nucleo — BLOQUEADO

**Rama / commit del cambio** `feat/t65-icono` / `f5170c3`

## Qué se hizo

- Icono negro con esquinas redondeadas, símbolo Orbit blanco y un borde gris fino que ayuda a distinguir la silueta sobre fondos oscuros.
- Fuente SVG y PNG de 1024 px en `apps/desktop/src-tauri/icons/source/`. El comando `pnpm --filter desktop tauri icon <png> -o <directorio-temporal>` generó ICO, ICNS y PNG. Se copiaron al proyecto los tamaños de escritorio y Appx que ya usa el repositorio.
- Escritorio web y landing comparten SVG, ICO y Apple Touch de 180 px.

## Evidencia y criterio de aceptación

- [x] Inspección de las imágenes ICO a 16, 32, 48 y 256 px sobre fondos claro y oscuro. El punto central, el anillo y el punto diagonal se distinguen en los cuatro tamaños.
- [x] Tauri dev compiló y abrió una ventana titulada «Orbit». `System.Drawing.Icon.ExtractAssociatedIcon` extrajo el nuevo icono del EXE que estaba en ejecución.
- [x] Vite sirvió los tres archivos en escritorio con HTTP 200. La compilación de escritorio y `scripts/check.sh` terminaron con código 0, incluida la compilación de landing.
- [ ] Vista de la ventana y de la barra de tareas en Windows claro y oscuro. NO EJECUTADO. El conector de escritorio devolvió `Computer Use native pipe is unavailable` también al reintentar.

## Ruta de demo

Arranque de Tauri confirmado. Inspección gráfica de Windows pendiente.

## Atajos tomados

Se inspeccionó el icono extraído del EXE y se compararon los tamaños ICO sobre fondos representativos. Falta inspeccionarlos en la ventana y en la barra de tareas de Windows con ambos temas.
