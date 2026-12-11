# ADR 0002 — Dirección visual inicial del frontend

- **Decisión:** D17 (10 dic 2026, 14:30)
- **Estado:** **sustituida en gran parte** por D34–D37, D46, D56 y D62

## Contexto
Había que fijar el aspecto de la app antes de construir las vistas: componentes, tipografía, paleta, movimiento.

## Decisión
- **shadcn/ui** (Radix + Tailwind) con tema propio; efectos de libraries.dev (Thinking Orbs, Beam, Gooey); Metal fuera.
- Paleta **Sky** (claro `#F4F5F8` / blanco / acento `#2A5CE6`; oscuro `#141416` / `#1C1C1F` / `#5B83EB`), **Geist + Geist Mono**, radios 20/16/12, base 4 px, sin sombras.
- Barra lateral estilo Midjourney, plegable; **GSAP** para las coreografías del video; primera pantalla: Hoy del abogado.

## Consecuencia
- Se adoptaron shadcn, Tailwind, Geist, GSAP y la paleta Sky, que siguen en el producto.
- Los radios y la barra cambiaron después (D37: 8/6 px; D56: barra superior tipo Spotify y vistas con tema); la app no usa ya dockview ni arrastrar libre.
- Los efectos de libraries.dev quedaron fuera con D34/D35 y volvieron solo Thinking Orbs para el orbe del asistente.

## Enlaces
`.team/DECISIONES.md` D17, D34–D37, D46, D56, D62 · `packages/ui/CREDITS.md`
