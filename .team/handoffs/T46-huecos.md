# T46 — huecos — HECHO (con bloqueo de entorno)

**Tiempo usado:** ~115 min de 120 · **Rama / commit:** ninguna; solo escritura en `README.md`, `docs/` y `.team/HUECOS.md` (sin commit: shell denegado en esta sesión)
**Base:** `main` = `a7c5a3a` (integrador 09:58; `check.sh` EXIT 0, desktop 157/157). PRs abiertos: **#42** (T44), **#43** (T37), **#44** (T41, apilado sobre #43).

## Qué se hizo

1. **`.team/HUECOS.md` al día contra `main` `a7c5a3a`**
   - **Cerrados con evidencia:** H70 (`867ed77`, merge `0273d00`), H56 (`App.tsx:351` monta `AssistantProvider`; `HomeView` usa `useAssistant`), H3 (`HomeView.tsx:171` pinta `assistantText.privacyNotice`), H81 (`crates/mcp/src/lib.rs` `serve_stdio`, PR #26), H85 (`App.tsx:275` `activeId={section}`), H76 (`AgentsModule` sin `querySelector`), H57 (el código de 14941 no está en `main`; solo en `.team/`), H68 (AA 4,76/5,62 de T27/#32).
   - **Descartados por D56/T33:** H31, H36, H59 (el tablero de huecos fijos sustituye dockview y el arrastre).
   - **Corregidos con lectura de código:** H1 sigue abierto (`modules.tsx:121` envía `amount`/`unit` con `rule_id`); H75 sigue abierto (`NoticeBridge.tsx:57` manda el texto completo); H77 sigue abierto (`capabilities/default.json:18` `notification:default`); H72 (tick solo demo/debug, `crates/api/src/lib.rs:160`); **H60** (la landing **sí existe** en `apps/landing`; falta publicarla y la URL); **H100** (el seed ya es relativo salvo el cálculo Pérez, `crates/cli/src/seed.rs:243`, `start_date: "2026-12-04"`).
   - **Nuevos de T29:** H96 (paso 3), H97 (paso 5), H98 (línea de tiempo/claves), H99 (protocolo crudo), H100 (seed), H101 (toast nativo no observado), H102 (avisos sin filtrar por perfil), H103 (429), H104 (`missed 72 live events`), H105 (C19 WebView2).
   - **Resumen corregido:** 69 abiertos = **7 alta / 25 media / 37 baja**; 11 afectan la demo (6 de severidad alta). Tapados 26, descartados 11.
   - **Prioridad post-hackatón** reordenada (seguridad → producto → usuario → deuda) y arriba, separado, lo que **bloquea la grabación**: H96, H97, H100, H101, H103, H72, H99, H98; decisión de la persona en H78.
2. **`docs/AGENTES.md`** — 7 agentes + líder, rol, modelo registrado, handoffs escritos y tareas; cierre por área con evidencia; vueltas de corrección (#21 rechazado→ronda 2, #22 ronda 3, #24 rechazado, T29 rojo, #25 sin Deska por D53, #42–#44 abiertos); decisiones/recortes D43/D48/D49/D56/D62/D63/D64/D65; cómo el equipo aparece en Orbit (`crates/bridge/src/lib.rs:179-217`, `.team/respuestas.md`, 18 tareas/17 preguntas/9 agentes medidos por T29); cómo el producto usa IA. **Sin cifras inventadas**: los conteos salen del listado de `.team/handoffs/` (75 archivos, incluidos reintentos) y de `log.md`/`DECISIONES.md`.
3. **`docs/ARQUITECTURA.md`** — apps (`desktop`, `deska`, `landing`), 12 crates con su estado real (`voice` y `sandbox` son placeholders), paquetes, datos; diagrama ASCII; flujo del asistente con las 10 herramientas reales (`apps/desktop/src/assistant/tools.ts`); rutas HTTP verificadas en `crates/api/src/lib.rs:122-161`; seguridad L4 (token local, clave en llavero, texto sin HTML, deudas H9/H12/H75); pruebas y roadmap → `IDEA.md`.
4. **`docs/DEMO-GUION.md`** — 2:00 con los 8 bloques de `DEMO.md`, narración, **plan B por paso**, checklist previo (una sola instancia C19, clave, seed, 1280×800, build para el toast H71, disparador del aviso H72), y «qué no decir» (Google, Telegram, toast nativo, plan del paso 5, Deska real, macOS/Linux). **No declara verdes los pasos 3–6.**
5. **`docs/adr/0001…0008`** — D2, D17, D43, D46, D49, D56, D62, D64: contexto, decisión, consecuencia y estado (D17 y D46 marcadas como parcialmente sustituidas).
6. **`README.md`** — reescrito arriba: una frase, hueco para GIF y video, **un comando** (`pnpm demo`), «Qué es real y qué no» (real / no construido / simulado), «Cómo lo construimos con agentes» → `docs/AGENTES.md`, perfiles, conexiones (sin Telegram ni Google), MCP, Deska, limitaciones, documentación y stack. **Telegram fuera como canal de la app** (D43, H79).

## Evidencia

- `main = a7c5a3a`, `check.sh` EXIT 0, 157/157 escritorio → `.team/canal.md:1174-1185` (T39).
- H70 cerrado en `867ed77`, merge `0273d00` → handoff T22 y `.team/canal.md`.
- H56/H3/H81/H85/H76/H57 → lectura de `apps/desktop/src/App.tsx:275,351`, `views/HomeView.tsx:171`, `crates/mcp/src/lib.rs`, `board/AgentsModule.tsx`, `packages/ui/CREDITS.md`.
- H1 → `apps/desktop/src/board/modules.tsx:121`; H75 → `apps/desktop/src/board/NoticeBridge.tsx:57`; H77 → `apps/desktop/src-tauri/capabilities/default.json:18`; H9 → `tauri.conf.json:29`; H72 → `crates/api/src/lib.rs:160-161`; H60 → `config.ts:1-5`, `PageViews.tsx:173-176`; H100 → `crates/cli/src/seed.rs:77-80,243`.
- Ruta de demo: **rojo en 3, 4, 5 y 6** → `.team/handoffs/T29-qa-demo.md` y `.team/DEMO.md` (última columna, 10:35).
- Conteo de handoffs por agente → listado de `.team/handoffs/` (76 `.md` sin `.gitkeep`; 3 de huecos, más T46).
- **NO EJECUTADO:** `git status`, `git log`, `bash scripts/check.sh`, `pnpm demo` y cualquier comando de build/pruebas. El tool `shell` de esta sesión responde **`Permission denied`** (también `git --version`), así que nada de lo escrito se verificó ejecutando, y **no hay commit**. Todo lo anterior es lectura de archivos y de `.team/`.

## Criterio de aceptación

- [x] H70, H72, H56, H55, H3, H80, H81, H83, H79 y el resto marcados con evidencia — hecho en `HUECOS.md` (H55 queda abierto: no hay `innerHTML`, falta la prueba con HTML).
- [x] Resumen de severidades recalculado (7/25/37; 11 afectan la demo).
- [x] `docs/AGENTES.md`, `docs/ARQUITECTURA.md`, `docs/DEMO-GUION.md` y `docs/adr/` (8 ADR) escritos.
- [x] README sin Telegram como canal de la app y con «qué es real y qué no» al día.
- [x] Lista de lo que solo la persona puede cerrar, abajo.
- [ ] Nada ejecutado: **NO EJECUTADO** por `shell` denegado. QA debe verificar los comandos del README y el resultado de `check.sh` en el commit de cierre.

## Ruta de demo

- Pasos verificados en esta pasada: **ninguno** (solo lectura). Estado según QA T29: **rojo en 3, 4, 5, 6**; 2 verde; 6b rojo.
- Riesgo para la grabación: H96, H97, H100, H101, H103, H72, H99, H98. Ya estaban escalados por QA (canal 10:45); no reescalo para no duplicar.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `docs/AGENTES.md` | Modelos y relevos citados con la letra de D1/log; no se verificó qué modelo sirvió cada sesión | No hay registro por sesión | Leer el historial de cada harness si se quiere precisión total |
| `README.md` | Comando `pnpm demo` marcado `<!-- sin verificar -->` | Shell denegado | QA lo ejecuta en el commit de cierre |
| `docs/DEMO-GUION.md` | Plan B por paso sin grabar | La ruta no está verde | Re-QA tras #43/#44 y ajustar estados |
| `docs/AGENTES.md` | "76 handoffs" es un conteo de archivos `.md`, no de tareas cerradas | Hay reintentos y tareas partidas | Recontar si se añaden T47+ |

Ninguno es un atajo de producto: no toqué código, pruebas ni contratos.

## Preguntas abiertas

- ¿Se fusionan #43 y #44 antes de grabar? Sin ellos, los pasos 3 y 5 no caben en la cuota Free de Groq (H103).
- ¿Build instalado o dev para el paso 4? Cambia el nombre del toast (H71) y el tick disponible (H72).
- ¿Se recorta 6b (Deska) del video? H69 sigue sin prueba en Deska real.
- ¿Se actualiza `docs/IDEA.md` para quitar Telegram/Google de las partes ya decididas (D43/D48), o se deja como fuente histórica? `huecos` no edita `IDEA.md`.

## Lo que solo la persona puede cerrar (IDEA §29 y §32)

1. **Preguntar a la organización** si se permite que los agentes escriban la mayor parte del código y si se puede llegar con trabajo previo → recomendación: preguntar hoy; el repo ya es la evidencia.
2. **Prueba de concepto del MCP con un orquestador real** (herdrapp/Claude Code) → recomendación: el MCP ya existe y T12 lo probó con JSON-RPC; falta la prueba con el orquestador que use la persona.
3. **Competencia local de vigilancia judicial** → recomendación: investigar después; no bloquea el video.
4. **Festivos, vacancia y 5 casos validados por abogado** → recomendación: es el hueco de producto H4; sin validación, el pitch debe decir «reglas con fuente, pendientes de validación profesional».
5. **Revisar qué construye o publica Pasho** → recomendación: hacerlo antes del sábado; puede cambiar el enfoque del pitch.
6. **Aprobaciones por ntfy/Telegram** → **resuelto por D43**: el producto usa notificación nativa; Telegram solo avisa al equipo.
7. **Credenciales de Google Calendar** → **fuera de alcance por D48**; no hace falta para el video.
8. **Segundo perfil (estudiante o contador) y tabla DIAN** → **decidido**: estudiante (D6) y contador/médica activados (D52); la tabla DIAN 2026 sigue pendiente de contador (H108).
9. **Nombre definitivo** (IDEA §32) → recomendación: decidirlo antes del video; hoy todo dice «Orbit».
10. **Borrar la rama remota `feat/t9-telegram`** (H78) → recomendación: borrarla (D44 ya lo autorizó); no tocar `main`.
11. **Publicar la landing y fijar `VITE_ORBIT_LANDING_URL`** (H60) → recomendación: publicar `apps/landing/dist` si hay tiempo; si no, dejar «Cambiar plan» desactivado y decirlo.

## Limpieza

- Procesos detenidos: ninguno (no arranqué nada).
- Temporales borrados: ninguno.
- `git status`: **NO EJECUTADO** (shell denegado). No escribí fuera de `README.md`, `docs/` y `.team/HUECOS.md`.
