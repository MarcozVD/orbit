# T18 — Ventana de escritorio fiable + notificaciones con Sileo → builder-app (intento 1)

**Timebox:** 150 min
**Rama:** feat/t18-notify · **Worktree:** el tuyo, `C:/Users/mvale/Documents/orbit-wt/t4b-app` (P1: un worktree por agente). `git fetch && git switch -c feat/t18-notify origin/feat/t4b-app`; cuando PR #6 entre a main, `git merge origin/main`.
**Objetivo:** que la app de escritorio abra rápido y siempre usable, y que Orbit avise con notificaciones Sileo cuando algo pasa en otra parte de la app.
**Paso de demo que habilita:** todos (la app abre) · 3, 4 y 6 (avisos de asistente, avisos y agentes)

## Contexto
- La persona abrió `pnpm demo` en Windows: tras compilar, vio **un marco blanco** (ventana sin bordes, `decorations: false`) y el disco al 100 %. `tauri dev` nunca se había ejecutado (handoff T4b).
- La persona pidió Sileo (https://sileo.aaryan.design/docs, `sileo` 0.1.x, MIT, depende de `motion`): notificaciones cuando está en otra parte de la app, con posición según el tamaño de pantalla. D31 aprueba `sileo` + `motion`.
- **No pulas vistas.** La persona va a mandar referencias para rediseñar la interfaz (D32: menos vistas, herramienta distribuida, nada de aspecto de juguete). Esta tarea es técnica.

## Hacer
1. **Ventana nunca en blanco:** ventana `visible: false` + `backgroundColor` del tema; se muestra tras el primer render de React (`getCurrentWindow().show()`), con respaldo en Rust que la muestra a los 5 s aunque la página no avise. `ErrorBoundary` raíz con pantalla de error visible. Barra de título propia: zona de arrastre (`data-tauri-drag-region`) y botones minimizar/maximizar/cerrar que funcionen; permisos `core:window:allow-*` necesarios en `capabilities/`.
2. Ejecuta de verdad `pnpm --filter desktop tauri dev` en Windows (Git Bash, C6) y mide el tiempo hasta ver Hoy. Si algo del arranque de `orbit demo` (crates/cli, área de builder-nucleo) estorba, no lo edites: `CONTRATO`/nota en `canal.md`.
3. **Sileo:** `<Toaster>` montado una vez en la raíz; envoltorio propio (`notify.*`) para no acoplar la app a la librería. Tema = modo de Orbit (claro/oscuro de la app, no `system`). Posición por ancho, con `matchMedia` y cambio en vivo:
   - ≥ 1280 px → `top-right` (debajo de la barra de título)
   - 1024–1279 px → `bottom-right` (encima de la barra del asistente)
   - 640–1023 px → `top-center` · < 640 px → `bottom-center`
4. **Qué avisa** (desde el WebSocket de eventos, §2): solo acciones cuyo `actor` no es la persona (asistente, agentes, reglas, puente) y solo si la persona **no** está ya en la vista de ese elemento. `item.created`/`block.scheduled` → éxito con botón «Ver»; `deadline.failed` → error; `question.created` → acción fija (`duration: null`) con «Responder»; `run.*` del puente → info; `notice.sent` (T13, aún no existe) → deja el mapeo listo. Máximo 3 visibles.
5. Accesibilidad: región `aria-live="polite"` propia que repite título y descripción (Sileo no documenta ARIA); `prefers-reduced-motion` sin animación. Colores de estado con la paleta Sky (D17).
6. Pruebas: funciones puras de posición y de mapeo evento → aviso con pruebas unitarias; smoke en navegador (`orbit demo --ui`) que dispara un evento y ve el aviso a 1440 y 1100 px.

## NO hacer
- No cambiar diseño, vistas ni navegación (D32). No tocar `crates/*`. No añadir dependencias aparte de `sileo` (+ `motion`). Notificación nativa del sistema: fuera.

## Criterio de aceptación
- [ ] `pnpm --filter desktop tauri dev` en Windows: la ventana aparece ya pintada (sin marco blanco), se arrastra, minimiza, maximiza y cierra. Tiempo hasta Hoy medido.
- [ ] Error de JS forzado → pantalla de error, no ventana en blanco.
- [ ] Evento de otro actor con la persona en otra vista → aviso Sileo en la posición que toca al ancho; en la misma vista → no avisa.
- [ ] Claro y oscuro; `aria-live` presente; `bash scripts/check.sh` verde.
- [ ] Capturas en `.team/capturas/T18-*.png` (ventana de escritorio real, avisos a 1440 y 1100 px, claro/oscuro).

## Entrega
PR contra main (cuando #6 esté en main) + `.team/handoffs/T18-builder-app.md` (PROTOCOLO §2).
