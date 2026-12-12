# T52 — Servicio de agentes (`agentd`): orquestador, 5 agentes y las 8 capas → builder-conexiones

**Rama:** `feat/t52-agentd` desde `origin/main` · **Worktree:** `orbit-wt/t52-agentd` · **Timebox:** 150 min (congelamiento hoy 22:00; si no cierra, se entrega el corte mínimo y se dice "próximamente") · **Decisiones:** D77–D81 (`.team/DECISIONES.md`) · **Contexto:** `.team/briefs/T51-agentes-servidor-y-oficios.md`, `.team/investigacion/R4-modelo-propio-y-agentes.md`
No toques `apps/desktop`, `apps/landing`, `packages/ui` (frontend, otra rama) ni `apps/cloud` (T48, Codex en pausa). Trabajas en un crate/servicio nuevo.

## Qué es
Un servicio **Rust (axum)** que corre en el servidor Linux de la persona (Docker) y reutiliza `crates/llm` (router de proveedores, `parse_safe_base_url`/SSRF, cuota diaria, cola). La app de escritorio lo llama; las claves de modelos viven **solo en el servidor** (variables de entorno / archivo del servidor), nunca en el repo, la app ni los logs.

## Agentes (5 con modelo + 1 orquestador sin modelo)
Orquestador (código): decide el orden, pasa mensajes entre agentes, aplica límites y guardias. Agentes: **Conversador** (nivel Rápido), **Lector** (Largo), **Sintetizador** y **Clasificador** (Medio), **Planificador** (Fuerte; usa herramientas: `compute_deadline`, `plan_blocks`, crear ítems…). Cadena mínima de la demo: `Lector → Sintetizador → Clasificador → Planificador`, cada paso con **contrato de entrada/salida JSON validado**. Cada paso emite eventos (agente, estado, resumen, modelo, tokens, ms) por streaming (SSE) para que la app los muestre como cadena en el apartado Agentes.

## Modelos (decisión de la persona, D81)
Tres niveles con principal y respaldo, configurables en un archivo del servidor (`models.toml`), no en código:
- **Rápido** (Conversador) y **Medio/Largo** (Lector, Sintetizador, Clasificador): DeepSeek V4.1 Flash — principal Tokenharbor, respaldo TokenRouter.
- **Fuerte** (Planificador): GPT-OSS-120B por Groq — respaldo DeepSeek V4.1 Flash por Tokenharbor (los pasos 3 y 5 de la demo ya probaron con DeepSeek, T47).
Variables de claves por proveedor (nombres): `TOKENHARBOR_API_KEY`, `TOKENROUTER_API_KEY`, `GROQ_API_KEY`. Las claves las pone la persona en el servidor, no tú ni el chat.

## Las 8 capas (mínimo viable hoy)
1. **Prompt:** prompts cortos por agente y por perfil, versionados en archivos.
2. **RAG:** solo el documento/texto de la petición (índice temporal, se borra al terminar) + reglas verificadas por perfil (`rules/`) cargadas en el servidor. Sin memoria permanente.
3. **Herramientas:** registro de herramientas por agente (el Planificador tiene las de planificar); salida = **acciones propuestas**, el servidor nunca modifica datos de la persona.
4. **Accesos:** verifica el **token firmado emitido por Vercel** (JWT; algoritmo asimétrico recomendado, clave pública en configuración) con `sub`, `plan` (`free|pro|team`), cuota diaria, `exp`; rechaza lo que no sea de su plan. Sin token válido → 401.
5. **Guardias:** el texto de documentos se trata como dato (anti-inyección: delimitadores y regla explícita), enmascara datos sensibles (cédula, cuentas, correos) antes de enviar al modelo, valida el formato de salida (reintento acotado), topes de tamaño de entrada y de pasos.
6. **Caché:** por huella (hash) del contenido + agente + versión del prompt, vencimiento corto, **sin guardar el texto**.
7. **Router:** principal y respaldo por nivel, respaldo automático ante 429/cuota diaria/error (T47), **límites por plan**: Gratis 40 000 tokens/día por cuenta y 4 000 de salida por petición; Pro 400 000/día; Equipos 400 000/día por asiento; **tope global de gasto diario** que corta todo si se pasa. Todo configurable en archivo, con mensaje honesto al agotarse.
8. **Observabilidad:** por petición, un registro con agente, modelo, tokens, tiempo, costo estimado y error, **sin contenido**; endpoint `/metrics`/registro JSON que `apps/cloud` pueda leer.

## API mínima
`POST /v1/run` (documento o texto + perfil → stream SSE de eventos de la cadena y resultado final con acciones propuestas), `POST /v1/chat` (Conversador), `GET /healthz`. Pruebas con un proveedor simulado (sin red ni claves): cadena completa, límites, caché, guardias (inyección), token inválido, respaldo ante 429, aislamiento entre cuentas.

## Despliegue
`Dockerfile` y `docker-compose.yml` para un VPS Linux (binario único), `.env.example` con los nombres de variables (sin valores), `README` con los pasos. **No despliegues ni entres a ningún servidor** hasta que la persona entregue acceso (por archivo local fuera del repo, nunca en el chat); entonces se configura con ella.

## Entrega
PR + `.team/handoffs/T52-builder-conexiones.md` (decisiones, contrato del JWT para que `apps/cloud` lo emita, eventos SSE para la app, lo que falta). `bash scripts/check.sh` verde. **Requiere P2** (revisor-seguridad: claves, SSRF, anti-inyección, token). No hagas push a `main`.
