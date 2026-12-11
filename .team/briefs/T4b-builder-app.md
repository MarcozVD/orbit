# T4b — La app real: shell + todas las vistas conectadas a la API → builder-app (intento 1)

**Timebox:** 180 min
**Rama:** feat/t4b-app · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t4b-app` (ya creado desde `origin/feat/t1-base` con `origin/feat/t4-ui` fusionado: tienes el esqueleto de la app y tu `@orbit/ui`)
**Objetivo:** `apps/desktop` usa `@orbit/ui` y muestra la app completa (no un playground): Hoy, Bandeja, Kanban, Lista, Calendario, Proyectos y las vistas del vocabulario del perfil (abogado: Procesos, Poderdantes, Audiencias), leyendo y escribiendo por la API local de `CONTRATOS.md` §3. **Prioridad del usuario (D28): primero la app completa y usable, el video después.**
**Paso de demo que habilita:** 2–5

## ENTRADAS
- `.team/CONTRATOS.md` §1, §2, §3, §8 · tipos generados en `packages/shared/types` (úsalos; elimina los tipos locales con HUECO de T4a, L2.3) · `docs/IDEA.md` §8–§10 · `.team/DECISIONES.md` D17, D20 (ventana sin barra nativa), D24 · `LINEAMIENTOS.md` L8, H3, H10
- builder-nucleo hace la API en paralelo (T2, `feat/t2-core`): base `http://127.0.0.1:8765`, cabecera `X-Orbit-Token`; en Tauri el comando `api_config` → `{ base_url, token }`; en navegador `VITE_ORBIT_API` / `VITE_ORBIT_TOKEN` desde `apps/desktop/.env.local`. Escribe un cliente en `apps/desktop/src/api/` contra ese contrato. Hasta que T2 exista, prueba con `git fetch && git merge origin/feat/t2-core` cuando tenga commits, o con estados de "sin conexión" (no metas datos falsos en la app; los fixtures viven solo en el playground).
- builder-conexiones hace el asistente (T5) en `apps/desktop/src/assistant` y exporta `useAssistantRun`: deja la `AssistantBar` lista para conectarlo (no lo implementes tú).

## Hacer
1. `apps/desktop` importa `@orbit/ui` (workspace). Ruteo simple entre vistas (sin dependencias nuevas si alcanza con estado; si necesitas router, `ESCALA`).
2. Ventana Tauri sin barra nativa con marco redondeado propio, zona de arrastre y botones cerrar/minimizar/maximizar (D20). Si da problemas en Windows, barra nativa y lo dices en el handoff.
3. Vistas sobre el mismo modelo de ítems: **Hoy** (de T4a, con datos reales), **Bandeja**, **Kanban** (`@dnd-kit`, mover = `POST /api/items/:id/move`), **Lista**, **Calendario** (`@fullcalendar/*`), **Proyectos** (con avance). El vocabulario y los espacios salen del perfil activo (§8), no de constantes.
4. Crear/editar ítem desde la interfaz (formulario simple) y "Ver cálculo" usando el `Calculation` real de la API.
5. Selector de perfil en el pie del sidebar (cambia sin reiniciar; `liquid-gooey` en el selector de vista/perfil si encaja, D17).
6. Estados vacío/carga/error en cada vista (L8.1); sin desbordes a 1280 y 1920 (L8.4).
7. Pruebas de componentes/clientes donde aporten (L5.2); `bash scripts/check.sh` verde.
8. Capturas 1920×1080 de cada vista en claro en `C:/Users/mvale/Documents/orbit/.team/capturas/T4b-<vista>.png`.
9. Commits (inglés, `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`), `git push -u origin feat/t4b-app`, `gh pr create --base main`. **No hagas merge.** Handoff `.team/handoffs/T4b-builder-app.md`.

## NO hacer
- Backend (Rust), asistente/LLM, Telegram, onboarding conversacional (llega en T6). Datos falsos dentro de la app.

## Criterio de aceptación
- [ ] Con T2: `pnpm demo --ui` muestra los ítems del seed en Hoy, Kanban, Lista y Calendario; mover en Kanban persiste tras recargar
- [ ] Cambio de perfil abogado ↔ estudiante cambia vocabulario y espacios sin reiniciar
- [ ] `bash scripts/check.sh` verde
- [ ] Capturas de cada vista

## Atajos permitidos
- Si T2 no ha llegado al cerrar el timebox: entrega con la UI conectada al contrato y estados "sin conexión", y dilo.
