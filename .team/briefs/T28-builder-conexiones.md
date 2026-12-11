# T28 — Landing de Orbit → builder-conexiones (intento 1)

**Timebox:** 180 min · **Rama:** feat/t28-landing (desde origin/main) · **Worktree:** `orbit-wt/t5-assistant`
**Objetivo:** tercer entregable de la hackatón: landing de una página que explica Orbit y vende los planes (D38, D49).

## Hacer
1. `apps/landing`: Vite + React + Tailwind 4 (mismo stack), estática, sin backend. Paleta Sky y Geist (como D17).
2. Secciones: héroe ("Tu oficio, tu tablero, tu agente": qué es Orbit en una frase, captura real de la app), cómo funciona (3 pasos: dices tu oficio → Orbit arma tu tablero → hablas y el agente hace el trabajo), diferenciales (voz, flujos que aprende, módulos por oficio, agentes por MCP, todo local), oficios (abogado, estudiante, contador, médica; resto "próximamente"), **planes** D49 (Gratis 0 USD; Pro 10 USD/mes; Equipos 7 USD por persona/mes, Pro −30 %, ej. 10 personas = 70 USD; acumulativos según IDEA §23), preguntas frecuentes, pie con créditos.
3. Precios: estructura propia ahora; a las 19:00 el líder trae el prompt de 21st.dev (6247, MIT) y se adapta.
4. Capturas reales de `.team/capturas/` (nada inventado). Sin formularios que recojan datos (sin backend). Sin marcas ajenas.
5. Script `pnpm --filter landing build` y entrada en `scripts/check.sh` si es barato.

## Criterio de aceptación
- [ ] `pnpm --filter landing dev` muestra la página completa, responsive 375/768/1440, claro.
- [ ] Lighthouse accesibilidad ≥ 90. Capturas `.team/capturas/T28-*.png`.

## Entrega
PR + handoff. QA por subagente Claude Haiku; P2 no aplica salvo dependencias nuevas.
