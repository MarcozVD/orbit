# T4b — builder-app — HECHO

**Tiempo usado:** ~150 de 180 min · **Rama / commit:** feat/t4b-app (último: merge de origin/main + origin/feat/t2-core, ver `git log`)

## Qué se hizo
- `apps/desktop` usa `@orbit/ui` y muestra la app completa contra la API real: Hoy, Bandeja, Kanban (`@dnd-kit`, mover = `POST /move`, optimista con reversa), Lista, Calendario (`@fullcalendar`), "Avance de <procesos>" (proyectos con progreso), y un Kanban por cada espacio del perfil (abogado: Procesos, Poderdantes, Audiencias).
- Cliente tipado `apps/desktop/src/api/` (config Tauri `api_config` o `VITE_ORBIT_API/TOKEN`), proveedor de datos con refresco (15 s y al enfocar), selector de perfil en el pie del sidebar (aplica perfil y cambia vocabulario/espacios sin reiniciar; "Próximamente" para no disponibles).
- Crear/editar ítem (hoja lateral) y "Ver cálculo" con el `Calculation` real. Estados vacío/carga/error en todas las vistas.
- `@orbit/ui`: eliminados los tipos locales de T4a (usa `@orbit/shared`); Sidebar guiado por perfil; `Select`/`Textarea`; toasts de error; AssistantBar con estado "sin modelo".
- Ventana sin barra nativa (`decorations:false`, barra propia, permisos de ventana en capabilities).
## Evidencia
- `bash scripts/check.sh` → verde (tras fusionar main y T2).
- `pnpm demo --ui` + Playwright 1280×800: arrastrar tarjeta Pendiente→En curso persistió (API `in_progress`, tras recarga sigue en "En curso"); crear ítem persistió; cambio abogado→estudiante cambió nav a Materias/Entregas/Personal y "Avance de materias"; 0 errores de consola.
- `pnpm --filter desktop test` → 9 pruebas (cliente, fechas, vocabulario, tablero, Hoy).
- Capturas 1920×1080 (y 1280): `.team/capturas/T4b-{hoy,bandeja,procesos,poderdantes,audiencias,kanban,lista,calendario,proyectos}.png`.
## Criterio de aceptación
- [x] Ítems del seed en Hoy, Kanban, Lista, Calendario; mover persiste — evidencia arriba
- [x] Cambio de perfil cambia vocabulario/espacios — evidencia arriba
- [x] check.sh verde
- [x] Capturas
- [ ] Ventana Tauri sin barra nativa — NO EJECUTADO: no se lanzó `tauri dev` (compilación pesada); solo configuración y barra probadas por tipos. Si falla en Windows, quitar `decorations:false`.
## Ruta de demo
- Pasos 2–5 (parte de UI) verificados en navegador contra API real; estado verde salvo lo no ejecutado.
## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `src/api/types.ts` | `CreateProject` con campos mínimos (nombre, espacio) | CONTRATOS §3 no lista sus campos | integrador fija el contrato |
| `src/lib/today.ts` | Estado de bloque sugerido/aceptado/descartado = backlog/todo/cancelled | §11 no dice cómo se guarda una propuesta | contrato |
| Sidebar | Asistente, Conexiones, Agentes, Notificaciones muestran "Próximamente" | fuera de T4b | tareas T5+ |
| Hoy | Sin nombre en el saludo; `norm` vacío en tarjetas (no está en la lista) | API sin usuario; norma sale al abrir "Ver cálculo" | endpoint de usuario |
| Bandeja | Solo ítems en `backlog`; falta bandeja Preguntas (§12) | `Question` no está en tipos generados | T de agentes |
| Pre-acciones del perfil | No se pintan como botones | requieren asistente (conversational) | T5/T6 |
## Preguntas abiertas
- ¿Cómo se guarda un bloque propuesto (status)? ¿Campos de `CreateProject`?
- Capturas hechas con datos del seed (ficticios, no hay nada simulado en la UI).
## Limpieza
- Servidores de demo detenidos; ítem de prueba borrado y ítem movido restaurado; `.env.local` lo borra el CLI al salir.
