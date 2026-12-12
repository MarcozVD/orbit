# T57 — Bug: zoom que corta/encoge la app y destello blanco al redimensionar → builder-app (Opus)

**Reporte de la persona (verbatim, 2026-12-11 ~23:50, D88):** "Un error con el tema del zoom, por lo menos digamos que la página, la aplicación desktop tiene un tamaño tanto por tanto. Entonces, cuando digamos yo en configuraciones bajo el zoom, no sé, a 90, bajo el zoom subo el zoom a 100, la página corta sus mismos componentes, o sea, se ve como con el zoom, pero no se adapta al tamaño de la página. Entonces lo que pasa es que se cortan las esquinas, y pasa lo contrario cuando por lo menos bajo el zoom a 80, sino que se ve todo muy pequeño y lo que debería pegar con la esquina inferior no pega. cuando voy a cambiar de resolución, sale como una cosita blanca, como si detrás de todas las pantallas estuviese otra cosa blanca y entonces se mueve primero lo blanco y después que viene la esto del tema, o sea, el color negro y todo eso."

## Dos síntomas
1. **Zoom (Configuración → Tamaño de la app):** al subir a 100 % o más, la app se corta en las esquinas; al bajar a 80 %, todo se ve pequeño y lo que debería pegar al borde inferior no llega. El diseño no se adapta al tamaño de la ventana al cambiar el zoom.
2. **Destello blanco al cambiar el tamaño de la ventana:** aparece una franja blanca detrás de las pantallas que se mueve primero, y después llega el color oscuro del tema.

## Hechos que encontré en el árbol (contexto, no instrucciones; tú decides la solución)
- `apps/desktop/src-tauri/src/lib.rs`: `DEFAULT_APP_ZOOM = 0.9` aplicado con `window.set_zoom(...)` (zoom nativo de la ventana al arrancar).
- `apps/desktop/src/shell/appearance.ts` (T50 Q30): `ZOOMS = [0.8, 0.9, 1, 1.1, 1.25]`, `cssZoom(...)`, `applyAppearance(..., readZoom(), insideTauri() ? DEFAULT_ZOOM : 1)`: hay zoom nativo **y** zoom por CSS combinándose.
- `apps/desktop/src-tauri/tauri.conf.json`: ventana 1280×800, `minWidth 1024`, `minHeight 700`, `decorations: false`, **`backgroundColor: "#f4f5f8"`** (claro) fijo, aunque el tema por defecto es oscuro.
## Entrega
Arreglo con prueba (y captura claro/oscuro a 80/90/100/125 %, redimensionando), `bash scripts/check.sh` verde. Puede ir en la rama que estés (T56) o aparte; avisa por hc a t8h al terminar. Codex tiene muy poca cuota: hazlo tú, incluido lo de `src-tauri` si hace falta.

---
## Aportación de la persona (verbatim, 2026-12-12 ~00:25)
"Sospecho que el error pasa porque se toma como una ventana web; en la web también pasaba, pero se solucionaba cambiando el zoom de la página y se dejaba el de la app; pero como en la de escritorio no puedo cambiar el zoom de pestaña, solo el de la app, se queda así."
Lectura del líder: en el navegador el desajuste se compensaba con el zoom de pestaña del navegador (Ctrl +/−) además del zoom de la app; en escritorio ese zoom de pestaña está bloqueado (Kiosk, ctrl+rueda/atajos) y solo queda el zoom de la app (CSS) combinado con el nativo (`set_zoom` 0.9), así que la combinación nunca se compensa. Tenlo en cuenta para elegir un único mecanismo de zoom coherente en escritorio.
