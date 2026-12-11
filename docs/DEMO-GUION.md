# Guion del video (2:00)

> Sale de `.team/DEMO.md` (D65, D19, D20) y del veredicto de QA `T29-qa-demo.md`. **Estado al 11 dic 11:30:** la ruta **no está verde**: pasos 3, 4, 5 y 6 tienen bloqueos abiertos (H96–H103). Este guion no afirma lo contrario; sirve para grabar cuando el líder cierre esos huecos o decida el plan B.
> Regla del equipo: un paso solo es 🟢 si funciona **sin nada simulado** (H4). Datos ficticios del seed sí valen.
> Grabación final sobre el tag `demo-ok-video`, en modo claro con 1–2 s de oscuro en el cambio de perfil (D20).

## Antes de darle a grabar

- [ ] `main` con `scripts/check.sh` **EXIT 0** (al 11 dic: `a7c5a3a`, 157/157 escritorio).
- [ ] Una sola instancia de Orbit abierta: dos comparten `%LOCALAPPDATA%\app.orbit.desktop\EBWebView` y la segunda no abre (C19, H105).
- [ ] Clave de Groq en el llavero (`orbit` / `groq_api_key`) o `.env`; comprobar el indicador «modelo conectado».
- [ ] Seed del día (`orbit demo` o `orbit seed`) y **ventana a 1280×800**.
- [ ] Si se graba en modo dev, el toast sale como «Windows PowerShell» (H71): para el paso 4 conviene el build instalado.
- [ ] Decidir el disparador del aviso: `POST /api/notices/tick` solo existe en demo/debug (H72). Escribirlo aquí y no improvisar.
- [ ] Cerrar notificaciones del sistema que puedan tapar el toast.

## Guion

| # | Tiempo | Pantalla | Qué se dice | Plan B si falla |
|---|---|---|---|---|
| 1 | 0:00–0:06 | Notion en blanco / agenda caótica, cortes rápidos | «Las apps de productividad te dan una hoja en blanco. Tú armas todo, tú calculas, tú te acuerdas.» | Material de apoyo; no depende de la app. |
| 2 | 0:06–0:22 | Onboarding: catálogo de oficios (abogada, estudiante, contador y médica). La persona dice o escribe «soy abogada litigante»; aparecen Procesos, Poderdantes, Audiencias. | «Orbit se arma según tu oficio.» | Si falla la voz, el mismo texto por el cuadro de texto (también es real). Si falla el texto, elegir «Abogado» con el clic. |
| 3 | 0:22–0:52 | Abogada, por voz: «me notificaron por estado un auto en el proceso Pérez». El asistente muestra cada paso: busca el proceso → calcula el vencimiento (CGP art. 318, días excluidos) → reserva un bloque antes del vencimiento en Hoy → programa el aviso. | «Le pides una cosa y la hace completa: calcula el plazo con las reglas de tu oficio, te muestra cómo, lo agenda y te lo recuerda.» | **Hoy:** la frase exacta 3/3 solo busca el proceso y pregunta (H96); con «…, tengo tres días» encadena, pero la 4.ª llamada da 429 (H103). Antes de grabar: fusionar #43/#44 o añadir el plazo a la frase. Si aun así falla, **no simular**: grabar el paso con la cadena que sí llegue y decir en voz alta qué se ve. |
| 4 | 0:52–1:05 | Escritorio con Orbit minimizada. Llega la notificación de Windows: «Mañana vence el recurso del proceso Pérez. ¿Te reservo 9–11?». Clic → Orbit al frente → «Sí» → el bloque aparece en Hoy. | «Orbit te habla primero.» | **Hoy:** el seed sale «Venció ayer» (H100), el toast muestra el protocolo crudo (H99) y el toast nativo no se observó (H101). Plan B: usar la tarjeta de avisos dentro de la app y **decir que es la tarjeta, no la notificación nativa**; o mover el recurso a «vence mañana» antes de grabar. El aviso se dispara con `tick` (H72): decirlo en la ficha del video, no en el pitch como si fuera el reloj real. |
| 5 | 1:05–1:25 | Cambio a perfil estudiante de ingeniería (1–2 s en oscuro): «tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes» → plan en bloques sin choques. | «Otro oficio, otra app. Mismo problema: que no se te pase nada.» | **Hoy:** crea dos «Parcial de cálculo» con fechas erróneas y no llega a `plan_blocks` (H97), y la cuarta llamada da 429 (H103). Plan B: pedir un solo ítem y decir que el plan completo queda para después; o grabar el plan ya armado y narra quién lo armó, sin fingir la cadena. Si no hay plan real, **recortar el paso 5** y alargar el 6. |
| 6 | 1:25–1:40 | Apartado Agentes: tablero leído de la `.team/` real del equipo. Un agente pregunta; llega el aviso; se responde en Agentes y la respuesta queda en `respuestas.md`. | «¿Trabajas con agentes? Cualquier orquestador reporta aquí. Así construimos Orbit: con un equipo de agentes.» | **Hoy:** el flujo dentro de la app funciona (18 tareas, 17 preguntas, 9 agentes en la última QA); la notificación **nativa** de la pregunta no se observó (H101). Plan B: mostrar el toast de la app y el módulo, y decir «aviso en la app»; no afirmar que salió en Windows. |
| 6b | 1:40–1:48 | Deska: panel Orbit en el lienzo; un agente de Deska pregunta «¿cuándo vence un recurso de reposición notificado hoy?» y llama `compute_deadline`. | «Y vive dentro de Deska: otros agentes usan sus acciones.» | **Hoy:** panel y ZIP verificados fuera de Deska; **no hay prueba en Deska real** (H69). Si no hay Deska instalado, **recortar 6b** (pierde +10, no toca la ruta principal, D22) y no presentarlo como funcionando. |
| 7 | 1:48–2:00 | Tarjeta «Notion vs Orbit» + logo + repo. | «Notion te da una hoja en blanco. Orbit llega armado para tu oficio. Orbit.» | Material de apoyo. |

## Qué no decir

- No decir que hay Google Calendar ni ICS: no existe (D48, H80). Si se muestra Configuración, se lee «Google Calendar — próximamente» y se explica que es roadmap.
- No decir que Telegram es canal de Orbit: no lo es (D43). Telegram solo avisa al equipo que construye.
- No presentar la notificación nativa como observada si no se grabó (H101) ni el plan del paso 5 como armado por el asistente si no lo estuvo (H97).
- No presentar Deska como probado en Deska real (H69).
- No decir «funciona en macOS/Linux»: solo se probó en Windows.

## Después de grabar

- Actualizar `.team/DEMO.md` (estados y última prueba) y `README.md` (enlace al video).
- Si algún paso se grabó con un plan B, anotarlo en la descripción del video y en `.team/HUECOS.md`.
