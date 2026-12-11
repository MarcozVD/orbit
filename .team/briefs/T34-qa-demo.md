# T34 — QA de PR #39 (Inicio con asistente que navega, voz en vivo) → qa-demo (subagente Claude Haiku) (intento 1)

**Commit:** `feat/t34-home-agent` @ `a66f418` · **Timebox:** 60 min · **Copia:** `git worktree add C:/Users/mvale/Documents/orbit-wt/qa-t34 a66f418`; copia `C:/Users/mvale/Documents/orbit/.env` a la copia (tiene la clave de Groq; **no la imprimas**). Puertos propios (no 1420, 8765, 8877). Al terminar: para **tus** procesos por PID, `git worktree remove --force`, `git worktree prune` y borra la carpeta (P4).
**Handoff:** `.team/handoffs/T34-builder-conexiones.md` · Decisiones: D56 (4), (10), (11), D58, D59.

## Verificar
1. `bash scripts/check.sh` exit 0.
2. Inicio: saludo con datos reales del store (no inventados), 2–3 acciones, escribir y hablar; aspecto según `.team/referencias/R-app-objetivo.png`, claro y oscuro.
3. **Con la clave real**: "aparta el jueves de 9 a 11 en el calendario para el recurso Pérez" → cambia a Calendario, el asistente se minimiza al orbe, el bloque aparece resaltado; pasos en lenguaje llano, sin "tool/MCP/JSON".
4. `navigate` no escribe nada (mutates:false); las herramientas que escriben siguen pidiendo clic en flujos (T30).
5. Voz: si no hay micrófono, verifica por pruebas y código que el parcial se reemplaza por el final y que el aviso de privacidad sigue; márcalo NO EJECUTADO.
6. `prefers-reduced-motion` respetado.
## Entrega
`.team/handoffs/T34-qa-demo.md` APROBADO / RECHAZADO, capturas `.team/capturas/T34-qa-*.png`, línea en `.team/canal.md`.
