# T27 — builder-app — HECHO (recortado por D56)

**Rama / commit:** `feat/t27-design` · PR #32 contra `main`. `bash scripts/check.sh` verde.

## Qué queda (lo que sirve)
- **Paleta Sky como tokens** (`packages/ui/src/styles.css`, un solo lugar) y **Geist + Geist Mono** (paquete `geist`, OFL; comprobado en navegador: `document.fonts.check("14px Geist")` verdadero, `woff2` 200).
- **Prueba de contraste AA** (`apps/desktop/test/design.test.mjs`): anclas de la paleta, 15 pares de texto en claro y oscuro ≥ 4,5:1, sin hex sueltos fuera del archivo de tokens, Geist como fuente. Encontró y corrigió un fallo real: `--accent-soft` oscuro `#1f2a4a` → `#172033` (acento sobre acento suave 3,96 → 4,56:1).
- **Arreglo del chat embebido:** ya no toma el foco al montarse (desplazaba el tablero hasta abajo); solo la capa flotante lo toma.
- Créditos: `apps/desktop/CREDITS.md` (Geist, Thinking Orbs, paleta).

## Qué se quitó (D56)
Beam, selector Gooey, estados nuevos del orbe, degradado Sky y las dependencias `border-beam` / `liquid-gooey`. Se rehacen, si procede, dentro del rediseño (T32–T35).

## Atajos tomados / NO EJECUTADO
- Ninguno en el código. **NO EJECUTADO:** capturas T27 en ventana de escritorio (los puertos 1420/8765 los ocupa otro Orbit); de navegador no quedan útiles tras el recorte.
