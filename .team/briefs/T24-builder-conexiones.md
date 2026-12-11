# T24 — Flujos de trabajo: escríbelos y que Orbit los aprenda → builder-conexiones (intento 1)

**Timebox:** 240 min · **Rama:** feat/t24-workflows (desde `origin/main` 0273d00) · **Worktree:** el tuyo (`orbit-wt/t5-assistant`)
**Objetivo:** dos diferenciales que hoy no existen: (1) la persona escribe su propio flujo en lenguaje natural; (2) Orbit aprende un flujo de lo que el asistente acaba de hacer.
**Paso de demo que habilita:** 3 (D51)

## Hacer (todo en `apps/desktop/src/assistant/` y un módulo nuevo; sin tocar `crates/*`)
1. **Modelo `Workflow`** (TS, validado con zod): `{ id, name, trigger (frase de ejemplo), steps: [{ tool, args (con variables {{titulo}}, {{fecha}}…) }], createdFrom: "escrito" | "aprendido", runs }`. Solo herramientas que ya existen en `tools.ts`. Guardado por perfil en localStorage (`orbit.workflows.<perfil>`).
2. **Escribir un flujo:** en el chat ("crea un flujo: cuando me notifiquen un auto, crea el ítem, calcula el plazo, reserva un bloque y recuérdame el día antes") o con el atajo "Crear flujo de trabajo". El modelo propone los pasos; se muestran para confirmar o editar antes de guardar. Nunca se ejecuta texto del modelo: solo pasos validados contra el esquema de cada herramienta.
3. **Aprender un flujo:** cuando el asistente termina una cadena de 2 o más herramientas con éxito, ofrece "¿Guardar esto como flujo?" con nombre y variables propuestos. Si la persona repite una cadena parecida (mismas herramientas en el mismo orden) y no la guardó, sugiérelo.
4. **Ejecutar:** herramienta nueva `run_workflow` para el asistente (cuando el pedido encaja con el disparador de un flujo, lo propone y lo ejecuta paso a paso con la línea de tiempo visible), más el atajo "Flujos guardados". Confirmación antes de ejecutar acciones que crean o mueven cosas.
5. **Módulo "Flujos"** (componente exportado en `apps/desktop/src/assistant/WorkflowsModule.tsx`): lista con ejecutar, editar y borrar, origen (escrito o aprendido) y veces usado. builder-app lo registra como caja en T23; tú solo expórtalo con la misma interfaz que los demás módulos.
6. **Ahorro de tiempo:** cada flujo muestra "pasos que te ahorraste" (pasos × ejecuciones). Nada de minutos inventados.

## NO hacer
- Tocar `crates/*`, el Toaster, la barra lateral ni T23. Datos inventados. Ejecutar código o texto del modelo.

## Criterio de aceptación
- [ ] Escribir el flujo del paso 3 en lenguaje natural lo guarda con sus pasos; ejecutarlo crea ítem, calcula el plazo (solo `rule_id`, D40), propone el bloque y programa el recordatorio.
- [ ] Tras una cadena manual exitosa aparece "¿Guardar como flujo?" y queda guardado como "aprendido".
- [ ] Una cadena repetida sin guardar dispara la sugerencia.
- [ ] Pruebas (esquema, plantillas de variables, detección de repetición); `bash scripts/check.sh` verde.
- [ ] Capturas `.team/capturas/T24-*.png` con el modelo real (la clave de Groq está en `.env`).

## Entrega
PR + `.team/handoffs/T24-builder-conexiones.md`. P2 (seguridad) y QA por un subagente Claude.
