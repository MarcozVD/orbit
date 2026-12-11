# T29 — qa-demo — APROBADO · #47 cierra los rojos 3 y 5 de la ruta de demo

**Tiempo usado:** ~50 min · **Rama / commit:** `fix/t47-demo-steps` @ `72a6c3b` (PR **#47**, apilado sobre #45; checkout suelto en `orbit-wt/qa`, sin rama)
**Entorno:** Windows 11 · **ventana Tauri real** de `orbit-desktop` (build debug, WebView2, CDP 9223) · API en `127.0.0.1:8765` · DB sembrada (`orbit seed`) · **modelo real pagado** DeepSeek por tokenharbor2 vía `ORBIT_LLM_CONFIG` (`kind:openai`, `base_url:https://tokenharbor.ai/v1`, `model:deepseek-v4.1-flash-1017`, `fallback_model:deepseek-v4.1-flash-1017-fast`; la clave sale del llavero del SO, **nunca impresa**) · puertos 8765/9223 propios (el 1420 es de builder-conexiones; no lo toqué).
**Nota:** esta pasada **supersede** la anterior de T29 (hecha sobre `feat/t41-dictate-talk` @ `cb4ace6`). Aquí ya no aplica la TPD de la clave gratuita de Groq: el modelo real es el pagado de tokenharbor2.

## Qué se hizo

- Build fresco del binario debug sobre `72a6c3b` y recorrido de los pasos **2, 3, 4, 5 y 6** en la ventana real, **con las frases exactas** de `DEMO.md` y **sin ayudar al modelo**.
- Foco del brief (T47): comprobar que los pasos **3 y 5** ya **cierran la cadena sin preguntar**. Se interceptaron por CDP las llamadas reales de `/api/assistant/chat` y se leyeron `model`, `usage` y `tool_calls`.
- Se re-corrió la puerta de calidad completa y se revisó el diff por lectura (seguridad L4, contratos, atajos, pruebas nuevas).

## Evidencia

- `& 'C:\Program Files\Git\bin\bash.exe' scripts/check.sh` (sobre `72a6c3b`, `CARGO_TARGET_DIR` compartido) → **`✓ check passed`**: desktop **198/198**, shared **3/3**, deska **10/10**; Rust `test result: ok` en todos los binarios (0 fallos; 3 ignorados). `typecheck`, `lint` y `clippy` verdes. **No se borró ni debilitó ninguna prueba** (T47 solo **añade** `apps/desktop/src/assistant/demo.test.mjs` y `apps/desktop/src/api/assistantSettings.test.mjs`; sin `D` en `git diff --name-status cb4ace6..72a6c3b`).
- **Paso 2 🟢** (`route1.mjs`): app limpia → «¿A qué te dedicas?» con los 4 oficios; clic «Abogado» → Procesos/Poderdantes/Audiencias + Inicio. Capturas `T29-paso2-onboarding.png`, `T29-paso2-tablero.png`.
- **Paso 3 🟢** (`capture3.mjs`, frase **exacta** «me notificaron por estado un auto en el proceso Pérez»): el asistente **no pregunta nada** y encadena **4 llamadas 200** (`deepseek-v4.1-flash-1017`, `fallback=null`):
  1. `find_project`
  2. `create_item` + `compute_deadline`
  3. `schedule_block` + `schedule_reminder`
  4. respuesta final («Listo: en «Pérez vs. Gómez» creé la actuación con vencimiento de reposición el 16/12/2026 (3 días hábiles desde hoy), un bloque el 15/12 de 10:00 a 12:00…»).
  Se usó el inventario de fechas del seed (hoy=2026-12-11) → vencimiento 2026-12-16, coherente con CGP art. 318 (3 días hábiles). **0 errores de consola.** Capturas `T29-paso3-toolcalls.png`, `T29-paso3.png`.
- **Paso 4 (núcleo) 🟢** (`s4.mjs`): `POST /api/notices/tick {now:2026-12-15T14:00Z}` → `deadline_soon` «Mañana vence el término del proceso Pérez vs. Gómez (2026-12-16). ¿Te reservo una hora el 2026-12-15 a las 11:00?» → popover «Avisos (1)» con Sí/No/Otra hora → **«Sí» → aviso `answer:"yes"` y bloque `block:…:1797350400` 2026-12-15 11:00–12:00**; 0 errores. Capturas `T29-paso4-aviso.png`, `T29-paso4-respondido.png`.
- **Paso 5 🟢** (`s5.mjs` + `s5home.mjs`, frase **exacta** «tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes»): cambio de perfil en caliente a Estudiante (Materias/Entregas/Personal) y modo oscuro OK; el asistente **no pregunta nada**: crea **dos ítems** en Entregas y agenda un bloque («Armé 1 bloque de trabajo»); respuesta final: «Creé las dos ítems en Entregas y dejé el bloque de preparación del proyecto de software para el domingo 13, de 08:00 a 10:00. Del parcial de Cálculo no cupo bloque porque vence hoy, así que tendrás que prepararlo en el tiempo que te queda del día.» 0 errores. Capturas `T29-paso5-perfil.png`, `T29-paso5-inicio.png`.
- **Paso 6 (núcleo) 🟢** (`s6g.mjs`): módulo Agentes lee la copia de `.team/` (25 tareas abiertas, 19 preguntas, 10 agentes); `POST /api/questions` → 201 → **toast en la app** con la pregunta y «Responder» → tarjeta Pendiente → **Respondida** → **`.team/respuestas.md` (copia) recibe la respuesta** (formato §12); 0 errores. Capturas `T29-paso6-agentes.png`, `T29-paso6-toast.png`, `T29-paso6-preguntas.png`, `T29-paso6-respondida.png`.
- **Revisión del diff (por lectura)**: `git status` sin cambios de código (solo logs sueltos previos); archivos nuevos `apps/desktop/src/assistant/demo.test.mjs`, `apps/desktop/src/api/assistantSettings.test.mjs`, `apps/desktop/src/assistant/AssistantSettings.tsx`, `crates/llm/src/anthropic.rs`, `crates/llm/src/config.rs`. Sin `unwrap()/expect()/panic!` nuevos en líneas no-test de Rust. `secrets.rs` guarda la clave **solo en el llavero** (`.env` solo debug; validación ≤512 y sin caracteres de control; `hint` = últimos 4; `····` si <12). `provider.rs` valida `base_url` (`parse_safe_base_url`, SSRF-safe; resoluciones privadas/hosts no permitidos rechazadas) y `Policy::none()` (sin seguir redirecciones que reenviarían la clave); no loguea la clave. `anthropic.rs` usa también `Policy::none()` (L4.12). `lib.rs:158` **borra la clave** cuando cambia el host de `base_url` (cierra el MENOR de T43-seguridad). `routes.rs` mantiene guard host/origin/token en tiempo constante y `deny_unknown_fields`.

## Criterio de aceptación

- [x] Puerta de calidad verde en la punta `72a6c3b` — `check passed`, desktop 198/198, shared 3/3, deska 10/10, Rust ok.
- [x] Sin secretos en el diff, sin `unwrap/expect` nuevos en Rust no-test, sin pruebas debilitadas (T47 solo añade tests).
- [x] **Paso 3** con la frase exacta: cadena completa, sin preguntas (4×200, herramientas encadenadas).
- [x] **Paso 5** con la frase exacta: dos ítems + bloque, sin preguntas.
- [x] Pasos 2, 4 (núcleo) y 6 (núcleo) siguen OK.
- [ ] Notificación **nativa de Windows** (pasos 4 y 6) — NO EJECUTADO (ventana de QA no minimizada).
- [ ] **Voz** (pasos 2/3) — NO EJECUTADO: sin micrófono en el entorno.

## Ruta de demo

- **Pasos 2, 3, 4 (núcleo), 5 y 6 (núcleo)** en verde · **6b y 7** fuera de alcance (material de apoyo) · **Estado: verde en 2, 3 y 5; 🟡 en 4 y 6 solo por la notificación nativa NO EJECUTADA.**
- Los rojos históricos de **3 y 5** (frase exacta no encadenaba / no llegaba a `plan_blocks`) **quedan cerrados** en `72a6c3b` con el modelo real pagado.
- `DEMO.md` actualizado: pasos **3 y 5 → 🟢**; 4 y 6 siguen **🟡** por la notificación nativa.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Recorrido T29 | Binario **debug** (`tauri build --debug --no-bundle`) en vez de `tauri dev` | El CORS de la API fija el origen de dev a `localhost:1420` (ocupado por builder-conexiones); `http://tauri.localhost` del binario sí está permitido | Grabación sobre el binario/tag de demo |
| Paso 6 | Puente sobre una **copia** de `.team/` en `%TEMP%` (idéntica byte a byte) | No tocar los Recursos protegidos | Probar una vez contra la `.team/` real antes de grabar |
| Pasos 2/3 | **Voz NO EJECUTADO** (solo texto) | Sin micrófono en el entorno | Probar con voz real en el equipo de grabación |
| Pasos 4/6 | **Toast nativo de Windows NO EJECUTADO** | La ventana de QA no estaba minimizada / sin toast observable (coincide con el `HUECO` de `notify/desktop.ts`) | Grabar en el equipo real con una build instalada |
| Modelo | **tokenharbor2 pagado** en vez del proveedor por defecto de `main` | La clave gratuita de Groq agotó su cupo diario en la ronda anterior | El brief fija tokenharbor2; en la grabación, el proveedor del entorno real |

## Para huecos

- **[SUGERENCIA · afecta la pantalla de la demo]** El aviso de privacidad del asistente sigue diciendo **«Se envían a **Groq** tu pedido…»** aunque el proveedor es configurable (aquí tokenharbor). Texto obsoleto tras T43. `apps/desktop/src/assistant/messages.ts:8`.
- **[SUGERENCIA]** El paso 5 depende de la fecha: el guion dice «parcial de cálculo **el viernes**» y, si se graba en viernes (como hoy), el parcial **vence hoy** y el asistente **no reserva bloque** para él (solo para la entrega del lunes). Funciona, pero conviene grabar en otro día de la semana o ajustar la frase para que se vean ≥2 bloques.
- **[SUGERENCIA]** El texto del aviso **por API** sigue llevando el protocolo crudo («Responde: SÍ block:… NO block:…»); la **tarjeta** ya lo oculta. `crates/notify` (mensaje del `deadline_soon`).
- **[SUGERENCIA]** No hay `tracing_subscriber` en el binario: los `tracing::warn!` del proveedor se descartan, así que un fallo en la ventana real no deja rastro.
- **[SUGERENCIA]** El **seed está caducado** (`item:auto-perez` vence 2026-12-10): el aviso `deadline_soon` solo dispara forzando `POST /api/notices/tick` con una fecha pasada; conviene re-sembrar o adelantar fechas antes de grabar.

## Preguntas abiertas

- ¿El líder cierra **#47** (y #45) para `main`? Los pasos 3 y 5 quedan verdes solo con esta rama.
- ¿Se re-graba el paso 5 en un día distinto del viernes para mostrar el plan con más de un bloque?

## Limpieza

- App de escritorio cerrada; puertos **8765 y 9223** liberados.
- `target/` del worktree de QA **borrado** (P4); DB temporal (`qa-t47/orbit-t47.sqlite`), copia del puente (`qa-t47/team`) y capturas de trabajo en `%TEMP%`, fuera del repo.
- `git status` del worktree: solo logs sueltos previos (`t2*-check-*.log`), ningún cambio de código. `.team/` (repo principal) tocado solo en `DEMO.md`, `canal.md` y este handoff.
