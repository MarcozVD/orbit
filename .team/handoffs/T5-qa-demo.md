# T5 — qa-demo — APROBADO (tejido del asistente + H1)

**Tiempo usado:** ~30 min de 40 · **Rama / commit:** `feat/t5-assistant` @ `f570bde` (PR #14, "Merge main into T5 and resolve deadline parameters from named rules"; núcleo del asistente `2c8e184`).
**Entorno:** Windows 11 (10.0.26300) · node 22.19 · pnpm 10.33 · worktree único `orbit-wt/qa` (detached `f570bde`, D30), build fresco, target propio (C10) · Git Bash (C6).

## Qué se hizo

`bash scripts/check.sh` sobre el commit exacto del PR; revisión del diff propio frente a `main` (`3b100df`) y contra el núcleo de T5; y un **arnés funcional sobre la app real** (`orbit demo --ui`, DB y `ORBIT_BRIDGE_DIR` temporales, clave Groq cargada **solo al proceso** y nunca impresa, D13/L4.1) que ejercita el **H1** (vencimiento con solo `rule_id`) y las **rutas del asistente** (guard L4.4 + conexión real).

## Evidencia

- `bash scripts/check.sh` → **exit 0**, `✓ check passed`: **92 pruebas Rust, 0 fallos**, clippy `-D warnings` limpio, tipos TS al día, `pnpm test` **3/3 shared + 32/32 desktop** (incluidas las 16 nuevas del asistente: `loop.test.mjs` + `schemas.test.mjs`).
- **Arnés `qa-t14-check.mjs` sobre la app real (API 49720) → 25/25 PASS:**
  - **H1 · regla por `rule_id`, sin `amount`/`unit`/`calendar`:** `reposicion` → **200**, `due_date 2026-12-10`, `rule.id=reposicion`, explicación que **nombra la norma** («Recurso de reposición (CGP, art. 318)… se excluyó el 08/12/2026 (Inmaculada Concepción)»). `apelacion-auto` → 200. `contestacion-verbal` con solo `rule_id` **coincide exactamente** con la petición explícita `20 / business_days` (`2027-01-26`). `cgp-118-months` + `amount 1` coincide con `1 / months` (`2027-01-12`).
  - **Edges del motor (ya existentes, siguen sanos):** `rule_id` + `amount` equivocado → **422 RuleMismatch**; `rule_id` + calendario ajeno → **422**; `rule_id` inexistente → **422**; petición antigua explícita → **200** (compatibilidad); sin `amount`/`unit`/`calendar`/`rule` → **422 "Falta el campo calendar"**; `amount 0` → **422**; `amount` sobre el tope → **422 "La cantidad máxima admitida es 36600"**.
  - **Rutas del asistente (L4.4):** `GET /api/assistant/status` con token → **200**, `connected:true`, `model=openai/gpt-oss-120b`; sin token → **401** en `status`, `chat`, `test`; **Host ajeno → 403** y **Origin ajeno → 403** (por socket crudo, ver nota de arnés); **`POST /api/assistant/test` con la clave real → 200 `{"connected":true}`** (prueba la conexión real sin exponer la clave).
- **Cadena del paso 3 (capa lógica, `loop.test.mjs`):** cubierta en el árbol desde el núcleo de T5 — «demo step 3 chain: item, calculation and block, in that order», argumentos/JSON inválidos y herramienta desconocida **rechazados y no ejecutados**, tope de turnos y de llamadas por turno, y «deadline computed first travels with create_item». Pasan en `check.sh` (32/32 desktop).

## Contratos, seguridad y atajos

- **H1 corregido (L5.1):** `DeadlineRequest.amount/unit/calendar` pasan a `Option` (`crates/core/src/deadline.rs`, `#[ts(optional)]`); `rules::rule_for` resuelve los campos omitidos desde la regla nombrada y **valida los overrides** (422 `RuleMismatch` si no cuadran). El atajo de T5 (`amount:1/business_days/co-judicial` forzados) **desapareció** de `tools.ts` (`compute_deadline` envía solo lo que dio el modelo + `rule_id`).
- **L4.4 (P2, ya corregido):** `LlmState::new`/`for_token` rechazan token vacío/corto (`MIN_TOKEN_BYTES=16`); guard con Host/Origin/token y comparación de token en tiempo constante; montaje en la API con **el mismo token** y **debajo** de `security::check` (doble barrera). Verificado en vivo (401/403).
- **L4.1/L4.12:** la clave sale del llavero (`orbit`/`groq_api_key`) con respaldo `.env` solo en `cfg(debug_assertions)`; nunca se imprime ni se devuelve. Mi arnés la cargó al proceso sin mostrarla.
- **Sin `crates/*` nuevo salvo `crates/llm`** (crate propio del asistente) y el montaje de una línea en `crates/api`. Sin deps nuevas fuera de `crates/llm`. `git status` del worktree limpio.

## Hallazgos

- **Sin `BLOQUEANTE`.** Sin `IMPORTANTE`.
- **SUGERENCIA / ruta de demo (no bloquea #14).** El asistente **no está cableado en la UI** en este HEAD: `App.tsx` no importa `useAssistantRun` y el puente de la barra (`TodayScreen.onAssistantSubmit`) no recibe handler. Es lo **declarado por el builder** («falta que builder-app pinte `useAssistantRun` y el aviso (T6)»); el paso 3 del DEMO sigue 🟡 hasta ese cableado. Va como `HUECO` al anotador.
- **SUGERENCIA (informativa).** `/api/health` está exento de Host y token en `security.rs` **a propósito** (sonda). Es comportamiento **de `main`**, no de #14; lo dejo señalado solo para que no sorprenda.

## Nota de arnés

El primer intento marcó 1 FAIL en «Host ajeno → 403»: `fetch` (undici) **no envía** un `Host` propio (cabecera prohibida), así que la petición salía con el Host real. **Era defecto de mi prueba, no del producto**; lo corregí usando un **socket crudo** y el guard responde **403** correctamente (25/25). Lo mismo se confirmó para `Origin`.

## Ruta de demo

- **Pasos 2, 3, 5:** la **lógica e infraestructura del asistente quedan verdes y probadas** (incluido el H1 que las desbloqueaba), pero el **paso 3 no pasa a 🟢**: falta el cableado de la UI (builder-app/T6). Nota añadida a `DEMO.md` paso 3.

## Limpieza

- Demos de prueba detenidos; puertos 49720/49721/1420 libres; `apps/desktop/.env.local` ausente; DB y carpeta temporales en `%TEMP%/orbit-qa-t14*`; arneses fuera del repo. `.env` del repo principal intacto (solo lectura de la clave, al proceso).
