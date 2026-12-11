# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (rendered inside a Tauri 2 desktop window; the desktop window is the product, the browser is a preview)

## Users
One person, any profession: lawyer, student, accountant, trades, people who work with AI agents, personal use. They open Orbit at the start and throughout a working day to see what is due, capture work by voice or text, and keep projects moving. Not developers by default: nothing technical on the main path.

## Product Purpose
Desktop organizer that assembles itself around the user's profession: calendar, tasks and projects in one place, with the rules of the trade built in (legal terms counted on business days, tax deadlines, study deliveries). Success = nothing important slips, and the user trusts the dates because every computed deadline shows how it was calculated.

## Positioning
Profiles carry rules, not templates. The assistant builds the workspace from a conversation and proposes; the person confirms. Any agent orchestrator can report into the Agents section, locally.

## Operating Context
Daily use on a laptop/desktop at 1280–1920 px. Views: Home, Your day, Calendar, Kanban/List/Projects, trade modules, Inbox, Agents, Workflows, Settings, Account (plans), About me. Assistant via voice (Whisper) and text in a side panel. Notifications with quiet hours; approvals with signed single-use tokens.

## Capabilities and Constraints
- Local-first; data on the user's machine. Cloud LLM use is announced before sending data.
- Assistant proposes, asks for confirmation, and its output is validated before becoming an action.
- Every computed deadline shows its calculation (rule, days counted, days excluded).
- Types are generated from Rust; UI components come from shadcn (Base UI), 21st.dev pieces and libraries.dev/beam.
- Empty, loading (skeleton) and error states on every screen.

## Brand Commitments
- Name: Orbit (provisional). Tagline: "Tu trabajo, organizado como lo organiza tu oficio."
- Language: plain Spanish for non-programmers.
- Binding visual constraint from the user (2026-12-11): serious, not "plastic"; Mono palette #F2F2F2 / #8A8A8A / #262626 / #060606; subtle neumorphism; reference `.team/referencias/R-app-objetivo.png`. Decisions in `.team/briefs/T42-plan-acordado.md`.

## Evidence on Hand
Demo data only (`data/seed.json`). No real customers, testimonials or prices beyond the informative plans already in the app; do not fabricate.

## Product Principles
1. Any profession first; technical things can be hidden.
2. AI helps, the person decides.
3. One source of truth, many views.
4. Auditable: show how every date was computed.
5. Agents are an option, not the center.

## Accessibility & Inclusion
Readable contrast, visible focus, keyboard on everything shown; respect prefers-reduced-motion.
