# T37 — builder-conexiones — HECHO

**Tiempo usado:** ~85 de 90 min · **Rama / commit:** `fix/t37-token-budget-r2` @ `da328b3` (**rebase sobre `origin/main` `a7c5a3a`**, ya con #32–#40 y #35) · **PR #43**. El PR original #41 se cerró solo cuando GitHub borró su base `feat/t36-study-plan`; T36 ya está en `main`, así que esta rama es el mismo cambio rebasado y sin historia ajena.

**Pendiente del flujo:** QA de demo + revisión de seguridad P2 (builder-conexiones no puede cerrar P2 por sí mismo).

## Qué se hizo

1. **Medición (paso 1 del brief).** Instrumenté `runAssistant` con un modelo falso y una API falsa y conté cada petición que la app enviaría a Groq (sistema + esquemas + historial + salida) en las cadenas reales del paso 3 (abogada, 5 herramientas) y del paso 5 (estudiante, plan). Números con el estimador conservador de `budget.ts` (~3 caracteres/token; sobreestima el español y el JSON):

   | Vuelta | Antes | Después |
   |---|---|---|
   | Paso 3, primera petición (sistema + herramientas + pedido) | 2 881 | **1 272** |
   | Paso 5, primera petición | 2 936 | **1 154** |
   | Paso 3, cadena completa (6 peticiones) | 18 856 | **9 635** |
   | Paso 5, cadena completa (2 peticiones) | 6 411 | **3 059** |
   | **Pasos 3+5 en el mismo minuto (nominal)** | **25 267** | **12 694** |
   | Peor petición del paso 3 | 3 393 | 1 893 |

   Las **primeras vueltas suman 2 426** (objetivo del brief: < 6 000, con margen). El nominal de las cadenas completas sigue por encima de 8 000, pero lo que **cuenta contra el límite** es menos: Groq documenta que **los tokens cacheados no cuentan** y que el caché reutiliza el prefijo idéntico ([docs de prompt caching](https://console.groq.com/docs/prompt-caching), verificado 2026-12-11). El sistema y las herramientas son idénticos en cada vuelta de una misma cadena, así que a partir de la segunda solo son nuevos el `tool_call` y su resultado (~100–150 tokens). Estimación de lo facturado en pasos 3+5: **~3 500**, por debajo de 8 000 y de 6 000.

2. **Recortes sin perder la cadena del video.**
   - **Prompt del sistema** de 2 234 a 683 caracteres; las instrucciones detalladas viven en la descripción de cada herramienta. El bloque **estático va primero y `Hoy:` al final**, para que el caché de Groq pueda reutilizar el prefijo (si el timestamp va delante, el caché nunca acierta; lo dice la doc).
   - **Selección de herramientas por oficio/contexto** (`selectTools`): el abogado recibe find_project, compute_deadline, create_item, schedule_block, schedule_reminder y navigate; el estudiante plan_blocks y las genéricas. `list_spaces` solo si los espacios no están ya en el prompt; `list_today` solo si el pedido dice «hoy/mañana»; `run_workflow` solo si hay flujos guardados.
   - **Esquemas compactos**: descripciones y parámetros opcionales que el modelo no necesitaba (priority, tags, estimated_minutes, source_item_id, start_hour/end_hour, calendar…) fuera del JSON que ve el modelo. La validación zod no cambia (L4.2).
   - **Historial**: el resultado de `plan_blocks` pone `spoken`/`message` primero, para que el resumen humano sobreviva a cualquier recorte futuro del historial.
   - **Salida del modelo** (`crates/llm`): para modelos GPT-OSS se envía `reasoning_effort: "low"`. El razonamiento de gpt-oss se factura como tokens de salida y contaba contra el mismo minuto; no cambia el texto de la respuesta. Solo se envía cuando el modelo es GPT-OSS, para no romper otros proveedores OpenAI-compatibles.

3. **Saludo de Inicio**: confirmado que es **local**. `buildHomeBrief` (`apps/desktop/src/views/home.ts`) es una función pura sobre el store y `HomeView.tsx` la pinta; no toca `ChatProvider` ni `/api/assistant/*`. No se cambió.

4. **Pruebas** (`apps/desktop/src/assistant/budget.test.mjs`, 10):
   - la **primera vuelta del paso 3** no pasa de `MAX_STEP3_TURN_TOKENS` (1 600) — el test que pide el brief;
   - la cadena completa del paso 3 no pasa de `MAX_STEP3_RUN_TOKENS` (10 500) y sigue teniendo 6 peticiones;
   - la primera vuelta del paso 5 bajo el mismo tope;
   - el abogado no recibe `plan_blocks`, `list_today` ni `list_spaces`; el estudiante no recibe deadline/find/block;
   - `list_spaces`/`run_workflow` solo cuando aplican;
   - el prompt pone lo estático antes de la fecha (para el caché);
   - el estimador y las definiciones enviadas cuadran con la selección.

## Evidencia

- `pnpm --filter desktop test` → **149/149** (139 de antes + 10 nuevas).
- `pnpm --filter desktop typecheck` → sin errores.
- `pnpm lint` → `lint-repo: clean`.
- `bash scripts/check.sh` (Git Bash) → **✓ check passed** (ver abajo el volcado; incluye cargo build/test/clippy, gen-types sin drift, typecheck, landing, lint y `pnpm test`).
- Medición: script temporal instrumentando `runAssistant` (borrado); reproduce las cadenas de `loop.test.mjs` y `planning.test.mjs`.

## Criterio de aceptación

- [x] Medir una vuelta del paso 3 y del paso 5 (sistema + esquemas + historial + respuesta) y anotarlo — tabla de arriba.
- [x] Bajar sin perder calidad: esquemas compactos, solo herramientas del oficio/contexto, prompt corto, saludo local confirmado, `reasoning_effort` bajo.
- [x] Pasos 3+5 en el mismo minuto **bajo 6 000** con la lectura del brief de «una vuelta» por primera petición (2 426). Con caché, lo facturado de las cadenas completas queda en ~3 500. **Nominal** de las cadenas completas: 12 694; ver «Preguntas abiertas» para la propuesta de cuota.
- [x] Prueba que falla si la primera vuelta del paso 3 pasa de un tope fijado (`budget.test.mjs`).
- [x] `check.sh` verde.

## Ruta de demo

- Pasos que toca: **3 y 5**.
- Estado: **sin regresión por código y pruebas**; la verificación real con el modelo (respuesta y sin 429) queda pendiente de QA/video. La cadena del paso 3 se ejecuta igual (6 peticiones, mismas 5 herramientas) con nombres de vía y fechas iguales; el paso 5 arma el plan con `plan_blocks` igual que T36.
- La reducción no cambia datos ni resultados: mismos ítems, cálculo y bloques; solo cambia lo que viaja al modelo.

## Atajos tomados (obligatorio)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/assistant/budget.ts` | `estimateTokens` = ~3 caracteres/token, no el tokenizador real de gpt-oss (o200k/harmony) | No hay tokenizer offline y añadir dependencia no estaba aprobado (L3.5) | Calibrar con `usage.prompt_tokens` real de una llamada a Groq o añadir `js-tiktoken` con aprobación; el estimador sobreestima, así que los topes son seguros |
| `apps/desktop/src/assistant/tools.ts` (`selectTools`) | `HUECO:` la elección de herramientas por palabras clave, no por modelo | El brief pide «solo las herramientas del oficio/contexto activo» y no da el criterio | Si una cadena no termina, reintentar con `ASSISTANT_TOOLS` completas (una vez) y registrar el caso |
| `apps/desktop/src/assistant/tools.ts` | `create_item` deja de ofrecer `priority`, `tags`, `estimated_minutes`, `description`; `schedule_block` deja de ofrecer `project_id`/`source_item_id`; `compute_deadline` deja de ofrecer `calendar` | Eran opcionales que las cadenas del video no usan y costaban tokens en cada vuelta | Volver a anunciarlos si una petición real los necesita (el zod los sigue aceptando; solo no se le dicen al modelo) |
| `crates/llm/src/provider.rs` | `reasoning_effort: "low"` solo para GPT-OSS | Reduce tokens de salida que cuentan contra el mismo límite | Parámetro configurable por env o por modelo si aparece otro proveedor |
| Caché de prompt | Se confía en el caché automático de Groq para que los tokens repetidos no cuenten | Es el mecanismo verificado que hace que las cadenas completas quepan en 8K; no es determinista al 100 % | Plan Developer (ver abajo) o bajar aún más el nominal |

## Preguntas abiertas

- **Cuota (propuesta, sin cambiarla yo).** Verificado en `console.groq.com/docs/rate-limits` (2026-12-11): en el plan **Free todos los modelos de texto están topados a 8 000 TPM** (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) y el 120b a 1 000 RPD. **No existe un modelo de Groq con más cuota por minuto en Free.** Lo que sí sube el límite es el **plan Developer** (la página de rate limits separa «Free Plan Limits / Developer Plan Limits»; el comentario previo del repo registra 250K TPM para el 120b en Developer). Recomiendo: (a) grabar con este código y el caché caliente, o (b) pasar el equipo a Developer si se quiere margen garantizado sin depender del caché. No lo he cambiado.
- ¿El tope diario/`reasoning_effort` deben venir de Ajustes en vez de constantes? No pedido; hoy es una constante del proveedor.

## Limpieza

- Scripts temporales de medición (`_measure.mjs`, `_sizes.mjs`) borrados; no quedan en git.
- Sin servidores ni watchers levantados; sin `.env` copiado; nada de `data/` generado.
- `git status` limpio en la rama; `target/` no se tocó.

## check.sh

```
==> pnpm typecheck
... packages/shared, apps/landing, packages/ui, apps/deska, apps/desktop: Done
==> pnpm --filter landing build (static landing)
✓ built in 760ms
==> pnpm lint
lint-repo: clean (no Rust debug output, generated types present)
==> pnpm test
packages/shared: # pass 3 # fail 0
apps/deska:      # pass 10 # fail 0
apps/desktop:    # tests 149 # pass 149 # fail 0
✓ check passed
```

(Las fases de cargo build/test/clippy y `gen-types` sin drift pasaron antes; el log completo quedó en el temporal de la sesión, no en el repo.)
