# T55 — builder-nucleo — HECHO

**Tiempo usado** ≈34 min de 150 · **Rama y código** `feat/t55-agentes-locales` · `2bf8415` + `5cc1cd0` · [PR borrador #54](https://github.com/MarcozVD/orbit/pull/54)

## Qué se hizo

- Orbit arranca `agentd` dentro de Tauri en un puerto dinámico de `127.0.0.1`. El binario separado admite `cargo run -p agentd -- --local`. El archivo `agentd.token` vive en los datos locales y el proceso Rust emite JWT de dos minutos. RS256 conserva su ruta de servidor.
- **Conversador** interpreta el encargo y delega. **Lector** extrae partes, hechos, fechas y citas. **Sintetizador** ordena el caso. **Clasificador** propone tipo, urgencia y destino. **Planificador** devuelve hasta cuatro acciones. Redactor y Verificador aparecen desactivados, como próximamente.
- Las acciones usan las herramientas del asistente. Confirmación valida toda la selección y el perfil antes de escribir. La propuesta se consume una vez. Si una escritura falla, las posteriores se saltan y la interfaz recibe el resultado parcial. Cambiar de perfil o cancelar invalida la propuesta.
- Hablar usa la captura existente y Whisper de Groq. `useAgentVoice` reproduce un resumen de resultados con la voz local en español. Las respuestas de lectura quedan visibles en su conversación y fuera del contexto del chat ordinario.
- Se cerraron T54 ([#52](https://github.com/MarcozVD/orbit/pull/52), `ef3038d`) y el hotfix de Vercel ([#53](https://github.com/MarcozVD/orbit/pull/53), `7712c1e`). Sus ramas conservan los commits. D87 deja la infraestructura publicada como estaba.

## Arranque y credenciales

1. Abre Orbit de escritorio. El servicio local se inicia con la ventana.
2. Guarda una clave de Groq en Configuración o pon las credenciales que tengas en `%USERPROFILE%\.config\orbit\agentd.env`, una entrada sin comillas por línea. Los nombres admitidos son `TOKENHARBOR_API_KEY`, `TOKENROUTER_API_KEY` y `GROQ_API_KEY`. El llavero compatible se usa si su endpoint coincide con Tokenharbor o TokenRouter. Una clave basta para el plantel predeterminado. La voz requiere Groq en esta ruta.
3. Reinicia Orbit. La [guía de agentd](../../crates/agentd/README.md#uso-local-con-orbit-de-escritorio-t55) incluye plantilla, modo separado y límites. El servicio coordina en el equipo y envía el texto y el audio al proveedor configurado.

## Contrato para T56

- El `AssistantHost` puede exponer `useAssistantConversation().agent` para compartir la misma ejecución entre el panel y la vista Agentes. `agent` ofrece `status`, `steps`, `result`, `proposal`, `runDocument(document, instruction?)`, `chatAgent(message)`, `confirm(requestId, [{ index, argumentos? }])`, `discard()`, `cancel()`, `applying` y `actionOutcomes`. Tras confirmar, refrescar actividades si hubo acciones aplicadas, incluso con fallos parciales.
- `agent-client.ts` exporta `getAgentRegistry()`, `AGENT_DATA_NOTICE` y los tipos SSE. Mostrar el aviso de proveedor antes de `runDocument`. El compositor actual lo muestra en un diálogo al enviar `Lee esto y propón tareas: <texto>`. `use-agent-run.ts` exporta `useAgentRun` si otra superficie necesita poseer su propia conexión.
- `steps` conserva solo el último estado por paso. `proposal.actions` contiene los argumentos originales. `index` permite confirmar una selección y editar sus argumentos. Orbit resuelve el destino `perfil-activo` al primer espacio del perfil, salvo que la persona seleccione otro espacio de ese perfil.

## Evidencia

- `bash scripts/check.sh` verde tras `5cc1cd0`. Pasaron 95 pruebas de agentd, 45 unitarias y 17 de rutas de llm y 258 pruebas de escritorio. `pnpm --filter desktop tauri build --debug --no-bundle` generó el ejecutable Windows.
- Binario Windows separado con credenciales ausentes en perfil temporal. Liveness 200, `/v1/run` y `/v1/chat` SSE con 503, sin JWT 401, origen y host ajeno 403, preflight válido 204.
- Ventana Tauri. Se aceptó el aviso de envío y se recibió respuesta real. Se detectó que el modelo decía que ya había creado acciones y se corrigió el texto con un resumen de lectura y estado calculado por Orbit. En el servicio del ejecutable recompilado, la cadena completó 5 pasos, entregó 2 propuestas en 14,7 s y conservó los mismos 19 ítems.
- Binario separado con claves locales. `/v1/run` completó los 5 pasos en 14,4 s y devolvió 3 propuestas. Tokenharbor respondió de Conversador a Clasificador. Groq respondió como Planificador. `/v1/chat` emitió el paso de Conversador y final en 2,4 s.
- Groq Whisper. `POST /api/assistant/transcribe` del ejecutable de escritorio transcribió el WAV ficticio «Hola Orbit, esto es una prueba de voz» con HTTP 200. La prueba del botón Hablar en la segunda ventana quedó interrumpida por `failed to activate captured window`. La captura física y la escucha real quedan pendientes.
- Aviso nativo. Se creó una pregunta ficticia con Orbit minimizada y se encontró el aviso por su marcador en el historial de notificaciones de Windows. El clic no se verificó.
- `icacls` confirmó control completo solo para la cuenta local sobre `agentd.token`. P2 inicial e incremental aprobadas sin bloqueantes ni mayores en `T55-seguridad.md`.

## Criterio de aceptación

- [x] Ejecución local con token corto y plantilla de configuración. Binario y ventana Tauri comprobados.
- [x] Cinco agentes y catálogo de próximos agentes. Contrato SSE, aborto y cuotas probados.
- [x] Validación de propuestas previa a escritura, con pruebas de ámbito, fallo parcial y exclusión del contexto de chat.
- [ ] Confirmar, editar y descartar mediante controles de la interfaz. Cableado visual de T56.
- [x] Aviso nativo entregado con Orbit minimizada.
- [ ] Voz con micrófono físico y escucha en ventana. La API Tauri sí transcribió con Groq real un WAV ficticio.

## Ruta de demo

- **3 y 5.** Cadena en ventana Windows con perfil Estudiante, token y proveedores reales. Controles de propuesta pendientes de T56.
- **4 y 6.** Notificación de pregunta ficticia entregada en Windows. Clic y paso de vencimiento quedan por verificar.

## Atajos tomados

Ninguno nuevo en producción. El compositor reconoce peticiones explícitas de documento. Pegar texto sin instrucción se conecta mediante la interfaz de T56.

## Preguntas abiertas

- Falta la prueba física de Hablar para dar por cerrada la ruta de demo.

## Limpieza

Se cerró la instancia temporal y se eliminaron su base de datos, configuración, audio y perfil WebView. El secreto de arranque de Orbit y las credenciales locales quedan disponibles para la app.
