# Handoff — T53 (desplegar `agentd` en el servidor Azure) → builder-conexiones

**Fecha:** 2026-12-11 ~22:10
**Origen:** `main` @ `4f05179` (#51 fusionado, P2 aprobado en `.team/handoffs/T52b-seguridad.md`).
**Estado:** `agentd` y Caddy **arriba y sirviendo por HTTPS** en el dominio del brief. **Sin claves de modelos** (a propósito): `agentd` arranca y responde 503 honesto en las rutas de modelo. Listo para que la persona ponga las claves en `/opt/orbit-agentd/.env`.

Sin IP ni datos de acceso en este archivo. La llave SSH nunca salió de `Downloads` ni se copió al repo.

---

## 1 · Qué quedó escuchando

| Dónde | Puerto | Qué |
|---|---|---|
| Host (publicado por Caddy) | **80 y 443/tcp + 443/udp** | Caddy propio del proyecto `orbit-agentd`, TLS de Let's Encrypt |
| Red interna de Docker | `agentd:8787` | `agentd` — **no hay puerto publicado en el host** (más estricto que el compose del repo, que publicaba `127.0.0.1:8787`) |
| Host | `127.0.0.1:8787` | **cerrado** (`curl` local falla: `connection refused`) — comprobado |
| Host | 8787 desde Internet | filtrado (comprobado con `TcpClient` antes de desplegar y sigue igual) |

`docker compose ps`: `orbit-agentd-agentd-1 Up (healthy)` y `orbit-agentd-caddy-1 Up`. `restart: unless-stopped` en los dos. Volúmenes propios: `orbit-agentd_agentd-records`, `orbit-agentd_caddy-data`, `orbit-agentd_caddy-config`. **Nada de `atlas`/`lab5` se tocó**: sus contenedores siguen `Exited` como estaban y no se ejecutó `prune`, `volume rm` ni `-v`.

## 2 · Estructura en el servidor (sin datos sensibles)

```
/opt/orbit-agentd/
  src/                     repo público clonado (main @ 4f05179)
  docker-compose.yml       proyecto orbit-agentd: agentd + caddy (red interna)
  Caddyfile                TLS, timeouts, cabeceras, límite por IP, /metrics 404
  Dockerfile.caddy         Caddy 2.11.9 + mholt/caddy-ratelimit (validado con list-modules)
  agentd.toml              copia de agentd.example.toml (RS256, iss=orbit, aud=agentd)
  prompts/                 los 5 .md del repo
  rules/                   abogado.example.json (forma, no contenido real)
  jwt-public.pem           pública del par RS256 **de prueba**, generado solo aquí
  test-jwt-private.pem     600 mvale — privada de prueba, no sale del servidor
  mint-token.sh            acuña tokens de humo (server-only)
  .env                     600 mvale; **solo nombres**, valores vacíos
  LEEME.txt                instrucciones en español para la persona
```

## 3 · Evidencia del despliegue y del humo

Build (desde `main`, contexto = raíz del repo):

```sh
cd /opt/orbit-agentd/src
docker build -f crates/agentd/Dockerfile -t orbit-agentd:local .
#   → imagen orbit-agentd:local, 155 MB, `Finished release profile in 4m 37s` (2 vCPU)
docker compose up -d --no-build      # desde /opt/orbit-agentd
```

Pruebas **desde fuera**, contra el dominio del brief:

| Prueba | Comando | Resultado |
|---|---|---|
| healthz + certificado | `curl -sS -o - -w '%{http_code} %{ssl_verify_result}' https://<dominio>/healthz` | **200** `{"status":"ok"}` · `ssl_verify_result=0` (certificado válido, sin `-k`) |
| Certificado | `openssl x509 -noout -issuer -dates` (dentro del volumen) | emisor **Let's Encrypt**, `CN=<dominio>`, válido **12 dic 2026 → 12 mar 2027** |
| HTTPS forzado | `curl http://<dominio>/healthz` | **308** → `https://<dominio>/healthz` |
| `/v1/run` sin token | `POST` con cuerpo válido | **401** `{"error":"Falta el token de acceso. Inicia sesión en Orbit."}` |
| `/v1/chat` sin token | idem | **401** misma frase |
| Token caducado | token con `exp` en el pasado | **401** `"Tu sesión expiró. Vuelve a iniciar sesión."` |
| `/metrics` desde Internet | con y sin `X-Metrics-Token` | **404** en ambos casos |
| TLS mínimo | `openssl s_client --tls1_1` contra 443 | alerta `protocol version` → **mínimo TLS 1.2**; TLS 1.2 explícito responde 200 |
| Cabeceras | `curl -D -` | `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, **sin** `Server` |
| Cuerpo máximo | POST de 1,1 MB | **413** en Caddy (límite 1 MiB) |
| Rate limit por IP | 40 GET seguidos a `/healthz` | **13×200 y 27×429** (límite 30/min por IP, plugin activo) |
| Sin claves = honesto | `POST /v1/chat` **con** token de prueba | **503** `"El servicio no tiene un modelo configurado para este paso. Avisa a quien administra el servidor."` |
| Sin claves = honesto (SSE) | `POST /v1/run` con token | **200 SSE** con `step error` + evento `error` 503 con la misma frase (diseño: el stream ya está abierto) |
| Healthcheck del contenedor | `docker inspect .State.Health` | `healthy`, `ExitCode 0`, salida `{"status":"ok"}`, intervalo 15 s |
| Reinicio | `docker compose restart agentd` | vuelve solo a `healthy` en ~10 s; `https://<dominio>/healthz` 200 sin tocar Caddy |
| Registros sin contenido | `/var/lib/agentd/records.jsonl` | campos `request_id, account, plan, agent, tokens, ms, cost_usd, cached, error` — **sin el texto del documento** |
| Errores del servicio | `docker compose logs agentd` | **0** líneas `ERROR`; solo WARN honestos de "level has no key" |

## 4 · Lo que P2 dejó pendiente de validar (todo comprobado en el servidor)

| Pendiente | Resultado |
|---|---|
| `docker build`/`run` real con `read_only`, `cap_drop`, `no-new-privileges` | ✅ `inspect`: `readonly=true`, `capdrop=["ALL"]`, `secopt=["no-new-privileges:true"]`, `user=agentd` (UID 10001) |
| `/healthz` responde al healthcheck con `curl` | ✅ healthcheck `healthy`, salida `{"status":"ok"}` |
| `libdbus`/`keyring` al arrancar | ✅ arranca sin error. **Mejor aún:** `ldd` del binario solo enlaza `libc/libm/libgcc` → `reqwest` va con **rustls** y `keyring 4.2` con **zbus**: la imagen **no necesita** `libssl3` ni `libdbus-1-3` (se instalaron igual, inertes) |
| Digest `rust:1.100.1` existe | ✅ `rust:1-bookworm` = `rust@sha256:e8e9a265…b85` (el del `Dockerfile`); `debian:bookworm-slim` = `@sha256:e67eeead…c0e` (el del `Dockerfile`) |
| Caddy con `mholt/caddy-ratelimit` | ✅ `caddy list-modules` lo lista; el límite responde **429** de verdad |
| `stream_timeout` válido en la versión instalada | ✅ `caddy validate` → `Valid configuration` **y** el Caddy real arrancó con él (190 s) |
| TLS emitido | ✅ Let's Encrypt, HTTP-01, renovación automática |
| `/metrics` 404 desde Internet | ✅ 404 incluso enviando `X-Metrics-Token` |
| Prueba corta de concurrencia del mismo `sub` | ⚠️ **Intentada y no observable sin claves** (ver HUECO 3). 8 `POST /v1/chat` en paralelo con el mismo `sub`: **8×503**, ninguna 429; los 8 `admit`/fallo ocurren en ~20 ms (registros `18f0628e…` de 03:03:37.34 a .38), así que nunca coinciden dos en el semáforo de 2. La ruta está cubierta por las pruebas unitarias (`concurrency_refuses_the_third_request_of_one_account`, `concurrency_has_a_global_ceiling`) |

## 5 · Comandos para operar (los mismos de `LEEME.txt`, en español, en el servidor)

**Actualizar a `main`:**
```sh
cd /opt/orbit-agentd/src && git fetch origin && git checkout main && git pull --ff-only
cd /opt/orbit-agentd && docker compose up -d --build && docker compose ps
```

**Ver estado y registros:**
```sh
cd /opt/orbit-agentd
docker compose ps
docker compose logs -f agentd          # JSON, sin contenido
docker compose logs -f caddy           # TLS y accesos
docker compose exec agentd tail -n 20 /var/lib/agentd/records.jsonl
```

**Métricas (solo desde el servidor; necesitan `AGENTD_METRICS_TOKEN` de ≥32 caracteres en `.env`):**
```sh
docker compose exec agentd curl -sS -H "X-Metrics-Token: <token>" http://127.0.0.1:8787/metrics
```

**Poner las claves (la persona, `nano /opt/orbit-agentd/.env`, guarda 600) y activarlas:**
```sh
cd /opt/orbit-agentd && docker compose up -d      # recrea agentd con el .env nuevo
```

**Cambiar la clave pública del JWT cuando `apps/cloud` la entregue:**
```sh
cp <publica>.pem /opt/orbit-agentd/jwt-public.pem && docker compose restart agentd
```

**Rotar el Caddyfile:**
```sh
cd /opt/orbit-agentd && docker compose up -d caddy
```

## 6 · Plan de reversión (escrito, **no ejecutado**)

```sh
cd /opt/orbit-agentd && docker compose down        # 1) apaga agentd y Caddy (sin -v)
sudo ss -ltn | grep -E ':(80|443) ' || echo "80/443 libres"   # 2) comprobar puertos
cd /srv/atlas && docker compose up -d              # 3) devolver atlas (solo si se pide)
docker volume rm orbit-agentd_caddy-data           # 4) opcional: borrar certificado propio
```
Los certificados viven en `orbit-agentd_caddy-data`, **separado** de `atlas_caddy_data`. Apagar `orbit-agentd` no afecta a `atlas` ni a `lab5`.

## 7 · NO EJECUTADO

- **Corrida real de la cadena con claves** (guion del brief, punto 3): el líder pidió dejar las claves para la persona. Cuando estén, basta el `mint-token.sh` y un `POST /v1/run` con un documento ficticio.
- **Prueba de carga con paralelismo real y desconexión SSE** (pendiente de P2): necesita modelo; sin claves el fallo es inmediato.
- **Reboot del servidor**: no se reinició la máquina. El compose tiene `restart: unless-stopped`, que es lo que hace falta; no se arriesgó un reinicio con proyectos ajenos parados a propósito.

## 8 · Atajos tomados

- **HUECO: los archivos de despliegue viven solo en el servidor** (`docker-compose.yml` con el servicio `caddy`, `Caddyfile` con upstream `agentd:8787`, `Dockerfile.caddy`). El repo trae `crates/agentd/Caddyfile.example` (Caddy en el host, proxy a `127.0.0.1:8787`) y un compose solo de `agentd`. Propuesta para T53b: `deploy/agentd/` en el repo con el dominio como `{$AGENTD_DOMAIN}` y el upstream por variable, para que el despliegue sea reproducible desde `main`.
- **HUECO: el límite por IP cubre también `/healthz`** (30/min por IP). Un monitor que sondee cada segundo se comerá 429. Si `apps/cloud` va a sondear, hay que excluir `/healthz` del `rate_limit` o subir la ventana.
- **HUECO: concurrencia por `sub` no verificada en vivo** (ver §4): sin claves no hay ventana de solapamiento. Queda para el humo con claves.
- **HUECO: `rules/abogado.example.json` es forma, no contenido.** El servidor aún no tiene las reglas reales de `crates/core`; el perfil funciona pero sin plazos propios.
- **HUECO: `/metrics` sigue en 503** hasta que la persona ponga `AGENTD_METRICS_TOKEN` (≥32). No se inventó un token por ella.
- **HUECO: la clave privada de prueba vive en `/opt/orbit-agentd/test-jwt-private.pem`** (600) para poder repetir el humo. Borrarla junto con `mint-token.sh` cuando `apps/cloud` entregue su clave pública real. La de producción nunca sale de Vercel.
- **HUECO: no se añadió cabecera `Permissions-Policy` ni CSP** porque el servicio solo devuelve JSON/SSE; si `apps/cloud` proxya HTML desde aquí, revisar.

## 9 · Lo siguiente (T54 y persona)

1. **Persona:** `nano /opt/orbit-agentd/.env` → claves + `AGENTD_METRICS_TOKEN` (`openssl rand -hex 32`) → `docker compose up -d`.
2. **Humo con claves:** `./mint-token.sh` + `POST /v1/run` (documento ficticio) y mirar `/metrics` (sin contenido) y los registros.
3. **T54:** el contrato del token con `apps/cloud` (cloud aún no emite JWT RS256 con `iss=orbit`, `aud=agentd`, `iat`, `exp`). Hasta entonces, todo token válido de Vercel dará **401**: el servicio está arriba y verifica bien, pero **no hay emisor**.
4. Repetir P2 si el líder lo pide: esta vez sobre el árbol desplegado (`main` @ `4f05179` + estos archivos de despliegue).
