# Guion del video (2:00)

> Estado real al **12 dic, `main` @ `16577f2`** (QA `T64-qa-demo.md`; `check.sh` EXIT 0: escritorio 308/308, Rust 247 pruebas en 41 suites). Grabación a las **07:00**; este guion no promete nada que no exista hoy.
> Regla del equipo: un paso solo es 🟢 si funciona **sin nada simulado** (H4). Datos ficticios del seed sí valen.
> **Pendiente de verificar al grabar:** el aviso/recordatorio del paso 3 («lo notifiqué») y la fecha de «el lunes» del paso 5 se están corrigiendo en otra rama. Si ya están fusionados, se puede decir «te lo recuerda» y «el lunes»; si no, usar la narración de respaldo marcada abajo y no afirmarlo.
> La cadena de 5 agentes **solo corre dentro de la app Tauri** (`insideTauri` en `agent-client.ts`): no se graba en el navegador 1420. La guía de grabación está en `.team/GRABACION.md`.

## Antes de darle a grabar

- [ ] Una sola instancia de Orbit abierta (C19, H105): dos comparten `%LOCALAPPDATA%\app.orbit.desktop\EBWebView` y la segunda no abre.
- [ ] `pnpm demo` (seed + API `127.0.0.1:8765` + app Tauri con `ORBIT_DEMO=1`). **La primera vez compila el escritorio**: lanzarlo con ≥20 min de margen. El seed calcula el recurso Pérez relativo a hoy (H100, tapado).
- [ ] Claves de modelo en `%USERPROFILE%\.config\orbit\agentd.env` o Groq en Configuración; el indicador del asistente debe decir conectado. Nunca mostrar la clave ni ese archivo en cámara.
- [ ] El aviso del paso 4 se dispara con el gancho de demo (H72), porque el seed vence el **lunes 14** y el motor solo avisa a **hoy/mañana**. Con `pnpm demo` ya existe la ruta:
      `$t = (Get-Content .\data\api.token -Raw).Trim()`
      `Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8765/api/notices/tick -Headers @{ "x-orbit-token" = $t } -ContentType "application/json" -Body '{"now":"2026-12-13T12:00:00Z"}'`
      Ese `now` es el domingo 13 a las 07:00 de Bogotá: hace que el lunes 14 salga como «mañana». Es un reloj de demo; decirlo en la ficha del video.
- [ ] Si se graba con el build instalado en vez de `pnpm demo`: `set ORBIT_DEMO=1`, `set ORBIT_DB_PATH=<repo>\data\orbit.sqlite`, `set ORBIT_BRIDGE_DIR=<repo>\.team` antes de abrirlo.
- [ ] Ventana a **1280×800**, modo claro (1–2 s de oscuro en el cambio de perfil, D20). Cerrar notificaciones del sistema que tapen la ventana.

## Guion

| # | Tiempo | Pantalla | Qué se dice | Estado | Plan B si falla |
|---|---|---|---|---|---|
| 1 | 0:00–0:04 | Notion en blanco / agenda caótica, cortes rápidos | «Las apps de productividad te dan una hoja en blanco: tú armas todo, tú calculas, tú te acuerdas.» | material | Material de apoyo; no depende de la app. Si falta tiempo, entrar directo a la app. |
| 2 | 0:04–0:30 | **Primer arranque:** «Hola, ¿cómo te llamas?» → nombre y «Dra. …» → saludo. **Onboarding:** «soy abogada litigante» → Procesos/Poderdantes/Audiencias. **Cupo y planes:** «Gratis: 2 / 2», resto con candado; Cuenta → Planes con Gratis/Pro/Equipos, «PRÓXIMAMENTE», selector «Vista previa del plan». | «Orbit te saluda por tu nombre. Le dices tu oficio y se arma sola. En Gratis abres dos oficios; Pro abre todos. Esto es una vista previa local, sin cobro.» | 🟢 | Si falla la voz del onboarding, escribir la misma frase (también es real); si falla el texto, clic en «Abogado». Si el nombre no se guarda, escribirlo en Configuración antes de grabar. Para el paso 6, dejar el plan en **Pro (vista previa)** aquí mismo. |
| 3 | 0:30–0:52 | Abogada, por voz o texto: «me notificaron por estado un auto en el proceso Pérez». Línea de tiempo: busca el proceso → calcula el vencimiento (CGP art. 318, días excluidos) → crea la actuación → reserva el bloque antes del vencimiento. | «Le pides una cosa y hace el trabajo completo: busca el proceso, calcula el plazo con la regla de tu oficio y los días excluidos, crea la actuación y te reserva el bloque. Te muestra cada herramienta.» | 🟡 | **NO decir «te lo recuerda» hasta verificar la corrección.** Si el aviso no se programó, el paso 4 lo cubre con el vencimiento sembrado. Si el proveedor falla, no simular: decir en voz alta qué se ve y cortar al paso 4. |
| 4 | 0:52–1:04 | Orbit con la tarjeta de avisos: «Mañana vence el término del proceso Pérez vs. Gómez (2026-12-14). ¿Te reservo una hora el 2026-12-14 a las 08:00?» → **Sí** → bloque 08:00–09:00 en Hoy. | «Orbit te habla primero: te pregunta antes de mover tu día. Un clic y el bloque queda en Hoy.» | 🟢 (tarjeta in-app; toast nativo NO EJECUTADO) | Si la tarjeta no llega, lanzar el `tick` de arriba 10 s antes de esta toma. Si el toast nativo no aparece, **no afirmar que salió en Windows**: decir «la tarjeta de avisos de Orbit» (H101). |
| 5 | 1:04–1:22 | Cambio en caliente a **Estudiante de ingeniería** (1–2 s en oscuro): «tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes» → dos entregas y bloque de preparación. | «Otro oficio, otras vistas, otro vocabulario. El mismo problema: que no se te pase nada. Dos entregas y un bloque de preparación.» | 🟡 | **NO decir «el lunes» hasta verificar la corrección:** hoy el modelo resuelve 2026-12-19 (sábado) en vez del lunes 14. Decir solo «dos entregas y un bloque de preparación» y no leer la fecha. Si no sale el plan, recortar este paso y alargar el 6. |
| 6 | 1:22–1:50 | **Pegar documento:** en el asistente, «Lee este documento:» + el auto ficticio de López vs. Rivas (abajo) → cadena de 5 agentes (el documento pasa por Lector → Sintetizador → Clasificador → Planificador; el Conversador atiende el chat) → tarjeta de propuestas → «Crear». **Agentes del equipo:** cambiar a **Ingeniería de sistemas** → Agentes: tablero leído de la `.team/` real (tareas, preguntas, agentes). | «Si le pegas un documento, cinco agentes lo leen, lo resumen, lo clasifican y proponen las tareas; solo se pasan resúmenes, nunca tu documento. Y este es el tablero real del equipo de agentes que construyó Orbit.» | 🟡 | Si el primer envío falla («Los agentes no pudieron terminar»), pulsar **«Volver a intentar»**: el reintento funciona. Si la cadena no termina, mostrar solo Agentes y decir «así trabajamos». No fingir la cadena. Para Agentes, el perfil de Ingeniería necesita el plan en **Pro (vista previa)**. |
| 7 | 1:50–2:00 | Tarjeta «Notion vs Orbit» + logo + repo; rótulo «Futuro» con los tres ítems. | «Lo que viene: sincronización entre tus dispositivos, Redactor y Verificador, y Code Mode. Orbit.» | material | Si falta tiempo, decir solo «sincronización, dos agentes más y Code Mode» sobre el logo. |

## Texto exacto para el paso 6

Pegar en el asistente, todo junto (es ficticio y sale de `SAMPLE_DOCUMENT`):

```text
Lee este documento:
JUZGADO SEGUNDO CIVIL DEL CIRCUITO (ejemplo ficticio)
Proceso: López vs. Rivas · Radicado 2026-00456
Auto del 10 de diciembre de 2026

Se admite la demanda presentada por Carlos López contra Marta Rivas. Se ordena notificar a la demandada y correrle traslado por el término de diez (10) días hábiles para contestar.
Se fija audiencia inicial para el 14 de enero de 2027 a las 9:00 a. m.
Las partes deberán aportar las pruebas documentales que pretendan hacer valer antes de la audiencia.
```

El primer intento puede fallar con un error genérico; **«Volver a intentar»** funciona (T64). Si la tarjeta propone un recordatorio a más de un mes, aparece sin marcar y se puede crear el resto.

## Futuro (10 s)

«Lo que viene: **sincronización entre dispositivos**, **Redactor y Verificador** —dos agentes más— y **Code Mode**, para que los agentes usen la API de Orbit como código.»

Nada de eso está terminado: sync y Code Mode están diseñados; Redactor y Verificador están registrados y desactivados («Próximamente»). No decir que ya funcionan.

## Qué no decir

- No decir que hay Google Calendar, Outlook o ICS: no existen (D48, H80). Si se muestra Configuración, se lee «próximamente» y se explica que es roadmap.
- No decir que Telegram es canal de Orbit (D43).
- No presentar el toast nativo como observado si no se vio (H101).
- No presentar Deska como probado dentro de Deska (H69): **queda fuera de este corte**.
- No decir «funciona en macOS/Linux»: solo se probó en Windows.
- No decir que el plan Pro está contratado: es **vista previa local sin cobro**.

## Después de grabar

- Actualizar `.team/DEMO.md` con lo que realmente salió y marcar los pasos con plan B.
- Actualizar `README.md` con el enlace al video.
- Si algún paso salió con plan B o con el `tick`, anotarlo en la descripción del video y en `.team/HUECOS.md`.
