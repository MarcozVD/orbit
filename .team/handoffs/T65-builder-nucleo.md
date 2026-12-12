# T65 — builder-nucleo — HECHO

**Rama / PR** `feat/t65-icono` / [#65](https://github.com/MarcozVD/orbit/pull/65)

## Qué se hizo

- Squircle negro sin borde. El símbolo blanco combina un punto central con un anillo de trazo equivalente al 7,5 % de su diámetro. El satélite se superpone al anillo a 45° arriba a la derecha.
- Fuente SVG y PNG de 1024 px en `apps/desktop/src-tauri/icons/source/`. El comando `pnpm --filter desktop tauri icon <png> -o <directorio-temporal>` generó ICO, ICNS y PNG. Se copiaron al proyecto los tamaños de escritorio y Appx que ya usa el repositorio.
- Escritorio web y landing comparten SVG, ICO y Apple Touch de 180 px.
- Cargo vuelve a compilar Tauri cuando cambia `icons/`. En una compilación incremental el EXE conservaba el icono anterior.

## Evidencia y criterio de aceptación

- [x] Inspección de los ICO a 16, 32 y 48 px sobre fondos claro y oscuro. El satélite se distingue a 16 px con la geometría común.
- [x] El ICO incluye 256 px y el ICNS incluye 1024 px. Ambas webs tienen los mismos favicons y Apple Touch.
- [x] El icono de 32 px que Windows extrae del EXE recompilado coincide con el ICO nuevo.
- [x] `scripts/check.sh` terminó con código 0, incluida la compilación de landing.

## Lista de verificación en Windows

- [ ] Abrir Orbit en Tauri con el tema claro de Windows. Comprobar el icono en la ventana y en la barra de tareas.
- [ ] Cambiar Windows al tema oscuro. Repetir la comprobación en la ventana y la barra de tareas.
- [ ] Para el clic en avisos nativos, seguir la [lista de T66](T66-builder-nucleo.md#lista-de-verificación-en-windows).

## Atajos tomados

La inspección gráfica de la ventana y la barra queda para la persona a su regreso. El conector de escritorio devolvió `Computer Use native pipe is unavailable` durante la primera ronda.
