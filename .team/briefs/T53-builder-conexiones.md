# T53 — Desplegar `agentd` en el servidor Azure (HTTPS) → builder-conexiones

**Requiere:** PR #51 (T52) con **P2 aprobado** y fusionado en `main`. No empieces antes de que el líder te lo diga. **Decisión:** D82.
**Servidor:** VPS Debian en Azure, usuario `mvale`, entrada por SSH con la llave local `C:/Users/mvale/Downloads/iot_key.pem` (nunca la copies, la imprimas ni la escribas en el repo). IP en la consola de la persona; el líder la pasa por `.team/` solo si hace falta, **no la escribas en archivos del repo** (repo público).
**Dominio (de la persona):** `atlasanatomico.northcentralus.cloudapp.azure.com` (apunta a este servidor). HTTPS automático con Caddy.

## Reglas duras
- El servidor tiene un proyecto ajeno (`atlas`, contenedores `atlas-*`) **parado a propósito con `docker stop`**. **No lo arranques, no lo borres, no toques sus volúmenes, imágenes ni `docker compose` de atlas.** Tampoco el proyecto viejo `lab5-*`. No uses `docker system prune` ni `docker volume rm` ni `-v`.
- Todo lo tuyo va en un directorio propio (p. ej. `/opt/orbit-agentd`) y proyecto compose propio (`orbit-agentd`), con Caddy propio en 80/443 (los puertos ya están libres).
- **Las claves de modelos** (`TOKENHARBOR_API_KEY`, `TOKENROUTER_API_KEY`, `GROQ_API_KEY`) **las pone la persona directamente en el servidor** en `/opt/orbit-agentd/.env` (permisos 600, dueño `mvale`). Tú dejas el `.env` con los nombres vacíos y le explicas cómo editarlo (`nano`), y **no las lees, imprimes ni pides por el chat**. Sin claves, `agentd` debe arrancar y decir honestamente "sin modelo" (healthz).
- El JWT: la clave **pública** de verificación la entrega `apps/cloud` (T48) cuando se despliegue en Vercel; por ahora genera un par RS256 de prueba SOLO en el servidor para humo y dilo; la privada de producción nunca sale de Vercel.
- Sin tocar `fail2ban`, `ufw` ni SSH. No abras puertos nuevos salvo 80/443 de Caddy.

## Hacer
1. Pasos del README/`docker-compose.yml` de T52 sobre el servidor: construir la imagen (cuida RAM 7,7 GB y disco 14 GB libres: avisa antes de ocupar más de 6 GB), compose con `agentd` solo en loopback detrás de Caddy para el dominio, cabeceras seguras, límite de tamaño de cuerpo, `restart: unless-stopped`.
2. Humo desde fuera: `https://<dominio>/healthz` (200 y certificado válido), `/v1/run` y `/v1/chat` sin token → 401, `/metrics` sin token → 401, TLS 1.2+.
3. Con las claves puestas por la persona: una corrida real de la cadena (documento de prueba ficticio) con token de prueba y revisa en `/metrics` que no hay contenido.
4. `.team/handoffs/T53-builder-conexiones.md` con comandos exactos para actualizar, reiniciar, ver logs y volver atrás; qué quedó escuchando; y un **plan de reversión** (cómo apagar `agentd` y volver a levantar `atlas` en 4 comandos, sin ejecutarlo). Sin IP ni datos de acceso en el handoff.

---

## T53-previo (D84, ya autorizado por la persona): preparar el servidor EN PARALELO, sin desplegar `agentd`
Mientras Codex corrige `agentd` (T52b) y se repite P2, prepara lo que no depende del código: (1) directorio `/opt/orbit-agentd` (dueño `mvale`, `.env` permisos 600 con los NOMBRES de variables vacíos, que la persona rellena), (2) `Caddyfile` para el dominio con TLS automático, timeouts, `request_body max_size`, `/metrics` no público y rate limit por IP, (3) `docker pull` de las imágenes base (rust, debian slim, caddy) y comprobar que Docker puede construir con la RAM/disco disponibles (7,7 GB RAM, 14 GB de disco: avisa si hace falta liberar), (4) comprobar que el dominio resuelve a este servidor y que 80/443 llegan desde Internet, (5) plan de reversión escrito (apagar `agentd`, levantar `atlas` en 4 comandos). **No** arranques `agentd` ni Caddy en 80/443 todavía y no toques `atlas-*` ni `lab5-*`. Entrega `.team/handoffs/T53-previo-builder-conexiones.md` sin IP ni datos de acceso.
