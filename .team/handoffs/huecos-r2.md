# huecos-r2 — huecos — HECHO

**Tiempo usado:** ~55 de 45 min (estimado, sin cronómetro) · **Rama / commit:** — (solo `.team/`). Base `main` @ `75bf60b` (T17/#23 ya mergeado). Ramas revisadas: #21 `feat/t21-style` @ `677ee2e` (correcciones de QA; falta re-QA), #22 `feat/t22-desktop-notices` @ `c26a357` (QA APROBADO 00:18; H70 bloquea el merge), #24 `feat/t23-section-boards` @ `e909988` (borrador; con `main` y #21 integrados) y #25 `fix/t17-deska-package` @ `cf5e3ba` (sin QA).

Este handoff actualiza el de la pasada anterior (base `6fe7bb9`) y el primer relevo de esta ronda (base `75bf60b`, heads `8d5de1c`/`aa1bab2`/`85fec23`). No repite lo ya cerrado.

## 🔴 Primero: riesgos de la ruta del video (`DEMO.md`)

| Paso | Estado | Hueco(s) | Qué puede fallar | Plan B |
|---|---|---|---|---|
| 1 | 🔴 material | — | — | — |
| 2 | 🟢 en `main` (QA ventana real, `6fe7bb9`) | H16 tapado; H59 cambia el motor | #24 sustituye dockview; repetir el recorrido del paso 2 antes de grabar | Grabar con el tablero de `main` si #24 no entra |
| 3 | 🔴 (correcciones hechas, sin re-QA) | **H56** (falta re-QA de #21 @ `677ee2e`), **H68** (candidato AA sin medir), **H70** (#22), H3 (aviso de privacidad sin pintar), H80 (D48: sin Google) | Sin #21 en `main` no hay chat. Las dos correcciones de QA están en `677ee2e`, pero nadie las ha aprobado. #22 conserva los placeholders que rompen `reposicion` | Re-QA de #21 y merge `--squash`; no mergear #22 sin H70. El paso 3 ya no muestra Google (D48): bloque en Hoy |
| 4 | 🔴 (aprobado, sin merge) | **H2** (notificación nativa solo en #22), **H70** (bloquea #22), H72 (tick de demo), H71 (toast «Windows PowerShell» en dev) | #22 está APROBADO por QA, pero el integrador no mergea por H70; sin merge no hay notificación ni respuesta desde la app | Grabar con build instalado y `orbit demo` (decisión del líder). Si #22 no entra: recortar 4 |
| 5 | 🔴 (parcial) | H56/H68 (mismo merge de #21); H83 (plan armado por el asistente/T6 no construido) | El plan de estudio armado por el asistente no existe | Cambio de perfil (ya ✅) y plan manual |
| 6 | 🟢 (con #22 mergeado) | H82 (bandeja sin verificar), H61 (sondeo 10 s), H93–H95 (cola de silencio) | H84 y H86 quedaron tapados en `c26a357`; la cola solo pierde el aviso si la app se cierra en la franja; la bandeja puede no listar la pregunta | Mostrar el módulo Agentes (ya ✅); quitar «en la bandeja» del guion |
| 6b | 🔴 (extra, +10) | **H69** (Deska instalada según la persona, no localizable; sin captura), **H87** (empaquetado en #25, sin QA) | No se puede mostrar en Deska real | Recortar 6b (pierde +10; no toca la ruta principal) |
| 7 | 🔴 material | **H79** (README: Telegram como canal), **H78** (id personal en el historial de la rama `feat/t9-telegram`), H57 (licencia; #21 aún sin merge) | El repo público puede mostrar el id o citar Telegram; la barra 14941 no ha entrado a `main` todavía | Decidir H78 antes de enseñar el repo; README sin Telegram; merge `--squash` de #21 |

**Bloqueos de merge (no son post-hackatón):** #22 → **H70** (QA ya APROBADO @ `c26a357`); #21 → re-QA sobre `677ee2e` (H66 y H68 corregidos por lectura, sin medir el contraste). H84 y H86 ya están tapados. No mergear ninguno sin la corrección/re-QA pendiente.

## Qué se hizo

1. **Segundo relevo de la ronda** (canal 00:11–00:18, QA T22 ronda 2, heads nuevos):
   - #21 pasó de `8d5de1c` a `677ee2e`: adjuntos y voz deshabilitados con `HUECO:` y «próximamente», prefijo del comando sin `/70` y aviso «Asistente sin conectar». CI `SUCCESS`, `MERGEABLE`; **falta re-QA APROBADO**.
   - #22 pasó de `aa1bab2` a `c26a357`: **QA APROBADO** (horas de silencio con `quiet.ts` + `NoticeBridge`, 59/59 tests desktop, sin Telegram). H84 y H86 tapados. **H70 sigue** (verificado por diff por el integrador); no se mergea.
   - #24 pasó a `e909988`: integró `main` y #21; conflicto de `AssistantHost.tsx` resuelto con la versión de T23 + aviso «sin conectar». Sigue borrador.
   - #25 existe: `fix/t17-deska-package` @ `cf5e3ba`, con empaquetado, `list_today` sin input y recuperación de `ready()`; sin QA.
2. **Re-verificación contra `main` @ `75bf60b`** (sin cambios desde el primer relevo): H1 en la calculadora (`modules.tsx:102-103,114`); H2 en `main` (`tools.ts:288-311`, `HUECO:` en 303); H5/H16 tapados; H56 en `main` (`App.tsx:64`); H3 sin pintar también en `677ee2e`; `README.md:33` sigue citando Telegram; `LANDING_URL` vacía en #24.
3. **Nuevos huecos H93–H95** (de la ronda 2 de QA T22):
   - H93 — la cola de silencio notifica al salir de la franja aunque la ventana esté en primer plano (baja).
   - H94 — varias preguntas nocturnas llegan como varios toasts a las 07:00, sin resumen (baja).
   - H95 — la cola vive en memoria: si la app se cierra en la franja, no hay aviso al reabrir (baja).
4. **Tapados H84 y H86** con tarea y commit (`T22`, `c26a357`; QA APROBADO 00:18); entran a `main` con el merge de #22, pendiente de H70.
5. **Actualizados:** H2, H56, H57, H59, H60, H66, H68, H69, H70, H71, H76, H80, H82, H85, H87, H88, H89, H90, H91, H92.
   - **H66 baja a media y deja de afectar la demo:** los controles ya están deshabilitados, marcados y anunciados como «próximamente»; el atajo funcional sigue (voz/adjuntos sin cablear), pero ya no bloquea el merge.
   - **H68 sigue alta:** el candidato AA está en `677ee2e`, pero **no hay medición**; se cierra con re-QA, no por el mensaje del commit.
   - **H69 cambia de estado:** la persona informó que instaló Deska, pero el builder no encuentra el ejecutable en esta sesión Windows y `node_repl` no está expuesto (ESCALA 00:11). Falta la ruta/sesión.
   - **H87/H89/H90 en curso en PR #25:** zip verificado byte por byte, `list_today` sin input y estado de error; sin QA.
   - **H91 se acota:** la clave mide hasta 220 de 256 caracteres; el riesgo de longitud queda descartado, sigue la falta de completar/borrar.
6. **Resumen y Prioridad** recalculados. `HUECOS.md`: 73 abiertos (8 alta, 25 media, 40 baja), 12 tapados, 8 descartados.

## Evidencia

- `git log --all --oneline -15` → `c26a357` (#22), `e909988`/`4348e04` (#24, merges de T21 y `main`), `677ee2e` (#21), `cf5e3ba` (#25), `75bf60b` (`main`).
- QA T22 ronda 2 (`T22-qa-demo.md:47-74`): **APROBADO** @ `c26a357`; `quiet.ts:11-16,55-66`; `NoticeBridge.tsx:62-64,95-106`; `AnswerCards.tsx:67` (`cardMessage()`); `check.sh` exit 0; 59/59 desktop; sin restos de Telegram; 3 SUGERENCIAS nuevas.
- Integrador (canal 00:18): #21 `677ee2e` CI SUCCESS/CLEAN y los dos BLOQUEANTES corregidos por lectura; #22 `c26a357` P2 ronda 4 APROBADO y QA APROBADO, **pero H70 sigue**; #24 `e909988` integró `main` + T21; #25 sin QA.
- `git show 677ee2e:apps/desktop/src/App.tsx` → `activeId="board"` sigue (H85); `AssistantHost` montado; sin aviso de privacidad.
- `git show 677ee2e:packages/ui/src/assistant/animated-ai-chat.tsx` → dos `HUECO:` en adjuntar/voz, botones `disabled` con «Adjuntos y voz: próximamente», prefijo sin `/70`; ningún componente llama a `transcribe`.
- `git show 677ee2e:apps/desktop/src/components/AssistantHost.tsx` → aviso «Asistente sin conectar · configúralo en Configuración»; no pinta `privacyNotice` (H3).
- `git show aa1bab2:apps/desktop/src/assistant/tools.ts` y diff de #22 en `c26a357` → conserva `amount: args.amount ?? 1` y `unit: args.unit ?? "business_days"` (H70).
- T17 builder (handoff, seguimiento 00:11) → PR #25; zip dos veces, 6 archivos byte por byte; `list_today` sin input; estado de error de `ready()`; Deska instalada según la persona pero no localizada; clave de hasta 220/256 caracteres.
- `README.md:33` en `main` → «Telegram through the Hermes gateway» (H79). `CONTRATOS.md` del árbol de trabajo ya aplica D43.
- **No ejecuté `cargo test`, `check.sh` ni la app**: la verificación es de código/diffs y de los veredictos de QA citados. Recuento manual (73 / 12 / 8); `shell` siguió denegando algunos comandos con tuberías.

## Totales

| Severidad | Abiertos | ¿Afectan la demo? |
|---|---|---|
| alta | 8 | 5 (H2, H56, H68, H70, H72) |
| media | 25 | 4 (H69; H71 solo si se graba en modo dev; H82 por verificar; H87 solo 6b) |
| baja | 40 | 0 |
| **Total** | **73** | **9** |

Por tipo (abiertos): deuda 27 · atajo 18 · seguridad 8 · bug-conocido 7 · falta-prueba 5 · ux 6 · mock 1 · mejora 1.
Tapados 12 · descartados 8. (El detalle por tipo es aproximado: el recuento es manual.)

## Lista de lo simulado o ausente en la demo (para el pitch honesto)

1. **Aviso de las 07:30 (paso 4):** lo dispara un tick de demo con hora forzada (H72). El texto y la notificación los genera el motor.
2. **Notificaciones nativas y tarjeta Sí/No/Otra hora:** solo en #22, no en `main`. QA lo aprobó, pero H70 impide el merge (H2). Hasta entonces no existen.
3. **Asistente en pantalla:** solo en #21, no en `main`; correcciones hechas en `677ee2e`, pendientes de re-QA (H56).
4. **Voz y adjuntos del chat:** no conectados; en #21 se muestran deshabilitados y como «próximamente» (H66). El guion usa texto real.
5. **Google Calendar:** no existe; D48 lo saca del video (H80). El paso 3 queda «bloque en Hoy» y el ICS tampoco existe.
6. **Deska (paso 6b):** el panel está en `main`, pero no hay evidencia en Deska real; las pruebas usan un SDK simulado y la instalación no se localiza (H69).
7. **Toast en modo dev:** sale como «Windows PowerShell» (H71). Solo el build instalado muestra Orbit.
8. **Bandeja (paso 6):** sin verificar (H82).
9. **Reglas de términos:** calculadas por el motor, pero 7 casos siguen `pending-lawyer` (H4). Decir «en revisión por abogado».
10. **Asistente con LLM en la nube (Groq):** debe decirse. El aviso de privacidad no se pinta todavía (H3; L4.7 [O]) y sin `GROQ_API_KEY` el paso 3 da 503.
11. **Preguntas de agente:** el toast ya respeta el silencio, pero la cola es en memoria (H95) y no agrupa varias preguntas (H94).
12. **Datos:** el seed es de ejemplo y ficticio (L7.2): entradas, no resultados simulados.
13. **Puente de agentes:** lee la `.team/` real. No simulado.

## Prioridad post-hackatón: top 10 en bloques

**Antes de mergear (no post-hackatón):** H70 en #22; re-QA de #21 @ `677ee2e`.

- **Bloque 1 — seguridad y privacidad:** H3 (alta, S), H55 (media, S), H9 (media, S), H78 (media, S; decide la persona), H75 (media, S; #22), H12 (media, M).
- **Bloque 2 — licencia y datos del producto:** H57 (alta, S para cerrar; re-QA y merge `--squash` de #21), H4 (alta, M).
- **Bloque 3 — lo simulado o ausente que el producto real necesita:** H2 (alta, L; #22 aprobado, bloqueado por H70), H80 (media, L; post-hackatón por D48).

Fuera del top 10, en la ruta del video: H56/H68 (#21), H70 (#22), H66 (media), H1, H59, H60, H69, H82. En #22 quedan además H93–H95 (cola de silencio), todas bajas.

## Atajos no declarados encontrados (aviso de H2 para el líder)

1. **#22 `tools.ts`** (H70): hay `HUECO:` en código, pero no en la tabla de atajos del handoff de T22; **sigue en `c26a357`**.
2. **#21 voz/adjuntos** (H66): las marcas `HUECO:` y el «próximamente» ya están en `677ee2e`; el atajo funcional sigue declarado en el handoff. Corregido el incumplimiento de H2.
3. **T17:** el SDK simulado de las pruebas en Edge no aparece en «Atajos tomados», que sigue diciendo «Ninguno»; el script de empaquetado ya está en #25.
4. **T13:** franja fija de 08:00 a 18:00 (H34): sin marca `HUECO:` en `crates/notify/src/plan.rs` ni fila en atajos.
5. **T20:** tres atajos en su tabla sin marca `HUECO:` en código (H61–H63). QA lo señaló.
6. **T19:** el `Calculation` con `id: ""` (H50) no figura en su tabla de atajos.
7. **T22:** `POST /api/notices/tick` (H72) aparece como «atajo documentado», pero no en la tabla ni con marca en código.
8. **#22 cola de silencio** (H93–H95): no es un atajo del builder, sino limitaciones que QA encontró en la solución de H84; quedan anotadas.

## Escalamientos hechos (canal)

- **ESCALA 00:07 (primer relevo):** H70 y riesgos H80/H71/H72/H56; sigue vigente lo no resuelto.
- **ESCALA 00:15 (primer relevo):** #21 rechazado por H66/H68; #22 rechazado por H84; H70 sigue; D48 y `DEMO.md`; H69 sin Deska real.
- **ESCALA 00:25 (este relevo):** #22 QA APROBADO @ `c26a357` con H84/H86 tapados, pero **H70 bloquea el merge**; #21 @ `677ee2e` tiene las correcciones y **falta re-QA** (contraste sin medir); Deska instalada según la persona pero no localizable (6b).
- El integrador ya había escalado los RECHAZADOS y el estado de los heads en el canal (00:06 y 00:18); no duplico el detalle.

## Preguntas abiertas

1. ¿Quién hace la re-QA de #21 @ `677ee2e` y mide el contraste nuevo?
2. ¿Quién corrige H70 en #22 @ `c26a357` (`...args`)? El integrador ya lo asignó a builder-conexiones.
3. ¿Dónde quedó la instalación de Deska? Falta ruta o sesión para el paso 6b (H69).
4. ¿Se graba con build instalado y `orbit demo`? Afecta a H71 y H72.
5. ¿Se actualiza `DEMO.md` paso 3 a «bloque en Hoy» por D48? (H80)
6. ¿Se borra la rama remota `feat/t9-telegram`? (H78; D44 lo autorizó, el canal 00:30 dice «conservada»).
7. ¿Se QA-ea y mergea #25 (H87/H89/H90) antes de intentar Deska real?
8. ¿Se construye un MCP mínimo (T12) o el guion dice «reporta por la carpeta `.team/`»? (H81)

## Limpieza

- Solo `.team/HUECOS.md`, este handoff y una línea ESCALA en `canal.md`. Sin procesos ni temporales.
- No se tocó código, pruebas, contratos, README ni `docs/`. Ningún comando cambió refs ni el árbol de trabajo.
- La fase de cierre (README, `DEMO-GUION`, `AGENTES.md`) no se ha pedido. Queda pendiente.
