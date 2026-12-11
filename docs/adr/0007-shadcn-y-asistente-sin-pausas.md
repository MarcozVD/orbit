# ADR 0007 — shadcn como única fuente, diseño plano y asistente que no se detiene

- **Decisión:** D62 (11 dic 2026, 09:00)
- **Estado:** vigente; ejecutada en T40 y absorbida/ampliada por T42 (D63)

## Contexto
El frontend tenía componentes propios y de 21st.dev mezclados, transiciones irregulares y el asistente se quedaba parado cuando el proveedor devolvía 429.

## Decisión
- **Todo el catálogo de shadcn** (Base UI) con su CLI. Ningún agente crea un componente si shadcn lo tiene. Lo ya hecho (Thinking Orbs, Beam, Gooey, componentes de 21st.dev) se queda y se combina.
- Diseño **plano** (no fichas).
- **Transiciones con GSAP y Genjutsu** en cambio de vista, scroll, paneles y estados; sin cortes.
- **Dictar** y **Hablar** son dos botones; Hablar muestra el orbe.
- El asistente **no se queda parado** ante límites del proveedor: cola, reanudación y `navigate` local para «enséñame X».

## Consecuencia
- Se sustituyeron los componentes hechos a mano por shadcn; tokens y sombras se unificaron (`packages/ui/src/styles.css`).
- El presupuesto de tokens y la cola llegan en T37/T41 (PRs #43/#44, **sin fusionar** al 11 dic): el 429 sigue siendo el bloqueo H103.
- El refactor completo (T42) continúa esta línea con Opus a partir de las 13:00.

## Enlaces
`.team/DECISIONES.md` D62, D63 · `.team/handoffs/T40-builder-app.md` · `.team/handoffs/T37-builder-conexiones.md` · `.team/HUECOS.md` H103, H106, H107
