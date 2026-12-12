# T52b — builder-nucleo — HECHO

**Rama / commits de código** `feat/t52-agentd` · `f94e163`, `a182272`, `b8374d9` · [PR #51](https://github.com/MarcozVD/orbit/pull/51)

**Tiempo hasta la verificación local** ≈25 min de 120 · Continuación del WIP `be5be0d`.

## Qué se hizo

- **P2 1, 2 y 7.** Cada intento de proveedor reserva atómicamente tokens de la cuenta y del presupuesto global. Aplica también al respaldo y al reintento de formato. El presupuesto global de tokens se aplica con precios en cero. El presupuesto opcional en USD exige precios positivos para cada destino. El costo estimado se reserva junto a los tokens. Si el proveedor puede haber facturado y el uso queda sin confirmar, se conserva la reserva. Las dos rutas de modelo comparten el límite simultáneo por `sub` y el semáforo global.
- **P2 3.** Plazo de ejecución de 180 s por defecto. La desconexión interrumpe SSE y libera permisos. El canal admite hasta nueve eventos por cadena. `TimeoutLayer` limita el tiempo hasta las cabeceras, incluida la lectura del cuerpo.
- **P2 4, 6 y 13.** Compose limita memoria, CPU y procesos y comprueba `/healthz`. Enlaza todas las interfaces dentro del contenedor y publica en loopback. Las claves de modelo vacías se tratan como ausentes. La imagen incluye `libdbus-1-3`, usa `Cargo.lock`, fija las bases por digest y limita el contexto con `.dockerignore`. El ejemplo de Caddy configura TLS, límite por IP, plazos, tamaño máximo y rutas públicas explícitas.
- **P2 5, 8, 9 y 12.** `/healthz` devuelve exactamente `{"status":"ok"}`. El diagnóstico pasa a `/metrics`, con token de al menos 32 caracteres y acceso local. JWT exige `iss`, `aud`, `iat` y una vigencia máxima de 1 h. HS256 requiere habilitación explícita. La caché incluye la cuenta en la huella.
- **P2 14.** El cliente compartido envía `max_tokens` para las peticiones de `agentd` y corta cuerpos de proveedor mayores a 1 MiB. El límite de salida del plan se aplica al conjunto de intentos de la petición.
- El CI anterior falló en la prueba de persistencia de `llm` al cambiar de host. La primera corrida local también ejecutó ese fixture, que intenta borrar la entrada de Groq en el llavero del sistema. El handoff anterior registró que faltaba esa clave. El fixture corregido mantiene el host durante la prueba.

## Evidencia

- `cargo test -p agentd` pasó 88 pruebas. Incluye carrera concurrente de cuota, presupuesto global antes del respaldo, timeout de SSE y chat, desconexión TCP, límites de concurrencia, aislamiento de caché, JWT incompleto y métricas.
- `cargo test -p llm` cubrió el envío de `max_tokens` y el límite de cuerpo del proveedor. El fixture de persistencia se verificó con `cargo test -p llm --test router`.
- `cargo clippy -p agentd -p llm --all-targets -- -D warnings` y `cargo fmt -p agentd -p llm -- --check` pasaron.
- `bash scripts/check.sh` pasó con Git Bash en Windows. Incluyó compilación y pruebas del workspace, clippy, generación de tipos sin cambios, chequeos web y 205 pruebas de escritorio.
- El binario local arrancó con RS256 y tres claves de modelo vacías. `/healthz` devolvió el JSON exacto. Chat devolvió 401 sin JWT y 503 con JWT válido por falta de proveedor. Las métricas respondieron 401 sin token y 200 con el token correcto.
- `docker compose -f crates/agentd/docker-compose.yml config --no-env-resolution --quiet` pasó. Cargo reconoció el workspace en una copia filtrada con la lista de inclusión de `.dockerignore`. Se comprobaron los digests de ambas bases en el registro.
- Se compiló Caddy `v2.11.9` con la revisión fijada de `caddy-ratelimit`. `caddy list-modules` incluyó `http.handlers.rate_limit` y `caddy validate` aprobó `Caddyfile.example`.

## Criterio de aceptación

- [x] Bloqueantes 1–4, mayores 5–7 y menores 8, 9, 12, 13 y 14 cubiertos en código y configuración.
- [x] Compilación, pruebas y gate local. Cambios limitados a `agentd`, el cliente Rust compartido y los archivos de entrega.
- [ ] Build de Docker, arranque del contenedor con las restricciones de Compose y humo de TLS. **NO EJECUTADO**. El motor de Docker estaba apagado y la prueba real corresponde a T53. Comandos en [README de agentd](../../crates/agentd/README.md#verificación-t53-en-linux).
- [ ] Segunda revisión P2 por el líder.

## Ruta de demo

El servicio aún no está cableado a los pasos del guion. Se verificó el arranque real del binario y el contrato HTTP local. La cadena contra un proveedor real queda para T53.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `limits.rs` | Cuotas en memoria y reinicio con contadores nuevos | El servicio aplica el presupuesto global mientras está en ejecución | Persistencia en SQLite o reserva en la nube |
| `config.rs` | Precios sin configurar y presupuesto global de ejemplo de 2 000 000 tokens por día | Los precios dependen del proveedor y del plan contratado | En T53, dimensionar el presupuesto y cargar tarifas reales si se quiere habilitar el tope en USD |
| `config.rs` | Plan Equipos contabilizado por cuenta | El JWT todavía carece del dato de asientos | Incorporar el dato mediante contrato del emisor |
| `rules/abogado.example.json` | Archivo de forma con reglas de ejemplo | T53 debe montar reglas verificadas | Exportar y montar las reglas del núcleo |
| `agentd.example.toml` | Modelos en el mismo archivo | La validación de despliegue usa una sola configuración | Extraerlos si se exige un archivo independiente |

## Preguntas abiertas

- P2 debe revisar los riesgos residuales de enmascarado heurístico y el tratamiento de acciones propuestas. Los puntos 10 y 11 quedan fuera del cambio solicitado. El alcance del enmascarado está documentado.

## Limpieza

El proceso de humo local se detuvo y se eliminaron sus archivos temporales. El despliegue sigue reservado para T53.
