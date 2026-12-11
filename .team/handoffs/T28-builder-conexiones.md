# T28 — builder-conexiones — HECHO

**Tiempo usado:** ~150 de 180 min · **Rama / commit:** `feat/t28-landing` @ `191ad51` (desde `origin/main` `8b926e7`; PR #33).

## Qué se hizo

- **`apps/landing`** nuevo: Vite + React 19 + Tailwind 4, estático, sin backend ni formularios. `pnpm --filter landing dev|build|typecheck`; build añadido a `scripts/check.sh`.
- **Diseño:** paleta Sky (canvas `#F4F5F8`, superficie blanca, acento `#2A5CE6`, degradado sky suave en el héroe), Geist y Geist Mono auto-hospedadas (`public/fonts/Geist-Variable.woff2`, `GeistMono-Variable.woff2`, `OFL.txt`), estética sólida: bordes de 1 px, radios 6–18 px, sin glass ni halos, foco visible, `prefers-reduced-motion`.
- **Secciones:** héroe («Tu oficio, tu tablero, tu agente») con la captura real del tablero de abogado; franja de valores; cómo funciona en 3 pasos + captura real del dictado; diferenciales (voz, flujos, módulos por oficio, agentes, local) y la tarjeta del cálculo explicado; oficios (abogado/estudiante/contador/médica) con captura real del estudiante y «próximamente»; **planes D49** (Gratis 0; Pro 10 USD/mes; Equipos 7 USD/persona/mes = 30 % menos, 10 personas = 70 USD, acumulativos) con nota explícita de que la beta no cobra ni recoge datos; FAQ con `<details>`; pie con créditos.
- **Capturas reales** (sin montajes): `abogado-tablero.png`, `estudiante-detalle.png` (recorte real del tablero), `voz-detalle.png` (recorte real del dictado). Copiadas de `.team/capturas/`.

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (incluye `pnpm --filter landing build`; el resto igual).
- **Lighthouse accessibility = 100** en `http://localhost:4180` (CHROME_PATH al Chromium de Playwright).
- **axe 0 violaciones** a 1440 (se corrigió el contraste de la tarjeta azul: texto blanco pleno).
- **Sin errores de consola** y **sin desbordamiento horizontal** a 375/768/1440 (`scrollWidth == innerWidth`).
- Capturas: `.team/capturas/T28-1440.png`, `T28-768.png`, `T28-375.png`.

## Criterio de aceptación

- [x] `pnpm --filter landing dev` muestra la página completa, responsive 375/768/1440, claro — capturas de los tres anchos.
- [x] Lighthouse accesibilidad ≥ 90 — **100**.
- [x] Capturas `T28-*`.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/landing/src/sections/Plans.tsx` | Estructura de precios propia, sin el prompt de 21st.dev (6247) | Llega a las 19:00 según el brief | Adaptar el bloque de planes al prompt manteniendo datos D49 |
| `Plans.tsx` CTAs | Llevan a la nota de beta; no hay compra ni descarga | No hay backend ni app distribuida; la página no debe fingir cobrar | Conectar checkout/download cuando exista |
| Verificación | Capturas con navegador headless (no Tauri) | Es una web estática | Abrir en Chrome/Edge normal para el vídeo |

## Preguntas abiertas

- ¿La landing se publica (GitHub Pages/Vercel) antes del cierre? El build es estático y está listo.
- Prompt de precios de 21st.dev: adaptación pendiente a las 19:00.

## Limpieza

- Servidor de desarrollo y Playwright detenidos; temporales borrados. Disco: el arranque falló con C: a 0 bytes; se avisó al líder, que liberó los `target/` (52 GB libres). No se borró nada más tras su aviso (P4). `git status` limpio.
