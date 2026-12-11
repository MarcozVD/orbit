# T28 — revisor-seguridad — feat/t28-landing @ 191ad51

apps/landing/public/capturas/agentes.png · L4 (datos internos) · MENOR · captura no referenciada en src pero se publica en el build; muestra preguntas internas del equipo de agentes (permisos de bash, PRs, handoffs), sin secretos ni rutas locales · borrarla del PR o no copiarla a public/
apps/landing/vite.config.ts:9 · L4 · MENOR · build.sourcemap=true publica el código fuente en un sitio estático (sin secretos en él) · desactivar en el build de producción si se publica
(Verificado sin hallazgos) Sin secretos/rutas locales/tokens en src, index.html, favicon ni en abogado-tablero, voz-detalle (vistas) · sin <script> externos, analíticas, fetch, <form>/<input>, mailto ni enlaces http(s) (por tanto sin target=_blank que exija rel) · fuentes Geist auto-hospedadas con OFL.txt, sin @import/url externos · deps: react, react-dom, tailwind, vite, plugin-react, typescript (permisivas, conocidas); el lockfile solo añade el importador apps/landing (+31 líneas, sin paquetes nuevos fuera de los esperados) · scripts/check.sh solo añade el build de landing, justificado.
No verificado: estudiante-detalle.png (no abierta; recorte del mismo tablero) y licencias exactas de la versión resuelta en el lockfile (no auditadas con herramienta).

APROBADO
