# P2 — T61 (ruteo de documentos, voz, Whisper) · revisor-seguridad
Rama t61-ruteo @ 82e745f (base bd474b2). `cargo test -p agentd -p llm`: 96 + 47 ok, 0 fallos. Pruebas JS no ejecutadas por mí.

crates/llm/src/provider.rs:469-490 · L4.1/L4.12 · OK · `verbose_json`+`temperature=0` solo si `base_url == DEFAULT_GROQ_BASE_URL`; otro endpoint sigue con `json`. Endpoint, `bearer_auth` y política sin redirecciones intactos; la clave no se mueve de host.
crates/llm/src/transcription.rs:5-24 · L4.6 · OK · Solo lee campos de la respuesta (`text`, `segments`, `no_speech_prob`, `avg_logprob`); si falta algo devuelve `text` tal cual; no registra ni propaga el audio. Puede devolver cadena vacía: el cliente debe tratarla como "sin voz" (no verificado en UI).
apps/desktop/src/lib/use-assistant-conversation.ts:160-170 · L4.7/L3.4 · OK · Todo envío de documento al modelo (explícito, ruteado o adjunto) pasa por `runDocument`, que muestra `window.confirm(AGENT_DATA_NOTICE)` (con aviso extra si >6000 caracteres) antes de enviar. El ruteo es local (`classifyAssistantIntent`) y no envía nada al decidir; ambiguo pregunta primero.
apps/desktop/src/lib/assistant-intent.ts:30 · L4.6 · OK · Voz (`talk`) siempre cae a chat: un audio no dispara envío de documento. Topes 12.000 / 500 caracteres en cliente; adjunto solo texto UTF-8 ≤ ~48 KB, sin ejecutar nada.
apps/desktop/src/lib/speech.ts:12-30 · L4.7 · MENOR · La voz usa solo `localService` (speech.ts:45-47): el texto hablado no sale del equipo. El resumen hablado de chat se filtra por heurística (nombres propios, cifras ≥5 dígitos, @, URL, palabras sensibles) y omite frases dudosas; es heurística, una frase en minúscula con datos personales puede pronunciarse en voz alta (exposición acústica, no de red). Documentos: frase fija "Ya revisé el documento" (use-assistant-conversation.ts:266). Arreglo opcional: por defecto hablar solo frase fija para turnos con perfil sensible.
apps/desktop/src/lib/speech.ts:35-36 · L3.4 · MENOR · Tras proponer, la voz dice "¿Quieres agregarla? Puedes confirmarla en pantalla". Un "sí" hablado NO confirma (use-assistant-conversation.ts, rama `pendingProposal` rechaza sí/ok/confirmar): correcto, pero la pregunta invita a una respuesta que no hace nada. Arreglo: decir "Confírmala en pantalla" sin pregunta.
apps/desktop/src/lib/use-assistant-conversation.ts:200-218 · L3.4 · OK · `confirmAgentActions` sigue exigiendo `request_id`, perfil vigente, sin turno/adjunto/aplicación en curso; `cancel()` limpia propuesta y ruteo pendiente. Las acciones solo se aplican por esa llamada.
crates/agentd/src/orchestrator.rs:340-358 · L4.2/L4.6 · MENOR · `desktop_proposal` se activa también sin `instruction` si el emisor es `orbit-local`: aplica destino "perfil-activo" y respuesta generada por el servidor ("Preparé N propuestas") también a /v1/run local sin encargo. Solo en modo local, test añadido; sin impacto en producción RS256.

NO VERIFICADO: el botón/componente que llama a `confirm` (T56, fuera de esta rama); prueba real de micrófono/Whisper con clave; pruebas JS (`node --test`).

Sin bloqueantes ni mayores.
APROBADO
