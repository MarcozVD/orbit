# T23 — builder-app — HECHO PARCIAL

**Rama / PR:** feat/t23-section-boards · PR #24 en borrador (apilado sobre feat/t21-style / #21; tras #21 hacer `git merge origin/main`)

## Qué se hizo
- **Navegación (SidebarNav propio):** Hoy, Bandeja (contador), Calendario, Agentes; ESPACIOS (cada espacio se despliega en sus proyectos y «Nuevo…» crea un proyecto con `POST /api/projects`); abajo Configuración, Sobre mí, Cuenta y modo claro/oscuro. Sin «Buscar» (no hace nada aún).
- **Cada sección es un tablero de cajas** con `react-grid-layout` 2.4 (dockview eliminado): sin pestañas, arrastre por el encabezado, tirador de esquina, menú ⋯ con tamaño (S/M/L/ancho completo), maximizar, mover (alternativa de teclado) y quitar. «Añadir módulo» (incluye **Chat** como caja) y «Restablecer» en la barra superior. Distribuciones por defecto: Hoy (Plan, Vence pronto, Agenda, Chat), Bandeja (Bandeja, Detalle), Calendario (Calendario, Vence pronto), espacio/proyecto (Tablero, Vence pronto, Lista, Detalle, filtrados a lo suyo), Agentes (Agentes, Detalle). Guardado en `localStorage` como `orbit.board.<perfil>.<sección>`. < 1024 px: una columna.
- **Chat compartido:** el orbe flotante y la caja Chat usan la misma ejecución (`AssistantProvider` sobre `useAssistantRun`).
- **Configuración:** tema, estado del asistente (`GET /api/assistant/status`, nunca la clave) y «Restablecer tableros». **Sobre mí:** nombre local, oficio con «Cambiar de oficio», espacios/palabras/reglas del perfil. **Cuenta:** «Plan actual: Gratis» y «Cambiar plan» que abre `LANDING_URL` (`VITE_ORBIT_LANDING_URL`); desactivado mientras no haya URL.
## Evidencia
- `bash scripts/check.sh` → verde; 48 pruebas (tableros por defecto sin solapes, añadir/quitar, tamaños y movimientos, persistencia por perfil y sección, datos corruptos, restablecer todo, claves de vista).
- Navegador contra `pnpm demo --ui`: las 6 secciones abren su tablero; en Calendario se añadió Chat y Tablero, se redimensionó y movió por menú, y al volver siguen; menú por teclado; maximizar; proyecto con su tablero filtrado; Cuenta con el botón desactivado; 900 px apila; 0 errores de consola.
- Capturas `.team/capturas/T23-*.png` (Hoy, Calendario con Chat y Kanban, espacio, proyecto, Configuración, Sobre mí, Cuenta; claro y varias en oscuro).
## No hecho / atajos
| Qué | Por qué |
|---|---|
| Panel de planes con la Pricing Section (6247) | llega el viernes 19:00; hoy solo «Plan actual: Gratis» y el botón |
| «Cambiar plan» sin URL | la landing no existe; además abrir el navegador desde Tauri necesita el plugin opener (dependencia + permiso) |
| Configuración sin avisos de escritorio ni horas de silencio | la API no los expone (T22/T13) |
| Distribución por defecto de Calendario con Chat y Kanban al lado | solo se añaden a mano; ajustar si se quiere por defecto |
| Contraste AA y pruebas en la ventana Tauri | no medidos / no ejecutados |
| Animación 1075 de la barra y formulario 5689 de T20 | cupo del viernes 19:00 |

## Temblor del tablero (bucle de barras de scroll) — corregido en la causa

- **Causa probable:** contenedores `overflow-auto` (tablero y cada caja): al salir una barra cambia el ancho útil, el contenido se recoloca y aparece o desaparece la otra (visto a 100 %, con ambas barras). Además el tablero restaba el relleno dos veces al ancho que ya mide `react-grid-layout`.
- **Arreglo:** clase `.orbit-scroll` (`index.css`): `overflow-x: hidden; overflow-y: auto; scrollbar-gutter: stable both-edges`, hijos con `min-width: 0`; la usan el tablero y cada caja (`SectionBoard.tsx`). El Kanban ya hace su propio scroll horizontal por dentro. Ancho de la rejilla = ancho medido (`width`, no `width - 24`).
- **Prueba:** `apps/desktop/test/scroll.test.mjs` (guarda la regla y su uso). Verificación en navegador: Chromium con barras clásicas (`ignoreDefaultArgs: ["--hide-scrollbars"]`) y API simulada; barrido de 900–1920 px de ancho × 700/800/1080 de alto en Hoy y Calendario, midiendo cada cuadro durante 400 ms: 0 tamaños oscilantes, 0 con ambas barras; 1280×800 y 1920×1080 estables 3 s. Capturas `T23-temblor-antes-*` y `T23-temblor-despues-*` (.team/capturas).
- **No reproducido antes del arreglo:** en Chromium de pruebas no logré ver la oscilación ni "antes" ni "después" (0 en ambos); el arreglo sigue la causa descrita por la persona, no una oscilación medida. **NO EJECUTADO:** ventana Tauri real (el puerto 1420 lo ocupa el vite de otra copia del repo); falta que la persona lo confirme en su ventana.
