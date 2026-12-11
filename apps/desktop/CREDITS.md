# Credits (desktop app)

Third-party material used by the Orbit desktop app and `@orbit/ui`. Components copied from 21st.dev are listed in `packages/ui/CREDITS.md`.

| What | Used for | Source | Author | Licence |
|---|---|---|---|---|
| Geist and Geist Mono (`geist` package) | the app's typography (`packages/ui/src/styles.css`) | https://vercel.com/font | Vercel | SIL Open Font License 1.1 |
| Thinking Orbs (`thinking-orbs`) | the floating assistant orb: breathing, working, weaving (acting), listening (microphone) and searching (transcribing) | https://libraries.dev | Jakub Antalik | MIT |
| Border Beam (`border-beam`) | the beam around the chat input while the microphone listens, and around a deadline that has just arrived (`packages/ui/src/effects/Beam.tsx`) | https://libraries.dev | Jakub Antalik | MIT |
| Liquid Gooey (`liquid-gooey`, "Move") | the drop that follows the choice of the theme selector (`packages/ui/src/effects/GooeySegmented.tsx`) | https://libraries.dev/gooey | Jakub Antalik | MIT |
| Sky palette and gradient | colour tokens in `packages/ui/src/styles.css`; gradient only in the onboarding and the header of "Hoy" | Orbit (D17) | Orbit team | — |

Every effect is switched off under `prefers-reduced-motion`: the orb pauses, the beam and the liquid are replaced by a static block.
