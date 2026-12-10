# Guion del video (ruta de aceptación)

> Criterio de aceptación de todo el proyecto. 2 minutos como máximo. Solo el líder cambia los pasos; QA actualiza el estado.
> Un paso solo está 🟢 si funciona **sin nada simulado** (H4). Datos de ejemplo del seed sí valen.
> Grabación final sobre el tag `demo-ok-video`.

| # | Tiempo | Pantalla | Narración | Cómo se verifica | Estado | Último check |
|---|---|---|---|---|---|---|
| 1 | 0:00–0:12 | Agenda caótica (Excel, calendario, notas) | "Cada profesión se organiza distinto. Un abogado cuenta plazos a mano; si se le pasa uno, pierde el caso." | (material de apoyo) | 🔴 | — |
| 2 | 0:12–0:35 | Onboarding: habla con el asistente y la app se arma como perfil abogado | "Orbit se arma según tu oficio. Le cuentas qué haces…" | App limpia → voz o texto → aparecen espacios Procesos, Clientes, Audiencias y pre-acciones del perfil | 🔴 | — |
| 3 | 0:35–1:00 | Voz: "me notificaron un auto en el proceso Pérez, tengo tres días" → vencimiento con norma y cálculo | "…y aplica las reglas de tu profesión. Te muestra cómo lo calculó." | Ítem creado en el proceso; fecha igual a la del caso validado; panel de cálculo con norma y días excluidos | 🔴 | — |
| 4 | 1:00–1:15 | Llega el resumen del día al celular ("mañana vence el término; ¿te reservo una hora?"); responde "sí" y el bloque aparece en Hoy y en Google Calendar | "Orbit te habla primero: junta tu calendario y lo que vence, y te propone cuándo trabajarlo." | Notificación real por ntfy/Telegram; la respuesta crea el bloque; el bloque aparece en el calendario de prueba de Google y en el feed ICS; audiencia del calendario visible en Hoy | 🔴 | — |
| 5 | 1:15–1:30 | Cambio a perfil estudiante: otra estructura, otro vocabulario, otro Hoy | "Otro oficio, otra app." | Cambio de perfil sin reiniciar; vistas y pre-acciones distintas | 🔴 | — |
| 6 | 1:30–1:50 | Apartado de agentes: tablero de Orbit leído de `.team/` con cada agente como actor; un agente pregunta algo, llega al celular y se responde ahí | "¿Trabajas con agentes? Cualquier orquestador reporta aquí, y cuando duda, te pregunta. Así construimos Orbit." | Puente lee la `.team/` real del repo; una pregunta real (`→ @usuario`) aparece en la bandeja y en el celular; la respuesta queda en `.team/respuestas.md` y el orquestador la lee | 🔴 | — |
| 7 | 1:50–2:00 | Logo, frase, repo, roadmap | "Orbit. Tu trabajo, organizado como lo organiza tu oficio." | (material de apoyo) | 🔴 | — |

## Respaldo por paso (solo para desarrollo, nunca en el video)
- 3: si falla la voz, el mismo texto por el cuadro de texto (también es real y puede salir en el video).
- 4: si falla Google, el feed ICS en otro calendario (real).
- 6: si falla ntfy, Telegram; si falla el MCP, solo el puente de archivos.
- Extra si alcanza (paso 3 o 4): el asistente responde hablando con la voz del sistema.
