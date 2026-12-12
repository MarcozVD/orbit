# R5 — huecos — HECHO

**Tiempo usado:** no medido (el brief no fija timebox) · **Rama / commit:** ninguno. Escritura directa en el repo principal: `docs/ORBIT-POR-OFICIO.md` (nuevo) y `.team/HUECOS.md` (H109–H112). `shell` denegado en esta sesión → no hay `git status` ni commit.

## Qué se hizo

1. **`docs/ORBIT-POR-OFICIO.md`** (nuevo), con la estructura que pide el brief para **abogado, ingeniero de sistemas, estudiante, contador y médica**, y una tabla corta para los demás perfiles:
   - §0 la base común (Inicio, Hoy, Bandeja, Calendario, Agentes, Flujos, asistente con sus 10 herramientas, motor de vencimientos, fórmulas, perfiles, MCP, puente) y la distinción **módulos por defecto vs. módulos que se añaden**;
   - por oficio: **un día** (mañana / media mañana / tarde / cierre), **tres flujos** con dato de entrada → qué hace Orbit → resultado, **pantallas y datos** (genérico vs. específico), **agentes internos** y **frase de valor** con «qué se puede mostrar hoy sin inventar»;
   - §6 los demás oficios en una línea; §7 tabla de qué es genérico y qué es específico; §8 los huecos que lo sostienen; §9 frases para landing/video con su respaldo; cierre con insumos para T45, plantillas de Inicio y R4.
2. **`.team/HUECOS.md`**: **H109** (`default_menu` declarado y sin lector: la barra lateral es igual para todos; T45 sin handoff ni código), **H110** (`pre_actions` declaradas y sin consumidor; contador y médica aplican `[]`), **H111** (no hay paquete de «desarrollador / ingeniero de sistemas» pese a `IDEA.md` §3), **H112** (no se pueden crear espacios propios ni combinar perfiles: solo los 12 espacios de los 4 paquetes). Resumen: **7 alta / 29 media / 37 baja = 73 abiertos**; 11 afectan la demo (sin cambios). Tapados 26 · Descartados 11.
3. **Aviso en `.team/canal.md`** (19:10, HECHO).

## Evidencia

- `read docs/PERFILES.md` (partes 1 y 2), `.team/investigacion/R1-modulos-por-carrera.md`, `R2-modulos-y-menu.md`, `R3-vistas-espacios-voz.md`, `docs/IDEA.md` §3, `docs/DEMO-GUION.md`, `docs/ARQUITECTURA.md`.
- `read crates/store/data/profiles.json` → 4 perfiles; `trade_modules` y `default_menu` por perfil; `pre_actions` solo en abogado y estudiante.
- `read apps/desktop/src/board/{JudicialModules,AcademicModules,AccountingModules,MedicalModules,TradeModules}.tsx`, `board/{sections,modules,view-layout,ViewScreen}.tsx`, `components/Onboarding.tsx`, `views/{HomeView,home,SummaryScreen}.tsx`, `assistant/{tools,WorkflowsModule}.tsx`, `board/AgentsModule.tsx`.
- `read rules/co/lawyer/terms.json`, `rules/co/judicial-recess.json`, `rules/co/holidays/2026.json`, `crates/store/data/dian-calendar-2026.json`, `apps/desktop/src/data/trade-formulas.json`.
- `grep default_menu` en `*.{ts,tsx,rs}` → **0 coincidencias** (dato declarado y sin lector).
- `grep pre_actions` en `*.{ts,tsx,rs}` → solo `crates/core/src/profile.rs:66` (tipo) y `packages/shared/types/Profile.ts`; ningún consumidor.
- `grep "POST /api/spaces"` → solo `GET /api/spaces` (`crates/api/src/lib.rs:132`); `apply_profile` es la única vía (`routes/mod.rs:106-124`).
- `grep mcp` en `apps/desktop/src` → 0 coincidencias (no hay pantalla para conectar el servidor MCP).
- `shell` → **Permission denied**: no se ejecutó `scripts/check.sh`, ni `git status`, ni `git log`. Nada de este informe está ejecutado salvo lo que se dice por lectura.

## Criterio de aceptación

- [x] Documento para abogado, ingeniero de sistemas, estudiante, contador y médica, con un día de trabajo — §1–§5.1.
- [x] Tres flujos propios por oficio, con pasos concretos y resultado — §1.2, §2.2, §3.2, §4.2, §5.2.
- [x] Pantallas y datos de cada oficio, y qué es genérico y qué específico — §1.3–§5.3 y §7.
- [x] Agentes internos por oficio y qué se vería en la app — §1.4, §2.4, §3.4, §4.4, §5.4.
- [x] Frase de valor por oficio + qué mostrar hoy sin inventar — §1.5, §2.5, §3.5, §4.5, §5.5 y §9.
- [x] `[?]` en lo no verificado (normas, RIPS, estados de la Rama Judicial, notificación nativa).
- [x] Sin código: solo `docs/` y `.team/HUECOS.md` (más aviso y este handoff).
- [x] Aviso en `.team/canal.md`.
- [ ] Comprobar `check.sh` y `git status` — **NO EJECUTADO**: `shell` denegado.

## Ruta de demo

- Pasos verificados: **ninguno** (no se ejecutó la app). · Estado: la ruta sigue **roja en 3, 4, 5 y 6** según `.team/handoffs/T29-qa-demo.md`; este documento no la cambia y no declara verdes esos pasos.
- Los huecos nuevos **no afectan la demo** (severidad media, producto): no hay frase del guion que dependa de `default_menu`, `pre_actions`, del paquete de ingeniero ni de crear espacios.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `docs/ORBIT-POR-OFICIO.md` (cifras de Agentes del paso 6) | «18 tareas, 17 preguntas, 9 agentes» se citan de `T29`/`DEMO-GUION.md`, no de una pasada nueva | QA no se re-ejecutó (sin `shell`) | Repetir la pasada de QA sobre `main` y actualizar si cambia |
| Todo el documento | Verificación **por lectura**, sin ejecutar la app | `shell` denegado en esta sesión | QA de documentación sobre `demo-ok-video` (T46 ya lo pide en su handoff) |
| `.team/HUECOS.md` | Los 4 huecos nuevos llevan severidad y esfuerzo estimados por lectura, sin prueba en ventana Tauri | Mismo motivo | Confirmar H109/H110 en la app real antes de planificarlos |

## Huecos nuevos / actualizados / tapados en esta pasada

- **Nuevos:** H109, H110, H111, H112 (media los cuatro; ninguno afecta la demo).
- **Actualizados:** resumen y línea de prioridad de `.team/HUECOS.md` (H109–H112 entran en «producto sin demo»); cabecera con la pasada R5 e IDs hasta H112.
- **Tapados:** ninguno.
- **Atajos no declarados (H2):** H109 (`default_menu`), H110 (`pre_actions`) y H112 (falta `POST /api/spaces`) son datos o promesas sin marca `HUECO:` ni mención en handoff; H111 sí está declarado como «apartado de agentes» pero no como perfil ausente. Ninguno se puede arreglar dentro de mi área.

## Preguntas abiertas

1. **¿Se construye H109 antes del congelamiento (22:00)?** Esfuerzo M: leer `default_menu` al aplicar el perfil y mapearlo a la barra. No toca la demo, pero es lo que la persona pidió en D64 y lo que el `docs/ORBIT-POR-OFICIO.md` usa como insumo para T45. Si no entra, se dice «próximamente» en el video.
2. **¿El pitch habla de cuatro oficios con paquete y del resto como «próximamente»?** D65 pide abogada + estudiante, con contador y médica «de pasada». Mi §9 está escrito para eso; si el líder quiere prometer «cualquier oficio», hay que tapar H111/H112 primero.
3. **¿Se reintenta T45 con builder-app?** No hay handoff ni código de T45 en `main`; la barra y el «+ Añadir vista» que pide el brief no existen.

## Limpieza

- Procesos detenidos: ninguno (no se lanzó nada).
- Temporales borrados: ninguno (no se crearon).
- `git status` limpio fuera de la tarea: **NO VERIFICADO** (`shell` denegado); los únicos archivos que escribí son `docs/ORBIT-POR-OFICIO.md`, `.team/HUECOS.md`, `.team/canal.md` y este handoff.
