# T5 — Revisión de seguridad P2 → revisor-seguridad (solo lectura)

**Timebox:** 30 min · **Rama:** `feat/t5-assistant` en `C:/Users/mvale/Documents/orbit-wt/t5-assistant` (léela ahí; no edites nada)
**Handoff del builder:** `.team/handoffs/T5-builder-conexiones.md` · **Brief:** `.team/briefs/T5-builder-conexiones.md`

## Qué revisar (LINEAMIENTOS L4 y L3.4)
- `crates/llm`: la clave de Groq (llavero `orbit`/`groq_api_key` o `GROQ_API_KEY` de `.env`) nunca se devuelve, imprime, registra ni escribe (L4.1, L4.12); errores del proveedor no filtran la clave ni cabeceras; guard L4.4 (bind local, token en tiempo constante, `Host`/`Origin`); límites de tamaño; sin `unwrap()`/pánicos en rutas de petición (L3.4).
- `apps/desktop/src/assistant`: toda llamada a herramienta propuesta por el LLM se valida con zod antes de ejecutarse (L4.2); nada ejecuta comandos ni abre URLs arbitrarias (L4.5); tope de pasos; aviso cuando se envían datos a la nube (L4.7); la respuesta del modelo no se inyecta como HTML.
- Que la clave no esté en ningún archivo del diff, ni en tests, ni en handoffs: `git -C <worktree> diff origin/feat/t1-base... | grep -iE "gsk_|api[_-]?key"` y revisa resultados. **No abras ni imprimas `C:/Users/mvale/Documents/orbit/.env`.**

## Entrega
`C:/Users/mvale/Documents/orbit/.team/handoffs/T5-seguridad.md` con hallazgos (`ruta:línea`, severidad BLOQUEANTE/IMPORTANTE/SUGERENCIA, regla) y veredicto `APROBADO` o `RECHAZADO`.
