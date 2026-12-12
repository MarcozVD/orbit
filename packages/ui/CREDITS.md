# Credits

Third-party components adapted into `@orbit/ui` (D36). Each entry: what, where it came from, author, licence.

| Component | Used in | Source | Author | Licence |
|---|---|---|---|---|
| Get Started Button (`src/components/get-started-button.tsx`) | primary actions (onboarding, "Nuevo") | https://21st.dev/@ozantekin/components/get-started-button | SHSF UI / Ozan | MIT |
| Animated AI Chat (`src/assistant/animated-ai-chat.tsx`) | assistant chat layer opened by the floating orb | https://21st.dev/@jatin-yadav05/components/animated-ai-chat | jatin-yadav05 | MIT |
| Contact Card (`src/components/contact-card.tsx`) | "Sobre mí" (T42 Q13) | 21st.dev component 5689, registry `21st.dev/r/shaban/contact-card` (download in `.team/21st-descargas/get-5689.json`) | shaban / sshahaider | as published on 21st.dev; the download does not state it (HUECO: confirm) |
| Pricing Section (`src/components/pricing-section.tsx`) | "Cuenta" → plans (T42 Q10) | 21st.dev component 6247 (prompt in `.team/21st-descargas/prompt-6247-pricing-section.md`) | not stated in the download | as published on 21st.dev; not stated (HUECO: confirm) |

The code was taken from the component page of 21st.dev as published by its author, kept in its original structure, and adapted only
in colour tokens and sizes. Dependencies it brings (`lucide-react`, `@radix-ui/react-slot`, `class-variance-authority`) were already
in `@orbit/ui`; no new ones.

Animated AI Chat: structure kept (title, `/` command palette, chips, attachments, send button, "thinking" pill). Changed: Spanish texts and
Orbit shortcuts, flat solid surfaces instead of blur / glow / gradients (D34, D37), `motion/react` instead of `framer-motion`
(same API; `motion` is approved), a real file picker, a microphone button, and a controlled shape (`onSubmit`, `thinking`, `unavailable`).
Its CSS snippet for `.lab-bg` is not used (no such element here). New dependencies in `@orbit/ui`: `motion` (approved) and
`thinking-orbs` (back, for the floating orb, D37).

T42: Contact Card and Pricing Section keep their structure (Contact Card: info column + side panel; its corner crosses were dropped at the persona's request because they broke the page; Pricing Section:
three plan cards, a highlighted one, rolling price and feature list). Changed: Mono tokens and relief instead of their colours, Spanish
texts, no `framer-motion` (the rolling number uses `requestAnimationFrame`), no monthly/yearly switch (Orbit has no yearly prices, D49).
