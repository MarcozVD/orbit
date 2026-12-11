# T34 — Revisión de seguridad (P2) · PR #39 · feat/t34-home-agent @ a66f418
Alcance: L4 y L3.4 sobre `git diff origin/main...a66f418`.

apps/desktop/package.json:27 · L3.5 · MENOR · `gsap` va con `^3.13.0`, y la regla pide versión exacta. D18 aprueba `gsap`, pero el handoff lo da por MIT. La licencia real es la "Standard No Charge" de GreenSock/Webflow, gratis, no MIT. Esto no bloquea, pero hay que corregir el dato. · Fijar `3.15.1` (la del lockfile) y anotar la licencia correcta en DECISIONES.
apps/desktop/src/assistant/tools.ts:496 · L4.2 · MENOR · `space_id`, `project_id` e `item_id` que da el LLM no se comprueban contra el store. Solo cambian de vista, y `item_id` se usa en el selector con `CSS.escape`, así que no hay inyección ni acción. Un id inexistente puede dejar una vista vacía. No pude verificar cómo trata `App.tsx` un `section` `space:<id>` desconocido. · Verificar que el id exista antes de navegar, o caer en `home`.

Verificado sin hallazgos:
- `navigate`: `mutates:false` es correcto, porque solo publica en un bus local y no escribe en la base. El esquema `strictObject` usa un `enum` cerrado de 7 vistas, y las secciones se arman en una tabla fija. No hay URLs, rutas ni `invoke`/`fetch` (L4.2, L4.5).
- Voz por trozos: `voiceLive.ts` guarda el audio solo en memoria como WAV Blob y lo manda con el `transcriber` ya existente. No hay escritura en disco, `console` ni logs. Los errores de trozo se tragan, pero no están en la ruta del video con unwrap, y se sigue grabando (L3.4 OK). El micrófono se libera en `release()`. Sin clave en el cliente (L4.1, L4.12). No cambió el diff del aviso de privacidad ni del gating `enabled` (L4.7).
- Saludo (`home.ts`): se calcula en local. Al modelo solo llega el `prompt` de una sugerencia cuando la persona hace clic, con un título de ítem que ya existe y va al LLM elegido. No se envían nombres de clientes de forma automática (L4.7, L4.10). `AssistantActivity` muestra solo etiquetas llanas, sin ids ni payloads.
- `spoken` (texto del LLM) se pinta como texto de React, sin `innerHTML`, con límite de 120 caracteres.
- Lockfile: `gsap@3.15.1` con integridad y sin dependencias transitivas, coherente con `package.json`.
- No ejecuté pruebas: no hacía falta para L4.

APROBADO

## Ronda 2 · 3c2d257 (`git diff a66f418..3c2d257`)
Los dos MENOR de la ronda 1 quedan cerrados. No hay hallazgos nuevos.
- gsap · L3.5: `package.json` y lockfile usan `3.15.1` exacta, y `apps/desktop/CREDITS.md` declara la licencia real (GreenSock Standard No Charge, no MIT). Cerrado.
- navigate · L4.2: `tools.ts` comprueba `space_id`, `project_id` e `item_id` contra el store local. Si no existen, o si falta `listSpaces`, vuelve a Inicio. Cerrado.
- gsap bajo demanda: `import("gsap")` es un import dinámico del paquete local que Vite empaqueta. No hay URL ni CDN en `App.tsx`. El `.catch` tolera un fallo de carga y `cancelled` evita animar tras desmontar. OK.
- Reintento 429 (`crates/llm/src/provider.rs`): solo se repite la petición HTTP a Groq, no el bucle del asistente, así que no se repite ninguna herramienta que escriba. Una 429 significa que no se procesó nada. Está acotado a 2 reintentos, con esperas de 700 y 1800 ms, o `Retry-After` limitado a 250–2500 ms. Los logs solo llevan intento y espera, sin cuerpo, clave ni audio. `tokio` ya es dependencia preaprobada. OK.
- Trozo de voz fallido: `onChunkError` muestra `chunkFailed`, un texto llano sin datos, y el siguiente trozo bueno limpia el aviso. Sigue sin haber disco ni logs. OK.
- No ejecuté `cargo` ni las pruebas: solo revisé el diff.

RONDA 2: APROBADO
