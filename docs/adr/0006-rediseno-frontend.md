# ADR 0006 — Rediseño del frontend: barra, vistas con tema e Inicio

- **Decisión:** D56 (11 dic 2026, 04:50), con D58 (skills) y D59 (referencia)
- **Estado:** vigente; ejecutada en T32–T35 y continuada en T40/T42

## Contexto
La persona no estaba conforme con el frontend anterior (barra de «Calendario · Añadir módulo», tableros de cajas, arrastrar libre). Dejó referencias en `.team/referencias/`: barra tipo Spotify, dashboard sólido y una vista tipo Notion.

## Decisión
1. **Barra superior tipo Spotify** con minimizar/maximizar/cerrar, atrás/adelante, inicio, búsqueda y avisos; sin foto de perfil.
2. Diseño **sólido y maduro**, sin módulos como notas ni ventanas; esquinas 8/6 px.
3. **Cada vista con un tema único**; los módulos se añaden en huecos de tamaño predeterminado. **Adiós arrastrar/redimensionar libre.**
4. **Hoy → Inicio**: el asistente al centro, saludo con contexto, hablar o escribir; al pedir algo cambia de vista, se minimiza al orbe y actúa a la vista.
5. **Agentes** por feed, proyecto y agente, con Kanban y solo las últimas hechas + historial.
6. **Bandeja → Flujos**: grafo de nodos; aprobaciones en ventana emergente.
7. Calendario con el componente **Calendar de shadcn**.
8. Configuración/Sobre mí aprovechan el ancho.
9. Barras de desplazamiento propias; menú contextual propio.
10. Voz con **transcripción en vivo**.
11. Lenguaje para no programadores en agentes, MCP y flujos.

## Consecuencia
- Se retiraron el arrastrar/redimensionar libre y las pestañas; desaparecen los huecos H31, H36 y H59.
- Entraron GSAP (licencia GreenSock «No Charge», D60), shadcn Calendar y la barra superior propia.
- El asistente vive en Inicio; el orbe conserva la línea de tiempo.
- El refactor completo posterior es T42 (D63), no una vuelta atrás.

## Enlaces
`.team/DECISIONES.md` D56, D58, D59, D60, D61 · `.team/DEMO.md` · `docs/ARQUITECTURA.md`
