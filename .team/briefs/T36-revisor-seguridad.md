# T36 — P2 de PR #40 → revisor-seguridad (intento 1)
**Commit:** `feat/t36-study-plan` @ `f72a278`, apilado sobre #39: revisa `git diff a66f418...f72a278` (solo lo de T36), solo lectura.
## Revisar
- `plan_blocks` mutates:true; límites de entrada (1–6 compromisos, horas acotadas, fechas válidas) para que el modelo no pueda crear cientos de bloques.
- No escribe fuera del espacio/perfil activo; ids validados.
- Seed nuevo sin datos reales de personas.
- "Refresco de vistas tras error": no oculta errores ni deja estado a medias sin decirlo.
## Entrega
`.team/handoffs/T36-seguridad.md` APROBADO / RECHAZADO (MAYOR / MENOR), línea en `.team/canal.md`.
