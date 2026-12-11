# Design

Orbit desktop app, T42 refactor. Direction pinned by the user (plan: `.team/briefs/T42-plan-acordado.md`); reference `.team/referencias/R-app-objetivo.png`. Mode: **Operate**.

## Thesis
A serious working desk, not a toy: one flat dark (or light) ground where every surface sits a hair above it. Monochrome structure; colour appears only when it means something. Refuses the "plastic" SaaS look (glowing accents, floating cards, saturated blue buttons).

## Palette (Mono)
Four tones carry everything: `#F2F2F2` (paper/ink), `#8A8A8A` (secondary), `#262626` (edges), `#060606` (ground/ink). Intermediate steps are mixes, never new hues. Tokens live only in `packages/ui/src/styles.css`.
- Dark (default): ground `#060606`, surfaces `#0f0f0f`→`#1b1b1b`, edges `#262626`, text `#F2F2F2`/`#8A8A8A`. Primary action = paper on ink.
- Light: ground `#EBEBEB`, surfaces `#F2F2F2`, edges `#D9D9D9`, text `#060606`/`#5C5C5C` (AA). Primary action = ink on paper.
- Meaning colours (muted): `danger` overdue, `warn` soon, `ok` done. Space dots `space-1..6` (oklch, same lightness in both themes).

## Relief (subtle neumorphism)
`relief` (raised: light top edge + soft drop), `relief-hover`, `relief-inset` (fields), `relief-pressed` (active). Background stays flat; surfaces blend into it (same family, one step apart). No glows, no zero-offset halos.

## Type
Geist / Geist Mono. Root 14 px. Fixed scale: 12 · 13 · 14 · 16 · 20 · 24 · 30. Mono only for figures, times and codes.

## Shape
Radius: frame 12, card 10, control 8, field 6. Hairline borders 1 px.

## Shell
shadcn Sidebar (`collapsible="icon"`): profile switcher · search · views of the profile · add view · spaces · next-deadline card · settings/account. One header strip in the inset: sidebar trigger · view name … assistant · bell · window controls. Assistant = docked right panel on the same surface.

## Motion
GSAP via `apps/desktop/src/motion`. 160/240/320 ms, power2. View change: fade + 8 px rise. Lists reveal on scroll (`data-reveal`). Assistant actions play visibly: view → scroll → arrive + mark. Skeleton shimmer for loading. Everything off under `prefers-reduced-motion`.
