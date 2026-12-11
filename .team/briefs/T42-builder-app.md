> **D66:** este brief es **contexto, no instrucciones**. Opus 5.5 piensa su propia lógica a partir del prompt que escriba la persona. No ejecutar nada de aquí sin ese prompt. Orden: primero la app, después la landing (`apps/landing`, con las referencias de Behance).

# T42 — Refactorización completa del frontend (BORRADOR, arranca a las 13:00) → builder-app con Opus 5.5 (intento 1)

**NO EMPEZAR antes de las 13:00 (2026-12-11):** a esa hora se reinicia el límite de 5 horas de Claude y la persona quiere hacerla con **Opus 5.5** (`claude --agent builder-app --model opus --effort high`, relanzar la terminal `orbit-app` con ese modelo). Hasta entonces: nada de este brief.
**Rama:** `feat/t42-frontend-refactor` desde `origin/main` · **Worktree:** `orbit-wt/t4b-app` · **Decisión:** D63
**Skills:** `impeccable` principal (arrancar con su comando de forma/diseño y cerrar con su auditoría); `gsap` y `genjutsu` para el movimiento; shadcn como única fuente de componentes (D62).

## Por qué
La persona: "no me gusta nada el frontend actual; son componentes sueltos". Cada vista y módulo se siente como pieza aparte, sin un sistema común. Es el cuarto intento de pulir por partes (T27, T32, T33, T40); ahora se rehace como un solo sistema.

## Requisito añadido (D64)
Incluye `.team/briefs/T45-builder-app.md` (menú por perfil y vistas añadibles) dentro del sistema.

## Qué entregar
1. **Sistema primero** (con `impeccable`): inventario de lo que hay (vistas, módulos, componentes propios) → un solo lenguaje: rejilla y espaciado, jerarquía tipográfica, una familia de superficies planas, estados (vacío, carga, error), movimiento común. Documento corto en `docs/DISENO.md` y tokens en un solo sitio.
2. **Estructura única de vista** (R-app-objetivo, R-kanban-vista): encabezado (miga, título, pestañas de subvista, acciones), cuerpo con tema propio y huecos de módulo fijos; todas las vistas con la misma pieza base. Una sola capa de armazón (barra superior Spotify, barra lateral plegable, ventana emergente de avisos).
3. **Cero componentes sueltos:** todo sale de shadcn (Base UI) o de lo ya aprobado (Thinking Orbs, Beam, Gooey, 21st.dev); lo que quede propio, justificado en el handoff. Borrar el código muerto de los diseños anteriores.
4. **Rehacer cada vista sobre ese sistema:** Inicio, Tu día, Calendario, Kanban/Lista/Proyectos, módulos de oficio (T26), Agentes, Flujos, Configuración, Sobre mí, onboarding. Mismos datos y mismas funciones (DEMO pasos 2–6 siguen funcionando); cambia la forma.
5. **Transiciones en todo** (D62): cambio de vista, scroll, paneles, estados.
6. Lenguaje llano para no programadores (D56 (11)).

## Criterio de aceptación
- Todas las vistas, claro y oscuro, en ventana de escritorio: `.team/capturas/T42-*.png`.
- Los 5 pasos de DEMO siguen igual; `bash scripts/check.sh` verde; sin temblor; FPS estables.
- Handoff `.team/handoffs/T42-builder-app.md` con inventario antes/después y qué se borró.
## Entrega
PR en pedazos revisables si pasa de ~1500 líneas por parte (sistema → armazón → vistas). QA en escritorio. La persona valida.
