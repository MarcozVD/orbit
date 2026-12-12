# T58 — builder-conexiones — HECHO (8 cerrados, 1 parcial, 2 NO EJECUTADO)

**Tiempo usado:** ~118 de 120 min · **Rama / commit:** `fix/t58-huecos-demo` @ `9b17766` (6 commits) sobre `main` `bd474b2`

## Qué se hizo

Los 11 huecos del brief, verificados contra `main` `bd474b2` antes de tocar nada. «Cerrado» = arreglado en código y con prueba o ejecución; no hay cierres por lectura sin prueba salvo donde se dice.

| Hueco | Estado | Qué se hizo |
|---|---|---|
| H96 | **cerrado** | Verificado con el modelo real y el prompt de `main`: la frase exacta del guion encadena los 5 pasos sin preguntar. No hizo falta cambiar el prompt. Contrato fijado en `demo.test.mjs` (T47). |
| H97 | **cerrado** | `apps/desktop/src/assistant/dates.ts`: resuelve los días de la semana en local y corrige la fecha del modelo cuando el desvío es pequeño (hasta dos semanas si es el mismo día de la semana, para el caso de QA «el lunes» = 21 dic). `create_item` deduplica título+espacio con lo creado en la ejecución y con lo persistido a ±3 días; `plan_blocks` recibe las fechas corregidas. |
| H98 | **cerrado** | Verificado por lectura: `useAssistantRun.run()` reinicia `steps: []` (`useAssistantRun.ts:138`) y `finish` recibe solo los `steps` de esa ejecución. |
| H99 | **cerrado** | Verificado por lectura + prueba existente «the answer card hides the internal reply line»: `cardMessage` recorta desde `\n Responde:` y lo usan popover, toast y tarjeta (`notify/quiet.ts`, `mapping.ts`, `AnswerCards.tsx`). El `message` crudo conserva el protocolo porque es contrato (§11). |
| H100 | **cerrado** | `crates/cli/src/seed.rs`: el cálculo del recurso Pérez ya no está anclado a `2026-12-04`. Busca en las tres semanas anteriores la fecha de inicio cuyo art. 318 CGP cae más cerca de mañana, nunca ya vencido, y rehace el cálculo si lo guardado no coincide. Prueba `the_saved_deadline_stays_relative_to_the_demo_day` (vence a 0–4 días de mañana; idempotente al re-sembrar). |
| H101 | **NO EJECUTADO** | Toast nativo de Windows con la ventana minimizada + captura del Centro de notificaciones. Este entorno no puede observar el Centro de notificaciones. Procedimiento abajo. |
| H103 | **cerrado** | #43 (`d05df79`) y #44 (`10e8099`) están en `main`; `cargo test -p llm` 17/17 con los reintentos 429/TPD. Los pasos 3 y 5 con el modelo real no dieron 429. |
| H102 | **parcial** | Hecho: el aviso de vencimiento lleva `space_id` (`crates/notify/src/messages.rs`, prueba en `crates/api/tests/notices.rs`) y `apps/desktop/src/notify/profileScope.ts` decide con `inActiveScope()` si un evento es del perfil activo (4 pruebas). **Falta el cableado de interfaz** → lista para Opus. |
| H71 | **cerrado por decisión** | Se graba con el build instalado (MSI/NSIS), que registra el AUMID; el `HUECO` del código queda solo para dev. Escrito en `docs/DEMO-GUION.md` y `README.md`. |
| H72 | **cerrado** | `crates/api/src/lib.rs`: `demo_hooks()` monta `POST /api/notices/tick` en demo/debug **y** cuando `ORBIT_DEMO` está definida; `orbit demo` la exporta (`crates/cli/src/main.rs`). Un build instalado normal sigue dando 404 (prueba de release intacta). |
| H69 | **NO EJECUTADO** | Deska **2.10.0** está instalado en `%LOCALAPPDATA%\Programs\deska\Deska.exe` (el bloqueo de instalación ya no existe), pero cargar el panel en Deska real requiere sesión gráfica y guardar captura; no se hizo. |

## Evidencia

- `cargo test -p cli` → 3 unit + 1 `mcp_stdio` ok; incluye `seed::tests::the_saved_deadline_stays_relative_to_the_demo_day` y los dos de perfiles (contador/médico).
- `cargo test -p api` → 14 ok (6 unit + 8 de integración); `--test notices` cubre el `tick` autenticado y ahora **`payload.space_id`** del aviso.
- `cargo test -p notify` → 0 unit (crate sin tests propios) · `cargo test -p llm` → 17 ok.
- `pnpm --filter desktop typecheck` → limpio.
- `pnpm --filter desktop test` → **272/272** (antes de T58: 258; +10 `dates/dedupe`, +4 `profileScope`).
- `bash scripts/check.sh` → **EXIT 0** (`✓ check passed`), tras el último commit (`9b17766`).
- **Modelo real** (`tokenharbor2/deepseek-v4.1-flash-1017`, guion temporal fuera del repo, clave leída de `~/.config/opencode/opencode.json` y nunca impresa) con el prompt y las frases de `main`:
  - Paso 3 → `find_project → compute_deadline → create_item → schedule_block → schedule_reminder`, `statuses` todos `ok`, sin preguntar. Calculó el vencimiento CGP art. 318 desde el 2026-12-12 → 2026-12-15.
  - Paso 5 → **una sola** llamada `plan_blocks`; el plan sale del motor de fechas (viernes/lunes resueltos aquí), sin duplicar «Parcial de cálculo».

## Criterio de aceptación

- [x] Los 11 huecos verificados contra `main` con evidencia — tabla de arriba; 8 cerrados, 1 parcial, 2 NO EJECUTADO con procedimiento.
- [x] `.team/HUECOS.md` con los 11 actualizados y el resumen recalculado (alta 2 / media 27 / baja 37; 66 abiertos, 3 afectan la demo).
- [x] `scripts/check.sh` EXIT 0 sin bajar umbrales ni borrar pruebas.
- [x] Solo lógica, seed, `crates/` y `apps/desktop/src/lib|assistant|notify`; **ningún** archivo de `views/`, `components/` ni estilos.
- [ ] H101 toast nativo observado — NO EJECUTADO: el entorno del builder no puede capturar el Centro de notificaciones.
- [ ] H69 panel dentro de Deska — NO EJECUTADO: requiere sesión gráfica con Deska abierto.
- [ ] H102 cableado de interfaz — NO EJECUTADO por área (lista para Opus).

## Ruta de demo

- Pasos verificados: **3 y 5 con el modelo real** (arriba); **4** en la app hasta el aviso y la tarjeta, con el seed relativo y el protocolo oculto (H99/H100); **6** flujo en app ya aprobado por QA. · Estado: **verde en 3 y 5**; el 4 depende de grabar con el build instalado y `ORBIT_DEMO=1` (H71/H72) y de observar el toast nativo (H101, NO EJECUTADO); 6b pendiente de Deska (H69).
- `docs/DEMO-GUION.md` y el README dicen exactamente eso; no presentan como observado lo que no se observó.

### Lista para Opus (interfaz) — cambio mínimo

1. **H102, filtrar avisos por perfil.** `apps/desktop/src/App.tsx:337`: pasar al puente los espacios del perfil activo, p. ej. `activeSpaceIds={new Set(spaces.filter((s) => s.profile_id === profile?.id).map((s) => s.id))}` (`spaces` y `profile` ya vienen de `useOrbit()`).
   `apps/desktop/src/board/NoticeBridge.tsx:95`: recibir `activeSpaceIds: ReadonlySet<string> | null` y, como primera línea del callback de `useOrbitEvents` (línea 98), `if (!inActiveScope(event, activeSpaceIds)) return;` con `import { inActiveScope } from "../notify/profileScope.ts";`. Eso cubre el popover, la tarjeta Sí/No/Otra hora y el toast a la vez.
   Al cambiar `profile.id`, llamar `resetPendingNotices()` (`apps/desktop/src/notify/pending.ts:53`) para no dejar tarjetas del perfil anterior.
2. **H69, 6b.** Cargar `apps/deska/dist` en Deska 2.10.0, preguntar por el vencimiento de una reposición y guardar captura. Si no se hace, recortar 6b.
3. **H101, toast nativo.** Build instalado + `ORBIT_DEMO=1`, seed del día, `POST /api/notices/tick`, minimizar y capturar toast + Centro de notificaciones. Si no se observa, plan B: tarjeta dentro de la app, dicho en voz alta.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/assistant/dates.ts:9` (`HUECO`) | Solo se resuelven días de la semana en español; «en quince días» u otro idioma conservan la fecha del modelo | Las frases del guion son días de la semana en español | Parser de fechas completo o que el planner pida la fecha antes de escribir |
| `apps/desktop/src/assistant/tools.ts:159` (`HUECO`) | El antiduplicado compara título normalizado + espacio; dos pendientes distintos con el mismo título en el mismo espacio se fusionan | Datos del seed no tienen títulos repetidos legítimos | Comparar también tipo y ventana de fecha, o pedir confirmación al modelo |
| `apps/desktop/src/assistant/tools.ts:198`, `:863`, `apps/desktop/src/notify/desktop.ts:65`, `crates/api/src/lib.rs:119` | Marcas **preexistentes**, no tocadas por T58 | — | Ya en `.team/HUECOS.md` |
| `docs/DEMO-GUION.md`, `README.md` | El aviso del paso 4 se dispara con `tick` en build instalado con `ORBIT_DEMO=1`, no con el reloj de las 07:30 | El motor real corre cada 30 s pero no a una hora fija | Dejar el tick solo para demo y decirlo en la ficha del video (hecho) |

## Preguntas abiertas

- H97: cuando el modelo elige **el mismo día de la semana** pero una o dos semanas después, el arreglo lo baja a la próxima ocurrencia. Es lo que pedía QA para «el lunes»; si algún día la persona quiere «el lunes de la semana que viene», habría que distinguir «este/próximo». Hoy no hay frase del guion que lo necesite.
- H102: el aviso de vencimiento ya lleva `space_id`; los avisos de **agente** (`question.received`) no tienen espacio y `inActiveScope` los deja pasar siempre. Si Opus quiere separarlos por perfil haría falta un contrato nuevo (`CONTRATO` al integrador), no lo inventé.

## Limpieza

- Sin servidores ni watchers abiertos (solo `cargo test`, `pnpm test` y `check.sh`).
- Temporales borrados: `t58-smoke.mjs` y `t58-check.log` de `%TEMP%\opencode`.
- `git status` **limpio** en el worktree; 6 commits en la rama, nada fuera de la tarea. No se hizo merge a `main`.
