# T56 — builder-app (Opus) — interfaz de los 5 agentes y flujo «pega un documento» — HECHO

**Rama:** `feat/t56-agentes-ui` @ `e9c2864` (desde main `4f05179`; incluye merge de `feat/t55-agentes-locales`) · PR #55 · worktree `orbit-wt/t4b-app`

## Qué se hizo
- **Agentes → «Tu asistente»** (`views/AgentsPage.tsx`, `views/AgentChainView.tsx`).
  - La página Agentes tiene dos pestañas: **Tu asistente**, con los 5 agentes, y **Equipo externo**, el puente del paso 6 sin cambios.
  - Una pregunta de agente (`questionId`) abre siempre Equipo externo.
  - La cadena muestra Conversador («en el chat») → Lector → Sintetizador → Clasificador → Planificador.
  - Cada paso tiene estado en vivo (En espera, Trabajando con skeleton, Listo, Con error), lo que hizo en una línea, modelo, tokens y tiempo.
  - Al abrir un paso se ve **Recibió / Entregó**, que es el resumen anterior y nunca el documento. Para el Lector dice «El documento que pegaste (N palabras). Aquí no se muestra».
  - Debajo de la cadena van el total de tokens y tiempo, y las tarjetas discretas «Próximamente» de Redactor y Verificador.
  - A la derecha, «Pega un documento»: caja de texto, «Usar un ejemplo» y «Leer con los agentes».
- **Flujo en el asistente** (`shell/AssistantPanel.tsx`).
  - Al pegar o escribir un texto que parece documento (≥ 280 caracteres, o ≥ 4 líneas con ≥ 120), aparece la oferta «Parece un documento (N palabras)…» con **Leer con los agentes** y **Es un mensaje**.
  - El panel muestra la cadena compacta. Cada resumen entra con una subida suave (`popIn` de GSAP) y la tarjeta de la corrida entra animada.
  - Al final aparece **«¿Crear estos 3?»** con casillas, **Editar** (títulos en línea), **Crear N** y **Descartar**.
  - Crear escribe con `createItem` (`source: assistant`) en el espacio del oficio y lanza el toast «Se crearon 3 elementos en Procesos». Los elementos aparecen en Hoy.
  - El panel vacío tiene el atajo «Pega un documento y los agentes lo leen (ejemplo ficticio)».
  - La pista «también con el asistente» (D73) ya existía desde T50 Q29 y no se tocó.
- **Estados honestos** (`failureFor`). Cada estado dice qué pasó y **cómo arreglarlo**, sin códigos ni jerga, con «Volver a intentar»:
  - sin claves (503): «Los agentes aún no están conectados»;
  - cuota (429): «Se acabó el uso de hoy… No siguen trabajando a escondidas»;
  - apagado o sin red: «El servicio de agentes está apagado»;
  - documento inválido o largo (4xx);
  - error genérico.
- **Validación (L4.2).**
  - Las acciones del Planificador (`{herramienta, argumentos, titulo}`, formato agentd) se validan antes de poder escribirse.
  - Se descartan y cuentan las herramientas desconocidas, los títulos vacíos, las fechas malformadas y los bloques con fin antes del inicio, con «N propuestas se dejaron fuera». Tope de 12.
  - Resúmenes recortados a 240 caracteres y modelo a 60.
- **Archivos.**
  - `views/agent-chain.ts`: catálogo, reducer de eventos, propuesta, errores y detección de documento; es puro.
  - `components/agent-run.ts`: almacén compartido panel ↔ Agentes y guion simulado.
  - `components/AgentChain.tsx`: pasos, propuesta, errores y «Próximamente».
  - Solo se tocaron `views`, `components`, `shell` y `App.tsx`; nada de `lib/` ni de `crates/`.

## Evidencia
- `node --test src/views/agent-chain.test.mjs`: **8/8**. Cubre estados por agente, la corrida que acaba en 3 propuestas, «Recibió» sin el documento, errores sin jerga, validación de acciones, el cuerpo de `createItem`, la detección de documento y que los eventos tardíos se ignoran.
- `apps/desktop`: **259 pass / 0 fail**. `pnpm lint` limpio. `pnpm typecheck` limpio.
- `bash scripts/check.sh` (con `CARGO_TARGET_DIR` temporal) → **✓ check passed**.
- **Ventana Tauri real** (`tauri build --debug --no-bundle`, base sembrada aparte, puerto 8767, WebView2 temporal, CDP en loopback):
  - Agentes en claro y oscuro: corrida en marcha, propuesta y detalle Recibió/Entregó.
  - Los tres errores: cuota, claves y apagado.
  - Panel en oscuro: oferta → trabajando → propuesta → Descartar.
  - En el navegador también Crear 3, con los elementos en Hoy.
  - 0 errores de consola.
- Capturas: `.team/capturas/T56-*` (12).

## Corrección P2 (T56-seguridad, MAYOR) y bug «se creó 3 de 4» — `9d03399`, `e9c2864`
- **Ruta real.** El panel y Agentes usan la cadena de T55: `useAssistantConversation().agent`, que es el stream de agentd con `prepareAgentActions`/`applyAgentActions`. Hice merge de `feat/t55-agentes-locales`.
  - `AssistantHost` expone `agent`.
  - Sin servicio, la vista muestra «Los agentes aún no están conectados» (`failureFor(503)`, vía `failureFromMessage`).
- **Simulación solo en desarrollo.** El guion vive en `views/agent-demo.ts` y solo suena con `import.meta.env.DEV` **y** `orbit.agents.demo` puesto.
  - Una propuesta de ejemplo tiene «Crear» desactivado y dice «Ejemplo de desarrollo: no viene de tu documento y no se puede crear».
  - En la build de producción (Tauri `--debug`) se comprobó que la clave no hace nada: sin la etiqueta «Simulado», la cadena va por el servicio local.
- **Menores del P2.**
  - Confirmar manda los índices del Planificador, con los títulos editados en `argumentos`.
  - El espacio destino lo pone `prepareAgentActions`.
  - La tarjeta de propuesta toma el foco.
  - El aviso de datos (L4.7, `AGENT_DATA_NOTICE`) sale donde se ofrece leer.
  - El texto pegado se suelta en cuanto la cadena responde.
  - Lo ya creado nunca se reenvía (ver abajo).
- **«Se creó 3 de 4».**
  - **Causa:** el texto de ejemplo fija la audiencia el 21 de enero, a 41 días. Un recordatorio «día antes» cae fuera de la ventana de la herramienta («hasta un mes adelante», `schedule_reminder`). Además, `applyAgentActions` (de Codex) **paraba en el primer fallo** y saltaba lo que seguía.
  - **Arreglo:**
    - cada acción se aplica por separado;
    - la conversación recuerda los índices aplicados y la propuesta queda abierta solo con lo que falló;
    - la tarjeta dice «Creé 3 de 4: «X» no se creó porque …» y ofrece **Reintentar**, sin duplicar;
    - un recordatorio fuera de la ventana se marca **antes** de confirmar y arranca sin marcar. La regla está compartida en `assistant/reminder-window.ts`.
  - Pruebas:
    - `lib/agent-client.test.mjs` reproduce el caso del ejemplo con 4 acciones: 3 aplicadas y el recordatorio fallido con su motivo. La expectativa de Codex «applied, failed, skipped» pasa a «applied, failed, applied», porque es el cambio pedido.
    - `views/agent-chain.test.mjs` cubre el mensaje, que solo quede lo fallido y la marca previa.
- **Evidencia:** `apps/desktop` **271/0**, lint y typecheck limpios, `check.sh` verde.
- **Observado, no es mío:** en la build de producción con el servicio local de T55, el Lector se quedó «Trabajando» más de 1 min con el ejemplo; la interfaz ofrecía Detener. Hay que mirarlo del lado de agentd/T55.
- La tabla de Atajos de arriba queda **superada**: ya no hay `HUECO:` de simulación (el guion es solo de desarrollo) ni tipos a mano en la ruta real (los valida el cliente zod de T55).

## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `components/agent-run.ts` (`HUECO:`) | Los eventos son un **guion simulado** del contrato T52 (`step`, `final`, `error`); en pantalla salen con la etiqueta **«Simulado»** y no envían nada | El cliente SSE y `useAgentRun` son de Codex (T55, `lib/`) | En `runDocument`, cambiar el guion por el stream de `useAgentRun`; las vistas no cambian |
| `views/agent-chain.ts` (`HUECO:`) | Los tipos `StepEvent`/`FinalEvent`/`ErrorEvent` están escritos a mano, copiando `orchestrator.rs` | La app aún no tiene tipos generados de agentd | Importar los tipos generados que traiga T55 |
| `orbit.agents.demo` (localStorage) | Ensayar los errores pide fijar `quota`, `keys` u `offline` a mano | No hay servicio real que falle; sirve para QA y capturas, no está en la ruta principal | Desaparece con el stream real |
| Propuesta → espacio | Se crea en el primer espacio cuyo nombre casa con proceso, caso, cliente, materia o paciente, o en el primero | El Clasificador simulado no devuelve `space_id` | Usar el `space_id` que devuelva el Clasificador real |
| `compute_deadline` en la propuesta | No se muestra ni se ejecuta (cuenta como «dejada fuera») | Un vencimiento sin cálculo del motor violaría L8.2 | Ejecutarlo con el motor y mostrar «Ver cálculo» |

## No ejecutado
- Corrida real contra agentd: no hay cliente (T55).
- Paso 6 de DEMO.md: el puente no cambió, salvo que ahora está en la pestaña «Equipo externo». Las notificaciones de pregunta llevan ahí directamente.

## Limpieza
- Ventana Tauri y API de prueba cerradas. El Vite huérfano 43732 se cerró a pedido del líder.
- El scratchpad (`target-t56`, base y WebView2 temporales) se borra al cerrar.
