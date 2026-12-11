# Huecos, ronda 1 → huecos

**Timebox:** 45 min · trabaja en el repo principal; escribes `.team/HUECOS.md`.

## Hacer
Recorre los handoffs (`T1`, `T2`, `T3`, `T4a`, `T4b`, `T5`, `T5-seguridad` (los MENOR), `T8`, `T13`, `T18` y los de QA) y pasa a `.team/HUECOS.md` cada atajo y hueco abierto que no esté ya: dónde, qué falta, impacto en la demo, quién lo tapa y prioridad. Incluye al menos:
- `.env.local` huérfano tras un cierre sucio (`demo --ui` falla con error 183).
- Casos de reglas `pending-lawyer`.
- Atajos de T5: `amount`/`unit` fijos cuando viene `rule_id`, `calculation_id` nulo, `source_item_id` sin enviar.
- MENOR de T5-seguridad que no se taparon.
- `respuestas.md` en UTC (§12; lo arregla builder-nucleo).
Marca 🔴 lo que rompe la ruta del video (`.team/DEMO.md`).

## Entrega
`.team/handoffs/huecos-r1.md` con la lista de 🔴 al principio.
