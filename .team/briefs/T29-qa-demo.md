# T29 — Ruta de demo completa en escritorio (D53, D54) → qa-demo (intento 1)

**Cuándo:** apenas #30 (T26a) y #27 (T26) estén en `main`. **Timebox:** 90 min · **Sin rama** (checkout del commit de `main` en `orbit-wt/qa`)
**Objetivo:** saber qué pasos de `DEMO.md` funcionan hoy de punta a punta en la **ventana Tauri**. La tabla de `DEMO.md` está desactualizada: desde su último check entraron T22, T23, T24/T24b, T25, T12 y T17.

## Hacer
Recorrer en la ventana de escritorio, con la clave de Groq real (`.env`), los pasos 2, 3, 4, 5 y 6 tal como los narra `DEMO.md`:
2. Onboarding: catálogo con Abogado, Estudiante, Contador y Médica; «soy abogada litigante» arma el tablero.
3. Abogado, por texto y por voz: «me notificaron por estado un auto en el proceso Pérez» → crea ítem → calcula vencimiento (CGP art. 318) → propone bloque → programa recordatorio. Ver cada paso en pantalla.
4. Con Orbit minimizada: notificación de Windows del vencimiento → clic → «Sí» → bloque en Hoy. Respeta horas de silencio.
5. Perfil Estudiante en modo oscuro: «tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes» → plan de estudio en bloques sin choques.
6. Módulo Agentes: tareas del `.team/` real; una pregunta de agente llega como notificación y se responde.
Paso 6b (Deska): solo anotar, no bloquea (D53).

## Entrega
- Actualizar la columna Estado y Último check de `DEMO.md` (🟢/🟡/🔴 con fecha y commit).
- `.team/handoffs/T29-qa-demo.md`: por paso, qué funciona, qué falla, con captura `.team/capturas/T29-paso<n>.png` y el error exacto. Cada fallo con dueño sugerido (builder-app, builder-nucleo, builder-conexiones).
- Mensaje en `canal.md` al líder. Al terminar, liberar el puerto 1420 y borrar `orbit-wt/qa/target` (P4).
