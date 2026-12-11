# Credits

Third-party components adapted into `@orbit/ui` (D36). Each entry: what, where it came from, author, licence.

| Component | Used in | Source | Author | Licence |
|---|---|---|---|---|
| Get Started Button (`src/components/get-started-button.tsx`) | primary actions (onboarding, "Nuevo") | https://21st.dev/@ozantekin/components/get-started-button | SHSF UI / Ozan | MIT |
| Dashboard Sidebar (`src/shell/dashboard-sidebar.tsx`) | left navigation | https://21st.dev/@arunjdass/components/dashboard-sidebar | arunjdass | MIT (as chosen by the lead, D37; downloaded with the 21st.dev CLI, `get 14941`) |
| Animated AI Chat (`src/assistant/animated-ai-chat.tsx`) | assistant chat layer opened by the floating orb | https://21st.dev/@jatin-yadav05/components/animated-ai-chat | jatin-yadav05 | MIT |

The code was taken from the component page of 21st.dev as published by its author, kept in its original structure, and adapted only
in colour tokens and sizes (the sidebar also lost its mock data: items, groups and the workspace list are props, and rows are buttons so they work with the keyboard). Dependencies it brings (`lucide-react`, `@radix-ui/react-slot`, `class-variance-authority`) were already
in `@orbit/ui`; no new ones.

Animated AI Chat: structure kept (title, `/` command palette, chips, attachments, send button, "thinking" pill). Changed: Spanish texts and
Orbit shortcuts, flat solid surfaces instead of blur / glow / gradients (D34, D37), `motion/react` instead of `framer-motion`
(same API; `motion` is approved), a real file picker, a microphone button, and a controlled shape (`onSubmit`, `thinking`, `unavailable`).
Its CSS snippet for `.lab-bg` is not used (no such element here). New dependencies in `@orbit/ui`: `motion` (approved) and
`thinking-orbs` (back, for the floating orb, D37).
