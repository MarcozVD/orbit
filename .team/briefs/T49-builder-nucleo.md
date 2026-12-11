# T49 — Que todo funcione: guardar, voz, asistente y controles muertos → builder-nucleo (Codex, 2.ª instancia)

**Rama:** `feat/t49-funcional` desde `origin/main` · **Worktree:** `orbit-wt/t49-funcional` · **Timebox:** 240 min (congelamiento hoy 22:00) · **Decisión:** D70
La persona (14:35): "haz todo funcional: hay muchas funciones pequeñas como guardar; cuando entro al asistente no puedo usar la voz ni hablar con el asistente; no sirven. Que las cosas que se muestran realmente sí sirvan. Lo visual lo hace Opus; los arreglos técnicos y de funcionalidad, Codex."

## Reparto de carpetas (Opus rehace el frontend en `feat/t42-refactor-app`)
- **Tuyo:** `crates/*` (voice, llm, api, core, store, notify…), `apps/desktop/src-tauri`, `apps/desktop/src/lib/**`, clientes de API, hooks de datos/voz, pruebas.
- **De Opus, no lo toques:** `apps/desktop/src/views`, `components`, estilos (`*.css`), `packages/ui`, `apps/landing`. Si un fallo se arregla solo cambiando un componente, no lo hagas: anótalo en el handoff (archivo, causa exacta, cambio mínimo propuesto) y Opus lo integra.
- **Vive en otra rama:** `apps/cloud` (T48, otro Codex). No lo toques.

## Hacer
1. **Auditoría de controles muertos.** Con la app real (ventana Tauri, no solo web: `.team/probar.ps1` o `cargo run -p cli -- demo`), recorre **todas** las vistas y pulsa **cada** botón, guardar, interruptor, formulario y ajuste. Tabla en el handoff: control · vista · qué debería hacer · estado (funciona / roto / no existe) · causa.
2. **Arréglalos** (lógica, persistencia, comandos Tauri, rutas de API, errores tragados): guardar de cada formulario y ajuste (que persista y se vea tras reiniciar), crear/editar/borrar ítems, perfiles, avisos, flujos, configuración, Sobre mí, etc. Lo que no pueda funcionar hoy no se muestra como si funcionara: se reporta para que Opus lo quite o lo marque.
3. **Asistente con voz.** **Dictar** (voz → texto en la caja) y **Hablar** (conversación por voz, respuesta hablada) deben funcionar de verdad en la ventana de escritorio: permisos del micrófono en WebView2/Tauri, captura, transcripción (Groq Whisper o el motor configurado, T41/T43), reconocimiento en vivo mientras habla, voz de respuesta, estados y errores claros (sin permiso, sin micrófono, sin modelo, cuota agotada). Pruébalo con el micrófono real.
4. **Asistente en general:** que cada paso de la demo (DEMO 2–6) siga funcionando sobre los cambios; cola de peticiones y mensajes honestos (T41/T47); proveedor propio (T43).
5. Cada arreglo con prueba cuando se pueda; `bash scripts/check.sh` verde.

## Entrega
Tabla de auditoría + PR + `.team/handoffs/T49-builder-nucleo.md` con: qué quedó funcionando, qué requiere cambio en componentes de Opus (lista exacta), qué no se pudo y por qué. No hagas push a `main`. P2 si tocas claves, micrófono/permisos o red (revisor-seguridad).
