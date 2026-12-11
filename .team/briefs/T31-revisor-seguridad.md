# T31 — P2 de PR #35 → revisor-seguridad (intento 1)
**Commit:** `feat/t31-quiet-hours` @ `668887d` (`git diff origin/main...668887d`), solo lectura.
## Revisar
- Ruta `PUT /api/settings/quiet-hours`: misma protección que el resto de la API local (guard/token, solo localhost), validación de entrada estricta.
- Migración 0014: no destructiva, sin SQL armado con texto del usuario.
- Que desactivar las horas de silencio no salte otras protecciones (L4.10) ni exponga datos en avisos.
## Entrega
`.team/handoffs/T31-revisor-seguridad.md` APROBADO / RECHAZADO (MAYOR / MENOR) y una línea en `.team/canal.md`.
