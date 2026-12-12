# Handoff — T53-previo (preparar servidor, sin desplegar) → builder-conexiones

**Fecha:** 2026-12-11 ~21:15
**Alcance:** solo preparación del servidor. **No se desplegó ni se arrancó nada** (`agentd` no existe todavía en la máquina, Caddy no está corriendo, 80/443 quedan libres).
**Código:** sin cambios. `crates/agentd` no se tocó (lo corrige Codex). Worktree T52 sigue en `be5be0d` local, remoto `dc6f66e`; nada empujado.

---

## 1 · Qué quedó preparado (todo en el servidor, nada en el repo)

Directorio propio **`/opt/orbit-agentd`** (dueño `mvale`, `0755`; `data/` en `0750`):

| Archivo | Estado | Qué es |
|---|---|---|
| `.env` | **`-rw------- mvale mvale`**, 397 B | Solo los **nombres** de las variables, **valores vacíos**: `TOKENHARBOR_API_KEY`, `TOKENROUTER_API_KEY`, `GROQ_API_KEY`, `AGENTD_METRICS_TOKEN`. Los rellena la persona con `nano`, nunca por chat |
| `Caddyfile` | validado | TLS automático, `admin off`, timeouts (`read_header 10s`, `read_body 30s`, `idle 2m`), `request_body max_size 2MB`, `/metrics` → `respond 404` (nunca público), límite por IP (60/min y 300/h, burst 20), cabeceras HSTS/nosniff/no-referrer/CORP, `-Server`, `reverse_proxy agentd:8787` con `dial_timeout 5s`, `response_header_timeout 120s` y health check a `/healthz` |
| `Dockerfile.caddy` | **construido** | `caddy:2.11.9-builder-alpine` + `xcaddy build v2.11.9 --with github.com/mholt/caddy-ratelimit`, y un `RUN caddy list-modules \| grep -q http.handlers.rate_limit` que **falla el build** si el plugin no entra. Imagen resultante: `orbit-caddy:local` (161 MB) |
| `docker-compose.yml` | `docker compose config` → **valid** | Proyecto `orbit-agentd`: `agentd` (`orbit-agentd:local`, red **interna**, sin puertos publicados, `AGENTD_BIND=0.0.0.0:8787`, `read_only: true`, `tmpfs: /tmp`, `cap_drop: ALL`, `no-new-privileges`, `mem_limit 512m`, `cpus 1.0`, `pids_limit 128`, logs 10m×3, `restart: unless-stopped`) + `caddy` (`orbit-caddy:local`, 80/443 + 443/udp, volúmenes `caddy-data`/`caddy-config`, `mem_limit 256m`, `pids_limit 64`) |
| `.dockerignore` | copiado | `.env`, `data`, `*.pem`, `agentd.toml` fuera del contexto de build |
| `LEEME.txt` | copiado | Instrucciones en español para la persona: rellenar claves, generar `AGENTD_METRICS_TOKEN` con `openssl rand -hex 32`, cómo comprobar los permisos del `.env` |
| `prompts/`, `rules/` | vacíos | Se copian del PR fusionado cuando el líder lo diga |

**`/metrics` cerrado**: en Caddy responde 404 desde Internet; se lee por túnel SSH (`ssh -L`) contra `127.0.0.1:8787`.

## 2 · Imágenes base descargadas

`rust:1-bookworm` (2,24 GB), `debian:bookworm-slim` (116 MB), `caddy:2.11.9-alpine` (92 MB), `caddy:2.11.9-builder-alpine` (410 MB). `docker build` de la Caddy propia terminó **bien** (prueba real de que el build funciona en esta máquina).

## 3 · Dominio y puertos

- El nombre del brief resuelve a la IP del servidor (**registro A correcto**, sin AAAA → IPv4 solamente, Caddy no peleará con IPv6).
- **80 y 443 abiertos desde Internet**: comprobado con un listener temporal de 30–120 s en el servidor y un `TcpClient` desde este PC → `OPEN` en ambos. Los listeners se mataron y **se verificó que 80/443/8787 quedan libres** (`ss -ltn` limpio, sin procesos de prueba).
- **8787 filtrado desde Internet** (timeout) — y en el compose no se publica: `agentd` solo se alcanza por la red interna desde Caddy.
- No se pidió emisión de certificado: eso ocurre al arrancar Caddy, y **no se arrancó**.

## 4 · Capacidad (avisos, como pedía el brief)

- **Disco**: 30 GB, **8,7 GB libres** (69 % usado) después de bajar las imágenes y construir Caddy. `docker system df` del servidor: 7,1 GB de imágenes (3,6 GB reclamables), 1,4 GB de build cache, 444 MB de volúmenes. **No se limpió nada**: ese espacio es de `atlas`/`lab5` y las reglas duras lo prohíben (`docker system prune`, `volume rm`, `-v`). Si el build de `agentd` se queda corto, hay que pedir autorización a la persona para tocar caché de build; hoy **con 8,7 GB debería alcanzar** (imagen `rust` ya descargada, capa de build ~2 GB con `--mount=type=cache`).
- **RAM**: 7,8 GB totales, ~7,2 GB disponibles (los contenedores de `atlas` están parados). Suficiente con `mem_limit 512m` para `agentd`.
- **CPU**: **2 vCPU**. Compilar `agentd` en release con 2 núcleos y `-j2` tarda del orden de 10–20 min la primera vez; conviene lanzarlo en `nohup` y no esperar en la sesión SSH.
- **Docker** 29.9.1, **Compose** v5.6.0, `sudo` sin contraseña para `mvale`.

## 5 · Lo ajeno sigue intacto

`docker ps -a` antes y después: `atlas-api-1` Exited (137), `atlas-caddy-1` Exited (0), `atlas-postgres-1` Exited (0), `atlas-review-1` Exited (137), y los seis `lab5-*` Exited. **No se arrancó, paró, borró ni se tocaron volúmenes, imágenes ni el compose de `atlas`/`lab5`.** No se ejecutó `prune` de ningún tipo.

## 6 · Plan de reversión (escrito, probado en seco)

Dentro de `/opt/orbit-agentd`:

```sh
docker compose stop agentd          # 1) apagar el servicio nuevo
docker compose down                 # 2) quitar contenedores y red (sin -v: los volúmenes de Caddy quedan)
ss -ltn | grep -E ':(80|443) '      # 3) comprobar que 80/443 quedaron libres
cd /srv/atlas && docker compose up -d   # 4) devolver atlas a como estaba (solo si la persona lo pide)
```

Los certificados y su cuenta ACME viven en el volumen `caddy-data` (proyecto `orbit-agentd`), separado del de `atlas` (`atlas-caddy-1` tiene el suyo). Borrar solo ese volumen (`docker volume rm orbit-agentd_caddy-data`) revoca el certificado de facto; no hace falta ahora.

## 7 · Evidencia

Todo por SSH con la llave local **fuera del repo**; nunca se copió, imprimió ni escribió en el repo. Comandos (sustituyendo `$H` por el nombre del brief):

```sh
ssh -i <llave_local> mvale@$H 'hostname; uname -srm; docker --version; docker compose version'   # iot / 6.1.0-58-cloud-amd64 / 29.9.1 / v5.6.0
ssh -i <llave_local> mvale@$H 'docker ps -a --format "{{.Names}}|{{.Status}}"'                    # atlas-* y lab5-* parados, sin cambios
ssh -i <llave_local> mvale@$H 'docker run --rm -v /opt/orbit-agentd/Caddyfile:/etc/caddy/Caddyfile:ro orbit-caddy:local caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile'
#   → "Valid configuration"
ssh -i <llave_local> mvale@$H 'docker run --rm orbit-caddy:local caddy list-modules | grep rate_limit'
#   → "http.handlers.rate_limit"
ssh -i <llave_local> mvale@$H 'cd /opt/orbit-agentd && docker compose config --quiet'              # válido
ssh -i <llave_local> mvale@$H 'ls -la /opt/orbit-agentd'                                          # .env en -rw------- mvale mvale
ssh -i <llave_local> mvale@$H 'sudo ss -ltn | grep -E ":(80|443|8787)\b"'                          # limpio al terminar
```

Desde este PC: `TcpClient` a 80 → **OPEN (403 ms)**, 443 → **OPEN (1745 ms)**, 8787 → timeout (filtrado).

## 8 · NO EJECUTADO (a propósito o por dependencia)

- **Build de la imagen `agentd`** y `docker compose up`: depende de que #51 esté corregido, P2 aprobado y fusionado. **No se intentó.**
- **Arranque de Caddy / emisión real del certificado**: lo prohíbe el brief para esta fase. El `Caddyfile` valida, pero el certificado solo se pide al levantar el servicio.
- **`/healthz` por HTTPS** y `docker build` con `read_only` del `agentd` real: necesitan la imagen.
- **`docker pull` de la imagen base del `Dockerfile` de `agentd`**: ese `Dockerfile` puede cambiar en T52b (`rust`/`debian` por versión, `libdbus` fuera según el hallazgo de T52); se usará la etiqueta que traiga el PR fusionado.

## 9 · Atajos tomados

- **HUECO: `LEEME.txt`, `Caddyfile`, `Dockerfile.caddy` y `docker-compose.yml` viven solo en `/opt/orbit-agentd`**, no en el repo: el brief pide no escribir datos del servidor en el repo y aún no hay carpeta de despliegue acordada. Propuesta para T53: añadirlos bajo `deploy/agentd/` con el dominio como variable (`{$ORBIT_DOMAIN}`) y una nota en el README. Si no se hace, el despliegue no es reproducible desde `main`.
- **HUECO: rate limit por IP en Caddy** (60/min, 300/h) es un número elegido a ojo para una app de un solo usuario; no hay medición de tráfico real. Se ajusta en el `Caddyfile` sin tocar código.
- **HUECO: `mem_limit`/`cpus`/`pids_limit`** (512m/1.0/128 y 256m/1.0/64) son estimaciones: `agentd` en release con 5 agentes en memoria debería caber de sobra, pero no se ha medido con carga real.
- **HUECO: el `.env` del servidor solo tiene nombres**; hasta que la persona pegue las claves, el despliegue honesto es `/healthz` en `degraded` y `503` en `/v1/*`, que es lo que el código ya hace sin claves.
- **HUECO: no se tocó la caché de build del servidor** (1,4 GB) ni imágenes reclamables (3,6 GB) por las reglas duras; si falta disco en el build, hay que pedir permiso.

## 10 · Lo que necesito del líder para T53

1. #51 corregido, P2 aprobado y **fusionado** (`main` como origen del build).
2. Decisión sobre la carpeta `deploy/agentd/` del repo (ver primer HUECO).
3. Que la persona haya rellenado `/opt/orbit-agentd/.env` (claves + `AGENTD_METRICS_TOKEN` ≥ 32 caracteres).
4. Permiso explícito para `docker compose up -d --build` (publicará 80/443 y pedirá el certificado).
