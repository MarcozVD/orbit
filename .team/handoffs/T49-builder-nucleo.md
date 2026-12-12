# T49 — builder-nucleo — BLOQUEADO

**Tiempo usado:** ~30 min de 240 · **Rama / commit:** `feat/t49-funcional` · `362d310` (sobre `3f5aa2c`)

[PR borrador #50](https://github.com/MarcozVD/orbit/pull/50)

## Qué se hizo

- El refresco de datos de 15 s recreaba `spaces` e `items`. `ItemForm` interpretaba el cambio de referencia como un cambio de registro y reiniciaba el formulario. Antes del arreglo se vació el título de un alta y Guardar mostró «Escribe un título». El proveedor conserva las referencias de registros iguales e ignora respuestas de refresco que quedaron atrás respecto de una escritura.
- El cliente y el proveedor de datos ya exponen `deleteItem(id)` sobre el DELETE contratado. El tablero confirma el movimiento con la respuesta del servidor y evita restaurar una lista vieja si una petición falla.
- La captura de micrófono se cierra antes de esperar al proveedor. Cancelar aborta el arranque o la petición en curso y descarta resultados tardíos. Si falla un tramo, la toma queda invalidada y la interfaz recibe el motivo. El WAV final conserva el fragmento corto. El motor puede usar `ORBIT_LLM_TRANSCRIBE_MODEL`; Groq conserva su modelo y el endpoint oficial OpenAI usa el suyo.
- La cancelación del asistente aborta el fetch de chat y evita iniciar más herramientas en la tanda. Una mutación ya iniciada puede terminar. El arranque de una nueva solicitud limpia la línea de tiempo anterior. La configuración sin herramientas omite los parámetros de herramientas en las peticiones al modelo.
- El asistente informa si guardar un flujo falla. El editor manual ya captura ese error y conserva el borrador. Configuración informa si falla persistir el resultado de Probar conexión. Los estados con un proveedor inyectado para pruebas quedan aislados del llavero del sistema.
- El mapeo del toast interno usa el mismo texto limpio que la tarjeta de avisos. El protocolo de respuestas sigue en el payload.

## Evidencia

- Git Bash, `scripts/check.sh` → verde. Compilación, pruebas Rust, Clippy, tipos generados sin drift, lint y 211 pruebas del escritorio pasaron.
- `pnpm --filter desktop tauri build --debug --no-bundle` → ejecutable Tauri Windows. `cargo run -p cli -- demo` sembró la SQLite temporal y encontró el puerto Vite 1420 ocupado por `t4b-app`. Se usó el ejecutable con frontend embebido, puerto API 49398 y perfil WebView2, SQLite, configuración y copia de `.team` temporales.
- Ventana Tauri antes y después. El título de alta sobrevivió más de un refresco, Guardar confirmó «Creado», Detalle confirmó «Cambios guardados» y el título editado siguió en el tablero tras reiniciar. DELETE del ítem ficticio por API → 204; GET posterior → 404.
- Persistencia tras reiniciar comprobada para nombre de Sobre mí, perfil seleccionado, tema oscuro, horas de silencio, configuración JSON, materia creada, recordatorio y flujo con su contador.
- Revisión P2 de solo lectura por Claude Code, con el diff y sin herramientas. Se corrigió el hallazgo de captura bloqueada durante `AudioContext.resume()` con cancelación y un límite de 5 s. Prueba automatizada cubre el aborto durante ese arranque. Sigue pendiente la prueba física del primer permiso y arranque en Tauri. La segunda lectura no detectó una regresión de seguridad en el diff. Se verificó que `tool_calls` parte en true y que AssistantHost muestra la limitación cuando el proveedor no admite herramientas. El modo con proveedor inyectado solo tiene consumidores de pruebas en este repo. OpenAI documenta `gpt-transcribe` en su [referencia de transcripciones](https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create).

## Auditoría de controles

| Control | Vista | Qué debería hacer | Estado | Evidencia o causa |
|---|---|---|---|---|
| Elegir oficio y selector | Onboarding / barra lateral | Aplicar perfil y mostrar espacios | Funciona | Abogado, Estudiante, Contador y Médica abiertos en Tauri. Perfil y tema sobreviven al reinicio. |
| Armar mi tablero por texto | Onboarding | Resolver oficio desde frase | NO EJECUTADO | Se probó selección de tarjetas. |
| Nombre | Sobre mí | Guardar y reflejar en saludo | Funciona | «Prueba T49» apareció en Inicio y persistió tras reiniciar. |
| Cambiar de oficio | Sobre mí | Reabrir selector inicial | NO EJECUTADO | El selector de la barra lateral sí cambió los cuatro perfiles. |
| Dictar / Hablar / Enviar | Inicio, Hoy Chat, orbe | Capturar voz, llenar o enviar, responder | Bloqueado en QA | Tauri mostró «Sin modelo conectado» en orbe y ajustes. Windows enumera micrófonos Realtek. Captura física, transcripción y chat real NO EJECUTADOS. |
| Respuesta hablada | Hablar | Leer la respuesta con voz del sistema y aplicar privacidad | No existe | `crates/voice` sigue siendo un esqueleto. Sin motor conectado al turno ni controles de voz privada. |
| Cerrar / Escape | Orbe | Cerrar panel | Parcial | Escape funciona. El primer clic en X no cerró en la prueba; reproducción visual adicional pendiente. |
| Adjuntar | Orbe / Chat | Adjuntar archivo | No existe | Botón deshabilitado y rotulado «próximamente». |
| Chips y comandos rápidos | Orbe / Inicio | Completar o enviar pedido | Parcial | En orbe `pick()` inserta prefijo en el compositor. Ejecución real requiere proveedor; biblioteca de prompts persistidos ausente. |
| Bandeja / Avisos / Nuevo | Navegación | Abrir popover y formulario | Funciona | Bandeja abre Avisos y Nuevo abre hoja. |
| Guardar / Cancelar, alta | Bandeja → Nuevo | Crear elemento y cerrar hoja | Funciona tras arreglo | El dato atravesó el refresco. Se pulsó Cancelar en línea base y Guardar en línea corregida. |
| Guardar, edición / Ver cálculo | Hoy y Tablero → Detalle | Persistir edición y mostrar cálculo | Funciona | Detalle abrió la explicación del cálculo sembrado; la edición se comprobó tras reiniciar. |
| Borrar ítem | Detalle | Confirmar y borrar ítem | No existe en interfaz | API autenticada dio 204 y 404 posterior. Cliente/hook listo para Opus. |
| Nuevo / Guardar materia | Materias | Crear proyecto y abrirlo | Funciona | «Materia T49» apareció en barra y persistió en SQLite. |
| Tablero / Lista / Vencimientos | Espacio / proyecto | Cambiar modo | Funciona (navegación) | Verificado en la materia creada. Arrastre, edición y filtrado exhaustivo de todos los tableros NO EJECUTADOS. |
| Agenda / Mes / Semana | Calendario | Cambiar vista | Funciona | Los tres modos renderizaron datos de ejemplo. Mes anterior/siguiente, botón Hoy y alta desde cada modo NO EJECUTADOS individualmente. |
| Nuevo flujo / Guardar / Ejecutar | Flujos | Persistir definición y ejecutar herramientas | Funciona | Guardé y ejecuté un recordatorio. La definición y el contador siguieron tras reiniciar. |
| Editar / Borrar flujo | Flujos | Cambiar definición o eliminarla | Parcial | Editar reabre pasos guardados. Borrado manual NO EJECUTADO; el store lo cubre en pruebas. La UI no consume el booleano de fallo de borrado. |
| Crear con asistente | Flujos | Proponer flujo a partir de texto | Bloqueado en QA | Sin modelo conectado. |
| Guardar / Probar conexión | Configuración | Persistir proveedor y reportar resultado real | Funciona en rama sin credencial de prueba | Guardar dio confirmación y dejó JSON. Probar mostró error sin modelo. Guardar clave/Olvidar clave y cambiar a endpoint real NO EJECUTADOS. |
| Horas de silencio | Configuración | Activar o desactivar franja, conservarla | Funciona | Interruptor probado; GET tras reiniciar devolvió el valor guardado. Cambiar cada hora individualmente NO EJECUTADO. |
| Claro / Oscuro | Configuración | Cambiar tema | Funciona | Oscuro comprobado en las vistas y tras reiniciar. |
| Restablecer tableros | Configuración | Borrar personalización del perfil | NO EJECUTADO | Requiere recorrido específico con copia de layout y confirmación. |
| Google Calendar | Configuración | Vincular calendario de prueba | No existe | Rotulado «Próximamente». |
| Cambiar plan | Cuenta | Abrir página para cambiar plan | No existe en este build | Se vio deshabilitado y con motivo. T48 está en otra rama. |
| Sí / No / Otra hora | Avisos | Reservar, rechazar o reagendar bloque | Parcial | Sí produjo `answer=yes` y un bloque real 09:00–10:00. No/Otra hora NO EJECUTADOS en ventana. |
| Ver tareas, preguntas y filtro | Agentes | Cargar puente y filtrar | Funciona en controles recorridos | 25 tareas abiertas; pestaña Preguntas y filtro Proyecto abrieron su contenido. |
| Responder | Agentes | Abrir aviso y registrar respuesta | Funciona | Aviso interno → tarjeta → Respondida y texto en `respuestas.md` de la copia. |
| Aviso nativo y clic | Windows minimizado | Mostrar toast del sistema y abrir Orbit | NO OBSERVADO | Se publicó una pregunta de prueba con Orbit minimizado. Se observó toast interno al restaurar; toast nativo y clic pendientes. |

La tabla cubre el recorrido y sus límites. No se verificaron todos los controles de todos los módulos de oficio ni cada variante de sus formularios.

## Cambios pendientes en componentes para Opus

- `apps/desktop/src/views/HomeView.tsx` efecto por `nonce`, `packages/ui/src/assistant/animated-ai-chat.tsx` efecto por `transcriptNonce` y `apps/desktop/src/components/AssistantHost.tsx` contexto compartido. Inicio y chat ya consumen el mismo transcript. Identificar el compositor que inició la captura y consumir cada nonce una vez entre superficies. Enviar modo de voz explícito al submit. Cerrar/cambiar vista debe terminar su captura. Sin este cableado, dos compositores montados o una remontada pueden reenviar un turno.
- `apps/desktop/src/components/AssistantHost.tsx` y los paneles de Hablar. Cablear la respuesta de ese turno con el motor local §13, control de escucha y exclusión de contenido privado. Implementar síntesis real y preferencias de privacidad de T15. Evitar que reinicie la toma mientras habla el altavoz.
- `apps/desktop/src/components/ItemSheet.tsx` y `apps/desktop/src/board/modules.tsx` Detalle. Añadir acción Borrar con confirmación; llamar `useOrbit().deleteItem(id)`, cerrar después del 204 y mostrar error si falla. El toast de Guardar debe usar el mensaje de API cuando exista.
- `apps/desktop/src/assistant/WorkflowsModule.tsx` diálogo Borrar. Cerrar con éxito y mostrar fallo si `store.remove(id)` devuelve `false`.
- `apps/desktop/src/board/NoticeBridge.tsx` `maybeDesktop` entrega el `message` crudo al toast nativo. Aplicar `cardMessage()` a avisos de bloque y retirar el toast interno pendiente cuando se responde desde la campana. El toast interno ya oculta el sufijo.
- `packages/ui/src/assistant/animated-ai-chat.tsx` catálogo de comandos, X y mensajes del compositor. Etiquetar chips que rellenan un prompt y marcar u ocultar los que implican una colección inexistente. Revisar X junto con los estados de Hablar.
- `apps/desktop/src/views/PageViews.tsx` Cuenta y Configuración. Conservar como informativos los accesos pendientes de publicación e integración hasta que existan. T48/T42 conservan la propiedad de esas pantallas.

## Criterio de aceptación y ruta de demo

- [x] Arreglo de Guardar comprobado en ventana Windows antes/después y tras reinicio.
- [x] Gate automatizado verde y parches con cobertura de regresión.
- [ ] Auditoría de cada control y cada módulo. Se entrega tabla parcial con causas y pendientes.
- [ ] Dictar y Hablar de punta a punta con hardware, proveedor de prueba y salida de voz real. Bloqueado por proveedor ausente y salida hablada pendiente.
- **2:** onboarding por tarjeta y los cuatro perfiles comprobados.
- **3:** detalle y explicación del caso de ejemplo. Cadena con modelo y voz NO EJECUTADA.
- **4:** aviso interno del motor con fecha de ensayo y aceptación con bloque. Toast nativo sin observar.
- **5:** cambio a Estudiante en modo oscuro, espacios y creación de materia. Plan mediante modelo NO EJECUTADO.
- **6:** copia de datos de equipo, preguntas reales importadas, pregunta ficticia de control por API, toast interno y respuesta persistida. Toast nativo sin observar.

## Atajos tomados

Ninguno. Datos de ejemplo y dobles de prueba usados solo para verificación. Ningún resultado simulado se declaró apto para grabación.

## Preguntas abiertas

- Ligar ensayo al proveedor y micrófono de prueba autorizados por el líder. La ruta T49 sigue pendiente para grabación.
- Solicitar contrato al integrador si se requiere CRUD de proyectos completo. §3 solo contempla listar y crear proyectos.

## Limpieza

Aplicación de prueba cerrada. La revisión automática bloqueó el borrado recursivo de los dos directorios temporales de la auditoría. Los archivos de ensayo quedaron aislados en la carpeta temporal de Windows. Cambios de código en el worktree T49; handoff y canal en el repo principal.



## Ampliación T50 (D72) · 16:47–16:59

**Rama / commit:** `feat/t49-funcional` · `bd9d28b` · [PR borrador #50](https://github.com/MarcozVD/orbit/pull/50)

| Pedido | Lista para integrar | Evidencia y alcance |
|---|---|---|
| Zoom 90 % | `apps/desktop/src-tauri/src/lib.rs` aplica el factor al WebView principal antes del arranque de la API. | Binario debug Tauri, viewport CSS 1422 y `pageZoom=0.899999976` en una ventana de 1280. El diagnóstico usó CDP de WebView2 en loopback porque la herramienta de ventanas pedía una versión más nueva de Node. |
| Hablar y TTS | `apps/desktop/src/lib/use-assistant-conversation.ts` enlaza la captura T49 con un único turno y reproducción local al terminar. Bloquea otra toma durante la reproducción y cancela al salir, cambiar de perfil o desmontar. | En WebView2 real, el motor local en español completó «Orbit. Prueba de voz local.» desde el diagnóstico. Se probó la síntesis, no un turno real de micrófono → proveedor → respuesta. |
| Historial y contexto | `conversation.ts` guarda hasta 40 turnos por perfil en el WebView. Conserva el hilo ya visible al cambiar de oficio y recupera los turnos guardados del perfil al abrirlo. Envía al modelo solo turnos terminados del perfil activo. | Pruebas de restauración, cambio de contexto, borrado por perfil y fallo de escritura. El turno en curso se marca interrumpido en el perfil anterior. Una mutación que el servidor ya inició puede terminar. |
| Colores y tipografía | `desktop-preferences.ts` guarda acento hexadecimal válido y tipografía `geist`, `system` o `serif`. Devuelve valores iniciales seguros y error de escritura. | Prueba de recarga y rechazo de valores que no son colores. Aplicación de tokens de estilo pendiente de Opus. |
| Espacios personalizados | `custom-space-drafts.ts` valida y persiste por perfil el nombre y el modo `kanban` o `list` de un borrador. | Prueba de alta, edición y separación por perfil. El borrador carece de `Space.id` de SQLite y no admite ítems. Contrato de alta y evento transaccional solicitado al integrador a las 16:48. |
| Foco y teclado | `keyboard.ts` distingue Enter de envío, IME, modificadores y repetición. Devuelve foco al disparador sin cambiar el scroll. | Prueba del filtro de teclado. El recorrido visual y el foco al cerrar dependen de la integración de las vistas. |

### Cableado para Opus a partir de las 18:00

1. En `apps/desktop/src/components/AssistantHost.tsx`, consumir `useAssistantConversation({...opcionesActuales, transcriber: api, voiceEnabled})` una vez en el proveedor compartido. Mapear `submit(text)`, `turns`, `active`, `status`, `steps`, `error`, `waiting`, `speaking`, `speechError`, `persistenceError` y `voice` al contexto. Mantener la actualización de vistas por `artifacts`.
2. En Inicio, Chat y orbe, conectar `voice.start("talk")`, `voice.stop()` y `voice.cancel()`. El hook consume una vez el transcript de Hablar y ejecuta el turno. El transcript que devuelve a los componentes es de Dictar. Quitar el envío de Hablar en los efectos de nonce de los compositores al cambiar al hook. En Hablar, mostrar historial y texto en curso, esconder el cuadro de texto y usar el estado `speaking` para impedir el autoeco. Una pulsación explícita abre cada nueva toma.
3. Mostrar el error de persistencia y ofrecer **Borrar historial de este perfil** con confirmación mediante `clearHistory()`. El almacenamiento local usa texto en claro por perfil. Los perfiles de oficio del mismo usuario comparten lo ya visible durante una sesión. Al reiniciar se rehidrata el historial al abrir su perfil. Los errores del proveedor, argumentos de herramientas y audio quedan fuera del historial persistido.
4. Para la privacidad de salida, la voz local lee resultados estructurados como «reservé un bloque». En preguntas libres, avisa por voz que dejó respuesta escrita. La respuesta literal y la detección de ruta de audífonos de T15 siguen pendientes. El aviso de nube para STT y el nombre del proveedor deben figurar junto al control.
5. Conectar Configuración a `readDesktopPreferences(localStorage)` al cargar y `saveDesktopPreferences(localStorage, {accent, font})` al guardar. Resolver `accent: null` con el tema actual. El zoom ya lo inicializa Tauri.
6. Conectar `isComposerSubmit(event.nativeEvent)` en el compositor y `returnFocusTo(trigger, fallback)` al cerrar hojas o el modal de flujos. Conservar Tab nativo. Mostrar los espacios como borradores hasta recibir el contrato de alta. Una vez disponible, usar el identificador real devuelto por el store para navegar y guardar ítems.

### Verificación y pendientes

- `scripts/check.sh` → verde con 218 pruebas de escritorio. `pnpm --filter desktop tauri build --debug --no-bundle` → binario ejecutado para la prueba nativa.
- Segunda revisión P2 de Claude Code confirmó la separación de almacenamiento, contexto y borrado por perfil y la síntesis limitada a datos estructurados. El envío al proveedor comprueba la señal de aborto antes de adjuntar historial. El historial añadido en el adaptador está acotado; revisar la estimación de tokens cuando se integre antes de la cola T47.
- Siguen pendientes integrar la interfaz de Hablar y probar captura real con micrófono, primer permiso WebView2 y un proveedor de prueba autorizado. El shell de diagnóstico y sus puertos están cerrados. Los avisos nativos y los controles pendientes del recorrido T49 conservan su estado.
- La persistencia de borradores de espacios y ajustes es del WebView local. Queda pendiente el registro de espacios operativos en SQLite según el contrato con el integrador. El PR conserva borrador hasta completar esos tramos.

