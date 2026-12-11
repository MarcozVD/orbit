# T47 — Que los pasos 3 y 5 de la demo cierren con la frase exacta, y que el modelo no se acabe → builder-conexiones (intento 1)

**Rama:** `fix/t47-demo-steps` desde `origin/main` (tras fusionar #43/#44) · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 150 min · **Prioridad máxima:** sin esto no hay video (cierre sáb 13:00, D65).
**Hallazgos de QA (`.team/canal.md` 11:40, `.team/handoffs/T29-qa-demo.md`):**
- Paso 3: la frase del guion («me notificaron por estado un auto en el proceso Pérez») solo llama `find_project` y **pregunta** en vez de crear el ítem, calcular el plazo y agendar. Ya pasa en `main`.
- Paso 5: «tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes» pregunta el espacio y **no llega a `plan_blocks`**.
- Groq gratis: además del TPM (8000/min, mitigado por T37) hay **TPD = 200 000 tokens/día** y ya se agotó hoy. `rateLimit.ts` no lo modela y muestra un aviso engañoso. `ORBIT_LLM_FALLBACK_MODEL` no está definido en ningún sitio: el respaldo de T41 está inerte.

## Hacer
1. **Frases del guion de punta a punta, sin preguntas:** perfil abogado, paso 3: ítem + plazo (CGP art. 318, reposición, fecha de notificación hoy) + bloque propuesto + recordatorio, pidiendo solo el clic de confirmación (T30). Perfil estudiante, paso 5: asume el espacio «Entregas» (o el que corresponda) y llama `plan_blocks`. Si falta un dato de verdad, usa un valor por defecto razonable y dilo; pregunta solo cuando no se pueda seguir. Revisa `selectTools` (`tools.ts:812`) y el prompt del sistema; coordina con builder-nucleo (el plazo).
2. **Pruebas con el modelo real y con uno simulado** de las dos frases exactas; registro de cuántos tokens gastan.
3. **TPD:** modela el límite diario (lee los encabezados `x-ratelimit-*`), y cuando se agote, mensaje honesto («se acabó el cupo de hoy del modelo; cambia de modelo en Configuración») en vez de reintentar 5×.
4. **Respaldo real:** con T43 (modelo propio) deja documentado y probado cómo usar `tokenharbor2` (DeepSeek, OpenAI-compatible, `https://tokenharbor.ai/v1`, modelo `deepseek-v4.1-flash-1017`) como modelo principal o de respaldo del asistente, **sin escribir la clave en ningún archivo del repo**; define `ORBIT_LLM_FALLBACK_MODEL` en el arranque de la demo. La persona tiene la clave en `~/.config/opencode/opencode.json`; no la leas en voz alta ni la imprimas.
5. Handoff con capturas de las dos frases funcionando en la ventana de escritorio.

## Entrega
PR + `.team/handoffs/T47-builder-conexiones.md`, `bash scripts/check.sh` verde. QA (T29 otra vez) + P2 (claves).
