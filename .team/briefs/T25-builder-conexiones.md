# T25 — Voz en la app → builder-conexiones (intento 1)

**Timebox:** 90 min · **Rama:** feat/t25-voice (desde feat/t24-workflows) · **Worktree:** `orbit-wt/t5-assistant`
**Objetivo:** hablarle a Orbit: micrófono → transcripción (Whisper en Groq, ya en el servidor) → el asistente responde y actúa (D51).
**Paso de demo:** 3

## Hacer
1. Botón de micrófono en el chat (orbe y caja Chat): grabar con MediaRecorder, indicador de grabación y nivel, parar con clic o tras silencio; enviar a la ruta de transcripción existente; el texto aparece en la entrada y se envía (o se edita antes, opción).
2. Quitar "Adjuntos y voz: próximamente" solo para voz; adjuntos siguen próximamente.
3. Permiso de micrófono denegado o error de red: mensaje claro, sin romper el chat. En Tauri, revisa que el permiso del micrófono funcione en WebView2.
4. Nada de audio guardado en disco ni en logs.

## Criterio de aceptación
- [ ] Decir "crea una entrega de Cálculo para el viernes" crea el ítem.
- [ ] Pruebas (estado del grabador, errores); `bash scripts/check.sh` verde. Captura `.team/capturas/T25-*.png`.

## Entrega
PR + `.team/handoffs/T25-builder-conexiones.md`. P2 + QA por Claude (desde las 15:00).
