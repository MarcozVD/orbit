# T19 — builder-app — HECHO

**Tiempo usado:** ~120 de 180 min · **Rama / commit:** feat/t19-board (sale de feat/t18-notify; al entrar T18 hacer `git merge origin/main`)

## Qué se hizo
- **Un solo tablero** con `dockview-react` 8.11: arrastrar módulos para dividir/apilar, separadores, pestañas, cerrar. Tema propio `dockview-theme-orbit` con variables CSS (claro/oscuro).
- **Módulos** (reutilizan las vistas y la capa de datos de T4b): Vence pronto (con «Ver cálculo»), Plan del día, Agenda, Kanban por espacio (arrastrar sigue guardando), Lista, Calendario (mes/semana), Bandeja, Avance de <procesos>, Detalle (ficha editable inline) y Calculadora de términos (`POST /api/deadlines/calculate`).
- **Selección compartida:** elegir en Kanban, Lista, Calendario o Vence pronto abre Detalle y marca el elemento en los demás (borde de acento / fila / contorno en el calendario).
- **Riel de 48 px:** tablero, «+ módulo» (catálogo), «Restablecer tablero», modo claro/oscuro y perfil. Barra del asistente fija abajo. Sin apartados; borradas la Sidebar, TodayScreen/Header, el playground y las vistas «próximamente».
- **Tableros por perfil guardados** en `localStorage` (`orbit.board.<perfil>`, `toJSON`/`fromJSON`), con tableros de inicio: Abogado = Vence pronto + Plan + Agenda arriba, Procesos + Detalle abajo; Estudiante = Entregas + Calendario + Plan.
- **Accesibilidad:** menú «⋯» en cada grupo (dividir, mover a la derecha / debajo / a pestaña de otro módulo, cerrar) como alternativa a arrastrar; foco visible; < 1024 px los módulos pasan a pestañas y al ensanchar se restaura la distribución.
- **Estilo sólido:** radios 3 px (módulos) y 2 px (controles); badges y chips sin forma de píldora; sin sombras, vidrio ni degradados; texto base 14 px. Quité `border-beam`, `liquid-gooey`, `thinking-orbs`, `gsap`, `@radix-ui/react-switch` de `@orbit/ui`.
- Notificaciones (T18): usan los módulos abiertos como «lo que la persona ve»; márgenes ajustados al riel y a la barra del asistente.
- Corregido: al cambiar de perfil el tablero se armaba con los espacios del perfil anterior; ahora espera a los del nuevo.
## Evidencia
- `bash scripts/check.sh` → verde (lint ESLint incluido). `pnpm --filter desktop test` → 23 pruebas (tableros de inicio, guardar/restaurar, JSON corrupto, ids únicos, claves de vista, catálogo, notificaciones…).
- Navegador contra `pnpm demo --ui` (API real), Playwright 1280×800: Kanban→clic en tarjeta→Detalle muestra «Revisar expediente…» y el Calendario marca 1 evento seleccionado; «+ módulo» añade Calendario; recarga conserva las 6 pestañas; menú «mover» funciona; arrastrar en Kanban persiste (`in_progress` en la API); abogado→estudiante carga su tablero (Entregas | Calendario | Plan) y volver al abogado restaura el suyo; «Restablecer» vuelve al de inicio; 900 px → 1 grupo, 1280 → 5 grupos otra vez; 0 errores de consola; auditoría de radios: solo avatares y puntos superan 3 px.
- Capturas: `.team/capturas/T19-{abogado,estudiante}-{claro,oscuro}-{1280,1920}.png`, `T19-kanban-calendario.png`, `T19-estrecho-900.png`.
## Criterio de aceptación
- [x] Dividir Kanban y Calendario por menú; recargar restaura; perfil carga el suyo
- [x] Elegir en Kanban abre Detalle y marca en Calendario
- [x] Lo de T4b sigue funcionando (crear, mover y persistir, perfil, calendario, cálculo)
- [x] Radios ≤ 3 px, sin sombras/vidrio/degradados en la app
- [x] Pruebas y check.sh verdes · capturas hechas
- [ ] Arrastrar con el ratón un módulo al borde de otro — NO EJECUTADO: lo cubre dockview y no lo automaticé; sí probé el equivalente por menú.
- [ ] Revisión con la skill `impeccable` — NO EJECUTADO: no tengo esa skill en este entorno.
- [ ] Ventana Tauri con el nuevo tablero — NO EJECUTADO (se vio en navegador); la barra de título y los permisos son los de T18.
## Ruta de demo
- Pasos 2–6 (parte de interfaz) verificados en navegador con datos del seed; verde salvo lo no ejecutado.
## Atajos tomados
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `board/modules.tsx` Calculadora | calendario fijo `co-judicial`; reglas listadas por id (`rule_ids` del perfil) | no hay endpoint para listar reglas con nombre | endpoint de reglas |
| Bandeja / Plan | siguen las decisiones de T4b (backlog = bandeja; backlog/todo/cancelled = sugerido/aceptado/descartado) | contrato sin definir | contrato |
| Narrow (<1024) | las pestañas se arman fusionando grupos de dockview | `<1024` no tiene diseño propio | diseño de móvil |
| `ui/src/types.ts` | `TodayData`/`ScreenState` quedan sin uso | evitar tocar más de lo pedido | borrar |
## Preguntas abiertas
- Agentes, Asistente y Avisos: no se muestran hasta que entren T8, T5 y T13 (T19b), como pide el brief.
- Sileo muestra un aviso a la vez por posición (ver T18).
## Limpieza
- `demo --ui`, vite y navegadores de prueba detenidos; `.env.local` borrado.
