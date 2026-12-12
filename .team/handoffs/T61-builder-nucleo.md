# T61 — builder-nucleo — HECHO

**Rama y último commit de código** `feat/t61-ruteo-intencion` · `1e00cf9` · [PR #58](https://github.com/MarcozVD/orbit/pull/58)

## Qué se hizo

- El asistente decide localmente si una entrada corresponde a chat, documento o una aclaración. Un documento sin encargo entra por Lector, seguido de Sintetizador, Clasificador y Planificador. Las órdenes y consultas conservan el flujo actual de herramientas.
- El envío del documento pide aceptar el aviso de proveedor. El aviso incluye una advertencia de demora después de 6.000 caracteres. El máximo es 12.000 caracteres Unicode, acorde al guard predeterminado de `agentd`. La revisión propone acciones; guardarlas requiere la confirmación explícita existente.
- Hablar usa la respuesta del asistente para reproducir hasta tres frases. Las propuestas usan su conteo, y los documentos mantienen su resumen detallado por escrito. La síntesis usa la voz local; el filtro de privacidad omite frases con señales de datos sensibles.
- Hablar y Dictar recortan bordes silenciosos y descartan fragmentos silenciosos. Groq recibe el idioma existente (`es` en la app), `temperature=0` y `verbose_json`. Solo los segmentos finales con baja confianza se descartan. La configuración y el formato JSON de otros proveedores siguen disponibles.

## Integración de Opus

- `submit(text, "text", pasted?)` detecta documentos por estructura y longitud. Pasa `true` en el tercer argumento si el compositor registró el pegado, para reconocer fragmentos cortos. `submitAttachment(file, instruction?)` recibe el `File` seleccionado directamente. Admite texto UTF-8, con un máximo de 48.003 bytes antes de leerlo y 12.000 caracteres después. Para PDF o Word, se puede pegar el texto extraído.
- `routing` es `null`, `{ kind: "clarification", message }` o `{ kind: "notice", message }`. `resolveIntent("document" | "chat")` aplica la decisión sobre el texto retenido en memoria; `dismissRouting()` lo descarta. También se puede contestar «documento» o «chat» en la caja. El panel existente muestra el aviso como `active` temporal; si el compositor dibuja su propio aviso, omite ese turno visual mientras `routing` esté presente.
- `agent.documentProgress` da el mensaje de progreso en español. `agent.proposal` entrega las acciones. `agent.confirm(requestId, selection)` valida selección y perfil antes de guardar. `runDocument` ya gestiona el aviso de proveedor, incluso si se llama directamente.

## Evidencia

- `bash scripts/check.sh` con Git Bash y `pnpm --filter desktop exec tauri build --debug --no-bundle`. Pasaron 265 pruebas de escritorio. Hubo 30 pruebas focalizadas de intención, confirmación, conversación y captura de voz. Los tests Rust cubren inicio por Lector, destinos locales y descarte de segmentos finales dudosos.
- P2 aprobó `82e745f` sin mayores ni bloqueantes. `1e00cf9` solo expone el aviso al renderizador actual. El informe está en `.team/handoffs/T61-seguridad.md` en el árbol compartido del equipo.
- Tauri, perfil Estudiante, datos ficticios y modelos reales. Pegado de un correo con tres fechas abrió los cuatro pasos y devolvió cuatro propuestas. La base conservó 19 ítems antes de confirmar.
- En el ejecutable actualizado, Inicio mostró la aclaración ante una entrada mixta y el aviso ante 12.001 caracteres. Ambos casos quedaron en local, sin solicitudes a los modelos.
- Tauri registró una toma con el micrófono físico Realtek de 48 kHz; reconoció una frase distinta a la del ensayo y reprodujo una pregunta contextual con la voz local. Con el WAV «¿Qué tengo hoy?» alimentado a la captura, Whisper y el modelo reales devolvieron «Hoy no tienes ninguna tarea, evento ni recordatorio programado». La voz local reprodujo esa respuesta completa.
- Groq devolvió 200 para ambos WAV con 1,6 s de silencio final. El primero terminó en «hoy» y el segundo conservó el «Gracias» deliberado. En Tauri, Dictar conservó «Gracias» en la caja sin iniciar un nuevo turno.

## Ruta de demo

- Pasos 3 y 5. Las dos frases exactas del guion conservan el ruteo de chat en las pruebas. Se verificó la cadena documental en Tauri y una consulta por voz con proveedores reales. La ejecución completa de los dos guiones y la tarjeta visual de confirmación quedan para QA de integración con Opus.

## Atajos tomados

Ninguno en producción. El clasificador de intención y el filtro de privacidad de voz son heurísticos. P2 señaló que un dato personal escrito en minúsculas sin marcadores podría pasar el filtro acústico.

## Limpieza

Se usó una instancia aislada de Tauri con una base de datos ficticia, un perfil WebView2 temporal y puertos propios. Se cerró la instancia al concluir el ensayo.
