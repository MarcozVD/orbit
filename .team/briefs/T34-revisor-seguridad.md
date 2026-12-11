# T34 — P2 de PR #39 → revisor-seguridad (intento 1)
**Commit:** `feat/t34-home-agent` @ `a66f418` (`git diff origin/main...a66f418`), solo lectura.
## Revisar
- Herramienta `navigate`: solo cambia de vista; destinos de una lista cerrada; no abre URLs ni rutas arbitrarias; `mutates:false` es correcto.
- Voz por trozos: audio solo a Groq por la vía existente, sin guardarlo en disco ni en logs; aviso de privacidad intacto; sin la clave en el cliente.
- Saludo contextual: no envía al modelo más datos de los necesarios.
- Dependencia nueva `gsap`: licencia y versión; lockfile coherente.
## Entrega
`.team/handoffs/T34-seguridad.md` APROBADO / RECHAZADO (MAYOR / MENOR) y una línea en `.team/canal.md`.
