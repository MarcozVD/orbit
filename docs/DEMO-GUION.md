# Guion del video (2:00)

> Sale de `.team/DEMO.md` (D65, D19, D20) y del veredicto de QA `T29-qa-demo.md`. **Estado al 12 dic (T58):** pasos **3, 4 y 5 cerrados en código** (H96/H97/H100/H103 y el protocolo crudo H99); el 4 depende de **grabar con el build instalado + `ORBIT_DEMO=1`** para el tick (H72) y de observar el toast nativo (H101, aún NO EJECUTADO). Paso 6: el flujo en la app está verificado; el toast nativo sigue sin observarse. 6b: Deska 2.10.0 está instalado, falta la prueba dentro de Deska (H69). Este guion no afirma lo contrario; sirve para grabar cuando el líder cierre esos huecos o decida el plan B.
> Regla del equipo: un paso solo es 🟢 si funciona **sin nada simulado** (H4). Datos ficticios del seed sí valen.
> Grabación final sobre el tag `demo-ok-video`, en modo claro con 1–2 s de oscuro en el cambio de perfil (D20).

## Antes de darle a grabar

- [ ] `main` con `scripts/check.sh` **EXIT 0** (al 11 dic: `a7c5a3a`, 157/157 escritorio).
- [ ] Una sola instancia de Orbit abierta: dos comparten `%LOCALAPPDATA%\app.orbit.desktop\EBWebView` y la segunda no abre (C19, H105).
- [ ] Clave de Groq en el llavero (`orbit` / `groq_api_key`) o `.env`; comprobar el indicador «modelo conectado».
- [ ] Seed del día (`orbit demo` o `orbit seed`) y **ventana a 1280×800**. El seed calcula el recurso Pérez relativo a hoy (H100): en día hábil vence mañana; en fin de semana, el lunes siguiente.
- [ ] **Build de grabación (H71/H72):** usar el **build instalado** para que el toast diga «Orbit» y no «Windows PowerShell», y abrirlo con `ORBIT_DEMO=1` para que exista `POST /api/notices/tick`:
      `set ORBIT_DEMO=1` · `set ORBIT_DB_PATH=<repo>\data\orbit.sqlite` · `set ORBIT_BRIDGE_DIR=<repo>\.team` · abrir el MSI/NSIS instalado. Con `orbit demo` (dev) el tick también existe, pero el toast sale con el nombre de la consola.
- [ ] Aviso del paso 4: en día hábil sale del tick real del motor (corre cada 30 s) con el recurso de mañana; si se graba en fin de semana, forzar con `POST /api/notices/tick` a una hora en que el recurso venza «mañana» y decirlo en la ficha del video (H72).
- [ ] Cerrar notificaciones del sistema que puedan tapar el toast.

## Guion

| # | Tiempo | Pantalla | Qué se dice | Plan B si falla |
|---|---|---|---|---|
| 1 | 0:00–0:06 | Notion en blanco / agenda caótica, cortes rápidos | «Las apps de productividad te dan una hoja en blanco. Tú armas todo, tú calculas, tú te acuerdas.» | Material de apoyo; no depende de la app. |
| 2 | 0:06–0:22 | Onboarding: catálogo de oficios (abogada, estudiante, contador y médica). La persona dice o escribe «soy abogada litigante»; aparecen Procesos, Poderdantes, Audiencias. | «Orbit se arma según tu oficio.» | Si falla la voz, el mismo texto por el cuadro de texto (también es real). Si falla el texto, elegir «Abogado» con el clic. |
| 3 | 0:22–0:52 | Abogada, por voz: «me notificaron por estado un auto en el proceso Pérez». El asistente muestra cada paso: busca el proceso → calcula el vencimiento (CGP art. 318, días excluidos) → reserva un bloque antes del vencimiento en Hoy → programa el aviso. | «Le pides una cosa y la hace completa: calcula el plazo con las reglas de tu oficio, te muestra cómo, lo agenda y te lo recuerda.» | **T58 (12 dic):** cadena completa con el modelo real y el prompt de `main`: `find_project → compute_deadline → create_item → schedule_block → schedule_reminder`, sin preguntar (H96) y con los reintentos de #43/#44 (H103). Si el proveedor falla, **no simular**: decir en voz alta qué se ve. |
| 4 | 0:52–1:05 | Escritorio con Orbit minimizada. Llega la notificación de Windows: «Mañana vence el recurso del proceso Pérez. ¿Te reservo 9–11?». Clic → Orbit al frente → «Sí» → el bloque aparece en Hoy. | «Orbit te habla primero.» | **T58 (12 dic):** el seed ya vence mañana / el lunes siguiente (H100) y la tarjeta oculta el protocolo crudo (H99). El avatar visible del toast sigue dependiendo del build: **grabar con el build instalado** (H71). Si el toast nativo no se observa (H101, NO EJECUTADO en QA), plan B: usar la tarjeta de avisos dentro de la app y **decir que es la tarjeta, no la notificación nativa**. El aviso se dispara con `tick` en build instalado con `ORBIT_DEMO=1` (H72): decirlo en la ficha del video. |
| 5 | 1:05–1:25 | Cambio a perfil estudiante de ingeniería (1–2 s en oscuro): «tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes» → plan en bloques sin choques. | «Otro oficio, otra app. Mismo problema: que no se te pase nada.» | **T58 (12 dic):** una sola llamada a `plan_blocks`, fechas resueltas aquí (no por el modelo) y sin duplicar el pendiente (H97); los reintentos de #43/#44 cubren el 429 (H103). Si el plan no sale, **recortar el paso 5** y alargar el 6; no fingir la cadena. |
| 6 | 1:25–1:40 | Apartado Agentes: tablero leído de la `.team/` real del equipo. Un agente pregunta; llega el aviso; se responde en Agentes y la respuesta queda en `respuestas.md`. | «¿Trabajas con agentes? Cualquier orquestador reporta aquí. Así construimos Orbit: con un equipo de agentes.» | **Hoy:** el flujo dentro de la app funciona (18 tareas, 17 preguntas, 9 agentes en la última QA); la notificación **nativa** de la pregunta no se observó (H101). Plan B: mostrar el toast de la app y el módulo, y decir «aviso en la app»; no afirmar que salió en Windows. |
| 6b | 1:40–1:48 | Deska: panel Orbit en el lienzo; un agente de Deska pregunta «¿cuándo vence un recurso de reposición notificado hoy?» y llama `compute_deadline`. | «Y vive dentro de Deska: otros agentes usan sus acciones.» | **T58:** Deska **2.10.0** está instalado en `%LOCALAPPDATA%\Programs\deska` (ya no falta localizarlo). Sigue **sin probarse dentro de Deska** (H69): cargar `apps/deska/dist` y guardar captura. Si no se prueba, **recortar 6b** (pierde +10, no toca la ruta principal, D22) y no presentarlo como funcionando. |
| 7 | 1:48–2:00 | Tarjeta «Notion vs Orbit» + logo + repo. | «Notion te da una hoja en blanco. Orbit llega armado para tu oficio. Orbit.» | Material de apoyo. |

## Qué no decir

- No decir que hay Google Calendar ni ICS: no existe (D48, H80). Si se muestra Configuración, se lee «Google Calendar — próximamente» y se explica que es roadmap.
- No decir que Telegram es canal de Orbit: no lo es (D43). Telegram solo avisa al equipo que construye.
- No presentar la notificación nativa como observada si no se grabó (H101). El plan del paso 5 ya lo arma el asistente (H97, verificado el 12 dic); si en la grabación no sale, no fingirlo.
- No presentar Deska como probado en Deska real (H69).
- No decir «funciona en macOS/Linux»: solo se probó en Windows.

## Después de grabar

- Actualizar `.team/DEMO.md` (estados y última prueba) y `README.md` (enlace al video).
- Si algún paso se grabó con un plan B, anotarlo en la descripción del video y en `.team/HUECOS.md`.
