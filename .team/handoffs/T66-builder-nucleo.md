# T66 — builder-nucleo — BLOQUEADO

**Rama / commit del cambio** `feat/t65-icono` / `524da56`

## Qué se hizo

El clic de un aviso inmediato o diferido espera a que Tauri muestre, desminimice y enfoque la ventana. Antes de navegar, comprueba de nuevo que el aviso pertenece al ámbito activo. El destino del aviso puede abrir la campana, Hoy o la pregunta concreta en Agentes.

## Evidencia y criterio de aceptación

- [x] `node --test apps/desktop/src/notify/desktop.test.mjs apps/desktop/test/targets.test.mjs` pasó 8 pruebas, incluidas la secuencia de restauración, el cambio de ámbito y los destinos.
- [x] `scripts/check.sh` pasó con código 0, con 310 pruebas del frontend de escritorio.
- [ ] Clic sobre el banner nativo con Orbit minimizado. NO EJECUTADO. Tauri dev arrancó en un puerto alternativo con una base SQLite temporal, pero el conector de escritorio devolvió `Computer Use native pipe is unavailable`.

## Ruta de demo

Los clics nativos de los pasos 4 y 6 quedan para la persona a su regreso.

## Lista de verificación en Windows

- [ ] Fuera del horario de silencio, minimizar Orbit y generar un aviso de vencimiento con propuesta de bloque. Pulsar el banner mientras siga visible. Orbit debe restaurarse y abrir la campana con el aviso.
- [ ] Volver a minimizar Orbit y generar una pregunta de agente. Pulsar el banner mientras siga visible. Orbit debe restaurarse y abrir Agentes en la tarjeta de esa pregunta.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/notify/desktop.ts`, H101 | En desarrollo, el banner aparece atribuido a Windows PowerShell. En una instalación, el plugin usa la identidad registrada de Orbit. El plugin de Windows entrega el clic del banner visible. | Límite de [tauri-plugin-notification 2.8.1](https://docs.rs/tauri-plugin-notification/2.8.1/src/tauri_plugin_notification/desktop.rs.html). | Verificar el clic y el nombre con un build instalado. Para activar desde el Centro de notificaciones hace falta integración con la activación de Windows. |

## Revisión

P2 pendiente de OpenCode.
