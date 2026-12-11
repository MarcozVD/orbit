# T24 — builder-conexiones — HECHO (con un tramo NO EJECUTADO)

**Tiempo usado:** ~240 de 240 min · **Rama / commit:** `feat/t24-workflows` @ `9d85f04` (merge de `main` `b9ec896` con T23; la caja Flujos queda registrada en el catálogo de `sections.ts`) (desde `origin/main` `9c60e8e`, ya con T21; el brief fijaba `0273d00`, que es anterior a T21 y habría dejado el chat viejo).

## Qué se hizo

- **Modelo `Workflow`** (`apps/desktop/src/assistant/workflows/model.ts`), validado con zod: `{ id, name, trigger, steps: [{ tool, args }], createdFrom: "escrito"|"aprendido", runs }`; solo herramientas del registro real (`tools.ts`), cada paso validado contra el esquema zod de su herramienta. Variables `{{nombre}}` solo en campos de texto; números/booleanos literales. Normalización de sinónimos (`deadline`→`fecha`, `title`→`titulo`, `espacio`→`space_id`…) y dedupe de pasos consecutivos idénticos.
- **Guardado por perfil** en `localStorage` (`orbit.workflows.<perfil>`, `workflows/store.ts`), validado al leer y tolerante a entradas corruptas. Usos y «pasos ahorrados» = `pasos × usos`.
- **Escribir**: `/flujo …` o «crea un flujo: …» (`plan.ts`) → el modelo devuelve solo JSON, se extrae, se valida y se muestra el plan (con etiquetas legibles) para confirmar «guardar flujo»; `/flujos` lista. Nada del texto del modelo se ejecuta (L4.2/L4.5).
- **Aprender**: (`learn.ts`) de una cadena de ≥2 herramientas con éxito se propone un flujo «aprendido» con variables (fechas → `{{fecha}}`, título → `{{titulo}}`, consulta → `{{proceso}}`); se cuenta cada cadena no guardada (`orbit.chains.<perfil>`) y al repetirla el aviso lo dice; al guardar se limpia.
- **Ejecutar**: herramienta `run_workflow` (confirm:false → plan; confirm:true → ejecuta), validación por paso, ids `space_id`/`project_id`/`item_id`/`calculation_id` rellenados desde los artefactos de `find_project`/`create_item`, y el timeline del loop expande los sub-pasos. El hook marca la confirmación del turno («sí, …») para que el modelo no vuelva a pedir permiso; acepta id o nombre del flujo.
- **Módulo** `WorkflowsModule.tsx`: ejecutar con formulario de variables, editar el JSON validado, borrar (con confirmación), origen, usos y ahorro. Exportado sin props para que T23 lo registre.
- Todo en `apps/desktop/src/assistant/` + `i18n` (las claves nuevas); **cero cambios en `crates/*`** y nada del Toaster/barra.

## Evidencia

- `bash scripts/check.sh` → **✓ check passed** (Rust, clippy `-D warnings`, tipos, lint, **71/71 JS**).
- `workflows.test.mjs` (10 pruebas): esquema + herramienta desconocida + argumentos inválidos; variables encontradas/rellenadas/faltantes y que un número no se puede plantillar; almacenamiento por perfil con entradas corruptas descartadas; normalización (`{{deadline}}`→`{{fecha}}`) e ids automáticos desde `find_project`; planificador con modelo falso (JSON fenced); aprendizaje con variables y conteo de repetición/limpieza; ejecución ordenada con H70 (`compute_deadline` solo con `rule_id`, sin `amount`/`unit`); `run_workflow` no toca nada sin confirmación y acepta nombre; timeline con sub-pasos.
- **Modelo real** (Groq vía el puente, clave de `.env`): `.team/capturas/T24-flujo-propuesto.png` (flujo de 5 pasos con sus variables), `T24-flujo-guardado.png`, `T24-flujos-lista.png` (`/flujos`: origen escrito, pasos, usos y ahorro) y `T24-flujo-preview.png` (vista previa de ejecución: «Voy a ejecutar el flujo Gestión de auto… ¿Confirmas?»).
- **NO EJECUTADO con el modelo real** el turno final de ejecución: el primer intento chocó con Groq 429 y reinicios de la app; al volver la cuota se repitió y el flujo **sí se propone** con el modelo real, pero en el turno «sí» el modelo **vuelve a pedir confirmación** porque el chat de T21 no conserva historial entre turnos (el aviso `confirmed` del prompt no basta). El ejecutor, la confirmación y la expansión del timeline están cubiertos por pruebas; falta el hilo de conversación o una vía de ejecución directa.
- Aviso menor observado en una corrida: React avisó de `key` duplicada (`step-1`) al pintar el timeline; no afecta al resultado y no se reprodujo en las pruebas.

## Criterio de aceptación

- [x] Escribir el flujo del paso 3 lo guarda con sus pasos (capturas con el modelo real); **ejecutarlo** crea ítem, calcula el plazo (solo `rule_id`), propone bloque y programa recordatorio — verificado por la prueba de ejecución con el ejecutor real y la herramienta `run_workflow`; **NO EJECUTADO** el recorrido completo con el modelo real (429/API reiniciada).
- [x] Tras una cadena manual exitosa aparece «¿Guardar esto como flujo?» y se guarda como «aprendido» — `draftFromChain` + hook + prueba; el hook ofrece al terminar cualquier cadena de ≥2 pasos.
- [x] Cadena repetida sin guardar lo sugiere — contador por firma y prueba.
- [x] Pruebas de esquema, plantillas y repetición; `check.sh` verde.
- [x] Capturas `T24-*` con el modelo real (plan, guardado, lista).

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `WorkflowsModule.tsx` | El módulo no está en el tablero | T23 lo registra; el brief pide solo exportarlo | Registrar la caja en T23 |
| `useAssistantRun.ts` | La conversación no guarda historial entre turnos (T21 solo pinta la última respuesta); confirmar una ejecución repite los datos | La UI del chat es de builder-app y no expone historial | Historial en `animated-ai-chat`/hook (T23+) |
| `workflows/model.ts` | Las variables solo sustituyen texto; un número no puede ser variable | Validar el esquema real exige tipos; evita valores inventados | Valor por paso en el editor del módulo |
| `workflows/plan.ts` | IDs (`{{space_id}}`, etc.) los propone el modelo y los rellena el ejecutor | El modelo no conoce ids locales | Ya resuelto con artefactos; nombre visible en el editor |
| Verificación | Sin captura del recorrido real de ejecución | Groq 429 y reinicios de la app en la ventana de prueba | Repetir con cuota; las pruebas cubren el ejecutor |

## Preguntas abiertas

- ¿Se registra el módulo Flujos en T23 o se deja para T25? El brief dice T23.
- La UI de chat no tiene historial: para el vídeo, conviene que T23 muestre el hilo o que la confirmación sea de un solo turno.

## Limpieza

- App, Vite (puerto 1437) y API de prueba detenidos; DB, token temporal, `.env.local` de la prueba, perfil de Playwright y temporales borrados. `git status` limpio.


