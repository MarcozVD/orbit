# T36 — QA de PR #40 (plan_blocks, paso 5) → qa-demo (subagente Claude Haiku) (intento 1)

**Commit:** `feat/t36-study-plan` @ `f72a278` (apilado sobre #39) · **Timebox:** 50 min · **Copia:** `git worktree add C:/Users/mvale/Documents/orbit-wt/qa-t36 f72a278`; copia `C:/Users/mvale/Documents/orbit/.env` (no lo imprimas). Puertos propios (no 1420, 8765, 8877). Al terminar: para solo **tus** procesos por PID, `git worktree remove --force`, `prune` y borra la carpeta (P4).
**Handoff:** `.team/handoffs/T36-builder-conexiones.md` · `DEMO.md` paso 5.

## Verificar
1. `bash scripts/check.sh` exit 0.
2. Perfil Estudiante, con la clave real: "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes" → bloques antes de cada fecha, 0 solapes con clases/bloques del seed, 0 en horas de silencio, tope diario respetado; navega a Calendario y los resalta. Cuenta solapes leyendo la API, no a ojo.
3. Caso que no cabe: lo dice con motivo y no inventa bloques.
4. Abogado: "prepara la audiencia del martes, 4 horas" funciona igual.
5. Groq 429: anota cuántas veces aparece y qué ve la persona (mensaje claro, sin pantalla rota).
## Entrega
`.team/handoffs/T36-qa-demo.md` APROBADO / RECHAZADO, capturas `.team/capturas/T36-qa-*.png`, línea en `.team/canal.md`.
