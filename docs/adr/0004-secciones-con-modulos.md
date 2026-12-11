# ADR 0004 — Secciones con módulos; el tablero libre se descarta

- **Decisión:** D46 (10 dic 2026, 19:14)
- **Estado:** parcialmente sustituida por D56 (rejilla fija por vista)

## Contexto
D34/D35 habían entendido «tablero» como un único lienzo con paneles tipo IDE (`dockview`). La persona quería mantener las secciones del producto (Hoy, Bandeja, Calendario, Agentes, espacios y proyectos) y añadir módulos a cada una.

## Decisión
- Vuelven las **secciones**; **cada sección es un tablero** al que se añaden módulos (Calendario + Chat + Kanban, por ejemplo).
- Los módulos son cajas **redimensionables sin pestañas**; `react-grid-layout` sustituye a `dockview`.
- El Chat también es un módulo. Se añaden Configuración, Sobre mí y Cuenta; los planes son informativos y «Cambiar plan» abre la landing.

## Consecuencia
- Se retiró `dockview` y su estado serializado; desaparecieron las pestañas y el acoplado por borde.
- **D56 cambió otra vez el modelo**: cada vista tiene un tema y los módulos ocupan huecos de tamaño fijo (sin arrastrar/redimensionar libre). Por eso H36 y H59 se descartan; H64 se revisa con el motor nuevo.
- Lo que sobrevive: secciones con módulos, Configuración/Sobre mí/Cuenta y el Chat como módulo.

## Enlaces
`.team/DECISIONES.md` D34, D35, D46, D56 · `.team/HUECOS.md` H31, H36, H59
