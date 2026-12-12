# T61 — builder-ui — HECHO

**Rama y último commit de código** `feat/t61-agentes-ui` · `7ab1ab0`

## Qué se hizo

- Agentes muestra los cinco agentes internos y su actividad en Abogado, Estudiante, Contador y Médica. La explicación usa el vocabulario del perfil. El equipo externo queda en Ingeniería de sistemas. El catálogo ahora incluye ese perfil, separado de Estudiante de ingeniería de sistemas.
- Inicio y el panel usan el ruteo de T61 desde su compositor habitual. Aceptan texto pegado y archivos de texto UTF-8. Los casos ambiguos ofrecen dos respuestas en la caja. El panel muestra el progreso en español y la tarjeta existente permite seleccionar, editar, crear o descartar sugerencias.
- H102 filtra los avisos con espacio por el perfil activo. Al cambiar de perfil se limpian las tarjetas, los avisos en pantalla y el último anuncio del lector de pantalla. Los eventos globales sin espacio conservan su alcance. Una notificación nativa pendiente vuelve a comprobar el alcance antes de mostrarse o abrirse.

## Evidencia

- `bash scripts/check.sh` con Git Bash pasó, con 296 pruebas de escritorio. Pasaron 27 pruebas focalizadas. El detector de Impeccable no devolvió hallazgos en las superficies editadas.
- `pnpm --filter desktop exec tauri build --debug --no-bundle`. Tauri abrió los cinco perfiles. Ingeniería de sistemas leyó la `.team` real. Abogado, Estudiante, Contador y Médica mostraron vocabulario propio y los agentes internos.
- En Inicio, un texto ambiguo mostró la pregunta antes de llamar al modelo. Un documento pasó por la cadena real y devolvió cuatro propuestas. Descartar dejó los 63 ítems intactos. Un archivo UTF-8 produjo una propuesta distinta y confirmar un solo elemento llevó el total a 64.
- H102 en Tauri con eventos de prueba. Estudiante recibió un aviso con su espacio mientras estaba activo Abogado y quedó oculto. El aviso de Abogado apareció en la campana. Al cambiar a Estudiante desapareció la tarjeta anterior y se limpió su anuncio.
- P2 solicitado al revisor OpenCode en `t11p`.

## Capturas

- [Abogado, claro](../capturas/T61-agentes-abogado-claro.png) y [equipo externo, oscuro](../capturas/T61-agentes-ingenieria-oscuro.png).
- [Aclaración](../capturas/T61-caja-aclaracion.png), [lectura](../capturas/T61-caja-leyendo.png) y [propuesta](../capturas/T61-caja-propuesta.png).
- [Campana con aviso de prueba del perfil activo](../capturas/T61-avisos-perfil.png).

## Ruta de demo

- Verificados la lectura y confirmación desde el asistente, la separación de avisos por perfil y el tablero de `.team` en Ingeniería de sistemas. La prueba de H102 inyectó eventos del bus. La aparición de un toast en el Centro de notificaciones de Windows sigue en H101.

## Atajos tomados

Ninguno en producción. El perfil nuevo habilita el tablero externo mediante un espacio base de Desarrollo. Los módulos especializados del paquete de Ingeniería quedan en H111.
