# T28 — Revisión de seguridad P2 de la landing (PR #33) → revisor-seguridad (intento 1)

**Commit:** `feat/t28-landing` @ `191ad51` (`git diff origin/main...191ad51`), solo lectura.
## Revisar (L4)
- Sin secretos, claves ni rutas locales en `apps/landing` ni en las capturas.
- Sin scripts, analíticas ni fuentes externas no declaradas; CDNs con integridad o empaquetados.
- Formularios/CTA: no recogen datos ni envían a terceros.
- Dependencias nuevas: licencias permisivas, sin paquetes sospechosos; cambios en `scripts/check.sh` y en el lockfile justificados.
- Enlaces externos con `rel="noopener noreferrer"`.
## Entrega
`.team/handoffs/T28-revisor-seguridad.md` con APROBADO / RECHAZADO (MAYOR / MENOR) y una línea en `.team/canal.md`.
