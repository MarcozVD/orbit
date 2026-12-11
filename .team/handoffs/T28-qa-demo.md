# T28 — qa-demo — RECHAZADO (ronda 1; FALLO enviado, falta la vuelta)

**Tiempo usado:** ~25 de 45 min · **Rama / commit:** `feat/t28-landing` @ `826b325` (PR #33; el brief citaba `191ad51`, probé primero ese y luego `826b325`, que es el HEAD actual del remoto y incluye los 2 MENOR de P2) · copia temporal `orbit-wt/qa-t28` (detached, borrada al final).
**Entorno:** Windows 11 · Chromium 159 (Playwright 1255) headless · Node 22 · pnpm 10.33 · build estático `vite preview` en `http://localhost:4281`.

## Qué se hizo
- `pnpm install --frozen-lockfile`, `pnpm --filter landing build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`: todos exit 0.
- Navegador a 375, 768 y 1440: consola sin errores ni warnings, 0 requests fallidas, 0 respuestas >= 400, `scrollWidth == innerWidth` (sin desbordes), todas las anclas `#...` resuelven, sin enlaces externos ni `mailto`, `Geist` cargada (`document.fonts.check`).
- Imágenes (`lazy`): tras hacer scroll completo, las 3 cargan (`naturalWidth` 1280, 600, 680).
- axe-core (wcag2a/aa/21aa) a 1440: 0 violaciones; 8 nodos de `color-contrast` quedan "incomplete" (fondo con degradado del héroe). Medido a mano sobre el color más claro del degradado (`#E9EFFF`): acento `#2A5CE6` = 4.8:1; texto muted `#5B6172` = 5.4:1; ink `#12141A` sobrado. **AA cumple** en todos.
- Contenido: planes D49 exactos (Gratis 0 USD; Pro 10 USD/mes; Equipos 7 USD/persona/mes, 10 = 70 USD, acumulativos). Sin Telegram (grep limpio). CTAs (`Empezar gratis`, `Elegir Pro`, `Elegir Equipos`, héroe, cabecera) llevan a anclas internas o a la nota de beta: no hay pago ni formulario ni datos personales.
- Licencias: `public/fonts/OFL.txt` presente; pie cita Geist (SIL OFL). Sin otros componentes de terceros (iconos propios en `icons.tsx`).
- Capturas: `.team/capturas/T28-qa-375.png`, `T28-qa-768.png`, `T28-qa-1440.png` (full page).

## Evidencia de `check.sh`
- Pasos no-Rust de `scripts/check.sh` ejecutados a mano: install frozen, typecheck, `pnpm --filter landing build`, lint (`lint-repo: clean`), test (`apps/desktop test` ok). **Todos exit 0.**
- **NO EJECUTADO:** `cargo build/test/clippy` y `gen-types` (no se corrieron en mi copia: el commit no toca Rust; no lo he verificado de punta a punta). Pendiente para el integrador si quiere el script completo.

## Hallazgos
- **BLOQUEANTE 1 (criterio 2 del brief, D48):** `apps/landing/src/data.ts:97`, plan Pro: `"Google Calendar y Outlook, con sincronización"`. Presentado como función vigente, sin "próximamente". D48 dice que Google Calendar en la app es "próximamente" y sin datos falsos. Reproducido: sí (texto en la página, sin marca de estado). Esperado: `Google Calendar — próximamente` (o quitarlo de Pro). Afecta la demo: sí, la landing es lo que ve el jurado.
- **IMPORTANTE 2 (por lectura, criterio "nada promete funciones que no existen"):** en Pro y Equipos se listan como incluidas funciones que no existen en la beta: "Modelo de Orbit incluido, sin configurar nada", "Perfiles ilimitados", "Avisos avanzados y flujos guardados", "Paquetes de oficio verificados", "Espacios compartidos", "Roles y permisos", "Auditoría". D49 sí las define como contenido de plan, así que no es un error de decisión; pero la página las da en presente sin aclarar que son de pago futuro. Sugerencia: una línea "Planes de pago: se abren con la beta" ya cubre la nota, pero conviene marcar Outlook (en `IDEA.md` figura como roadmap) como "próximamente" junto a Google.
- **IMPORTANTE 3 (por lectura, 191ad51 → 826b325):** los MENOR de P2 ya están corregidos (`agentes.png` borrado; `sourcemap: false`). Verificado: no quedan referencias a `agentes.png` ni sourcemaps.
- **HUECO:** las 3 capturas cargan bien. No revisé la calidad de los `alt` (no pedido en el brief).

## Estado de la ruta de demo
- La landing no forma parte del guion del video (`DEMO.md`). Ruta de la landing: carga sin errores a 375/768/1440, sin desbordes, anclas y CTAs operativos.

## Criterio de aceptación (brief T28)
- [x] 1. Build y serve de `apps/landing`; sin desbordes, errores de consola ni imágenes rotas (a 375/768/1440).
- [ ] 2. Contenido fiel: **falla** por BLOQUEANTE 1 (Google Calendar sin "próximamente").
- [x] 3. Ningún CTA pide pago ni datos; enlaces sin 404.
- [x] 4. Créditos y licencias de Geist (OFL) presentes.
- [x] 5. Contraste AA medido (ver arriba).
- [~] 6. `check.sh`: pasos no-Rust exit 0; los cargo no ejecutados (ver NO EJECUTADO).

## Para huecos
- IMPORTANTE 2 (funciones de plan presentadas en presente) y la limpieza del "Outlook" en Pro.
- `check.sh` completo (cargo) no verificado por qa-demo en este commit.

## Vuelta
Tras `CORREGIDO` del builder en `.team/canal.md`: una pasada completa de humo (build, serve, consola a 3 anchos, grep de planes y Google/Outlook) y veredicto final. Sin `CORREGIDO` la landing queda RECHAZADA.

---

## Ronda 2 — APROBADO (`ec6eb4a`)

**Commit probado:** `feat/t28-landing` @ `ec6eb4a` (CORREGIDO de builder-conexiones), copia temporal `orbit-wt/qa-t28-r2` (detached, borrada al final).

Revisado lo rechazado en ronda 1:
- [x] **BLOQUEANTE 1 (Google Calendar y Outlook):** `data.ts:97` lleva `soon: true`; se muestra "Próximamente".
- [x] **IMPORTANTE 2 (funciones futuras):** marcadas "Próximamente": Modelo de Orbit incluido, Paquetes de oficio verificados (Pro); Espacios compartidos, Roles y permisos, Auditoría (Equipos). Conteo en DOM: 6 etiquetas.
- [x] **Precios D49 sin cambio:** Gratis 0 USD, Pro 10 USD/mes, Equipos 7 USD/persona/mes; "10 personas = 70 USD/mes".
- [x] **Nota de beta:** en `Plans.tsx` explica "Lo marcado «Próximamente» se habilita con la beta de pago".

Verificación (build fresco, `vite preview` en puerto propio):
- `pnpm --filter landing build` exit 0 (`tsc --noEmit` + `vite build`). Typecheck, lint y test de la rama: exit 0 (ronda 1).
- Navegador a 375/768/1440, con scroll completo: consola sin errores ni warnings, 0 requests fallidas, `scrollWidth == innerWidth` (sin desbordes), todas las imágenes cargan.
- Capturas: `.team/capturas/T28-qa-r2-{375,768,1440}.png`.

Observación no bloqueante (para huecos): "Perfiles ilimitados" y "Avisos avanzados y flujos guardados" siguen sin marca en Pro. No estaban en el rechazo; el builder decide si las marca.

No repetido en ronda 2: `cargo` (no ejecutado, sin cambio en Rust en este commit) y axe/contraste (el cambio añade una etiqueta `text-muted` sobre `bg-surface`, medida en ronda 1 a 5.4:1).

**Veredicto ronda 2: APROBADO.** La landing de #33 puede hacer merge.
