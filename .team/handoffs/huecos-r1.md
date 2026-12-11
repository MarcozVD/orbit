# huecos-r1 — huecos — HECHO

**Tiempo usado:** 45 de 45 · **Rama / commit:** — (solo `.team/`; lectura de `main` @ `784714d` y de las ramas #12 `1526692`, #13 `6607ee6`, #14 `2c8e184`, #15)

## 🔴 Primero: riesgos de la ruta del video

| Hueco | Paso | Quién | Qué puede fallar | Plan B |
|---|---|---|---|---|
| **H2** — avisos y recordatorios simulados | 3 y 4 | T9 (builder-conexiones) | `schedule_reminder` responde «no disponible» y no hay envío por Telegram; sin T9 y sin el gateway de Hermes arriba, el paso 4 no existe | Grabar 4 solo con T9 mergeado y el gateway levantado; si no, recortar 4 y decirlo (pierde «punta a punta» y «Orbit te habla primero») |
| **H1** — `rule_id` con `amount`/`unit` incoherentes | 3 | T5 / T19 | Si el modelo pasa solo `rule_id` (reposición, art. 318), el tool manda 1/business_days y el motor responde `RuleMismatch` | Probar el prompt exacto antes de grabar; si falla, mandar `reposicion` con `amount: 3`/`business_days` o tapar H1 (M) |
| **H5** — `.env.local` huérfano | arranque | T2 (builder-nucleo) | Tras un cierre sucio (`taskkill /F`, crash), `demo --ui` aborta con os error 183 | Borrar `apps/desktop/.env.local` justo antes de grabar y cerrar con `Ctrl+C` |
| **H16** — tablero T19 sin verificar en ventana | 2, 3, 5 y 6 (toda la interfaz si T19 es el shell) | T19 (builder-app) | Solo se probó en navegador; dockview o el riel pueden fallar al empaquetar | Repetir el recorrido con `tauri dev` antes de grabar; si T19 no entra, grabar con el shell de #13 |

## Qué se hizo

- Barrido de los handoffs T1, T2, T3, T4a, T4b, T5, T5-seguridad, T8, T13, T18, T19 y de QA (T0, T1, T1b, T2, T3, T4a, T4b, T8, T9pr, T13), más `.team/canal.md`, `DECISIONES.md`, `DEMO.md` y `docs/IDEA.md`.
- Contraste con el código de `main` (`784714d`) y de las ramas con PR abierto: #12 (`1526692`), #14 (`2c8e184`), #13 (`6607ee6`) y #15.
- `.team/HUECOS.md`: **42 abiertos** (6 altas, 12 medias, 24 bajas), **5 tapados** y **6 descartados**; Resumen y Prioridad post-hackatón al día.
- Aviso de H2: dos atajos no declarados en las tablas de sus handoffs → H20 y H50.

## Evidencia

- `crates/cli/src/main.rs:151-161` + `crates/api/src/token.rs:44` → `create_new(true)` sobre `apps/desktop/.env.local` (H5).
- `crates/rules/src/calendar.rs:163-168` → `RuleMismatch` si `rule_id` no casa con `amount`/`unit`; `apps/desktop/src/assistant/tools.ts:195-200` (rama #14) → defaults 1/business_days; `apps/desktop/src/board/modules.tsx:86-88,98` (rama #15) → 3/business_days y regla elegible sin ajustar la pareja (H1).
- `apps/desktop/src/assistant/tools.ts:293-314` → `schedule_reminder` «no disponible»; `crates/notify/src/channel.rs` sin transporte de Telegram (H2).
- `apps/desktop/src/assistant/messages.ts:7` + `packages/ui/src/today/AssistantBar.tsx` → `privacyNotice` sin consumidor (H3).
- `rules/tests/cgp-business-days.json` y `calendar-units.json` → 7 `validated_by: pending-lawyer` (H4).
- `crates/store/src/lib.rs:204` + `crates/bridge/src/folder.rs:68-71` → cabecera en UTC con nanosegundos (H18).
- `crates/api/src/lib.rs:94` → `HUECO` de listados sin paginar; `crates/api/src/routes/items.rs:90-101` → `Map` crudo en el PATCH (H21, H8).
- `apps/desktop/src/api/types.ts:12-17,25-28` → `HUECO` de `CreateProject` y tipos manuales (H13, H28).
- `packages/ui/src/{today/AssistantBar.tsx,shell/Sidebar.tsx,today/DeadlineCard.tsx,today/TodayHeader.tsx,today/TodayScreen.tsx}` → español embebido (H15).
- `packages/ui/playground` existe en `main` y desaparece en la rama #15 (H51).
- `grep` de `unwrap|expect|panic` en fuentes no-test y de `mock|fake|stub|simulado` en producto → sin coincidencias nuevas que declarar.
- No ejecuté `demo --ui` ni comandos: el harness de esta sesión deniega `shell`; todo lo anterior es lectura de código o de handoffs/QA.

## Criterio de aceptación (brief)

- [x] `.env.local` huérfano — H5
- [x] casos `pending-lawyer` — H4
- [x] atajos de T5 (`amount`/`unit`, `calculation_id`, `source_item_id`) — H1, H10, H11
- [x] MENOR de T5-seguridad — H3 (aviso de privacidad), H12 (frecuencia), H55 (render como texto)
- [x] `respuestas.md` en UTC — H18 (`en curso`, builder-nucleo)
- [x] 🔴 al principio de este handoff — 4 huecos
- [x] sin duplicados: el hueco de §6 se registró una vez (H42)

## Ruta de demo

- Pasos verificados por mí: **0**. No ejecuté la app (shell denegado); los estados de `DEMO.md` salen de QA y de los handoffs.
- Estado: **rojo en 2, 3, 4, 5, 6 y 6b**. Mis riesgos: H1 (3), H2 (3–4), H5 (arranque), H16 (interfaz en ventana).
- El paso 3 también espera T7 (Google Calendar/ICS) y T9; el 6 sigue rojo por la bandeja en la app (T14/T8b) y Telegram (T9); el 6b, por T17/Deska.
- El paso 2 no depende solo de T5: T6 (onboarding conversacional) sigue ⏳ y el asistente de T5 no trae herramienta de perfil (`apply_profile`); es tarea pendiente, no hueco registrado.

## Huecos nuevos

- 42 abiertos: H1–H38 y H50, H52, H53, H55. Por bloque:
  - Seguridad: H3, H9, H12, H55.
  - Simulado que el producto necesita: H2.
  - Demo: H1, H2, H5, H16.
  - Contrato/API: H6, H7, H8, H13, H14, H20–H23, H28, H52, H53.
  - Asistente/avisos/tablero: H1, H10, H11, H17, H27, H29–H32, H34–H36, H50.
  - Interfaz/i18n: H15, H33, H37, H38.
- Descartados razonados: H45–H49 y H51.
- No registrados por cosméticos o de documentación (QA T1b/T4a): `no-undef: off` del lint y las variables CSS del `AppShell`.

## Huecos actualizados

- H18: `abierto` → `en curso` (builder-nucleo, `fix/t8-answers-local-time`), por decisión del líder (canal 17:20).
- H2: se anota la propuesta de T9 (canal 17:32) de añadir `NoticeKind::reminder`; sin aprobación aún.
- H3: el texto del aviso ya se corrigió en el P2 de T5; sigue sin pintarse.
- H1: se añade la calculadora de T19 (rama #15), mismo fondo que el tool del asistente.

## Huecos tapados

- H39 — `pnpm lint` era un script Node propio (T1, PR #7 @ `e4ed8ae`).
- H40 — el seed escribía JSON directo (T2, `37578ff`).
- H41 — ventana Tauri sin verificar (T18, `6607ee6`; pendiente de merge en #13).
- H42 — `sync_log` frente a §6 (T1 integrador, canal 17:05; §6 alineado).
- H43 — `crates/rules` redefinía tipos y se llamaba `orbit-rules` (T3, `047c64b`).

## Atajos no declarados (aviso de H2)

- **H20** — `rules` como dependencia por `path` en `crates/api` y `crates/cli` (sin `[workspace.dependencies]`): no está en la tabla de atajos de T2; lo detectó QA T2.
- **H50** — la calculadora de T19 fabrica un `Calculation` con `id`/`item_id` vacíos: no figura en la tabla de atajos de T19.

## Preguntas abiertas

- ¿Se aprueba `NoticeKind::reminder` (canal 17:32)? Si no, H2 necesita otro camino para `schedule_reminder`.
- ¿T19 será el shell de la grabación? De eso dependen el plan B de H16 y la vigencia de H33/H37 tras el merge.
- ¿El prompt del paso 3 pasa `rule_id`? Es la diferencia entre H1 latente y H1 visible en el video.

## Escalamientos hechos

- Canal 17:55 · `ESCALA` al líder con los 4 riesgos de la ruta (H1, H2, H5, H16). Ningún otro mensaje en el canal.

## Atajos tomados (mío)

Ninguno. No edité código, pruebas ni contratos.

## Limpieza

- Sin procesos ni temporales. Solo `.team/HUECOS.md` y este handoff.
