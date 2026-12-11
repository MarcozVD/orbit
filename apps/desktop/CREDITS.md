# Credits (desktop app)

Third-party material used by the Orbit desktop app and `@orbit/ui`. Components copied from 21st.dev are listed in `packages/ui/CREDITS.md`.

| What | Used for | Source | Author | Licence |
|---|---|---|---|---|
| Geist and Geist Mono (`geist` package) | the app's typography (`packages/ui/src/styles.css`) | https://vercel.com/font | Vercel | SIL Open Font License 1.1 |
| Thinking Orbs (`thinking-orbs`) | the floating assistant orb | https://libraries.dev | Jakub Antalik | MIT |
| Sky palette | colour tokens in `packages/ui/src/styles.css` | Orbit (D17) | Orbit team | — |
| `gsap` 3.15.1 | revealing the item the assistant just created (T34) | https://gsap.com | GreenSock/Webflow | **GreenSock Standard "No Charge" License**. Not MIT. Free, including commercial use; bundling it inside the app is allowed. Text: https://gsap.com/standard-license |

Third-party UI components adapted into `@orbit/ui` are credited in `packages/ui/CREDITS.md`.
| shadcn/ui components (Base UI variant, style `base-nova`): alert, avatar, badge, button, calendar, card, checkbox, command, context-menu, dialog, dropdown-menu, empty, field, input, input-group, item, kbd, label, native-select, popover, progress, scroll-area, select, separator, sheet, sidebar, skeleton, sonner, spinner, switch, table, tabs, textarea, toggle, toggle-group, tooltip | `packages/ui/src/ui/`, added with `pnpm dlx shadcn@latest add` (T40, D62) | https://ui.shadcn.com | shadcn | MIT |
| `@base-ui/react` 1.x | behaviour of those components | https://base-ui.com | MUI / Base UI contributors | MIT |
| `cmdk`, `sonner`, `react-day-picker`, `date-fns`, `tw-animate-css` | command palette, toasts, calendar, animation classes of the shadcn components | their npm pages | cmdk (Paco / Dip), sonner (Emil Kowalski), react-day-picker (Giampaolo Bellavite), date-fns, tw-animate-css (Wombosvideo) | MIT |
| GSAP (`gsap`) | all of Orbit's motion, `apps/desktop/src/motion/` | https://gsap.com | GreenSock | GSAP Standard License |
