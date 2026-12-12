# T42 · Plan acordado con la persona (grilling, 2026-12-11 ~14:20)

Rama `feat/t42-refactor-app` · worktree `orbit-wt/t4b-app` · límite: **hoy 23:59**. Fuente: `T42-prompt-persona-app.md`.
Skills: `impeccable` (sistema + auditoría), `gsap`, `genjutsu` (movimiento). Componentes: shadcn (Base UI) + 21st.dev + libraries.dev/beam.

## Decisiones (Q = pregunta de la sesión)
| Q | Decisión |
|---|---|
| 1 | Paleta Mono (#F2F2F2 #8A8A8A #262626 #060606). UI en grises; color solo con significado (vencido/urgente/listo) y puntos de espacio apagados, afinados por tema (arregla azules oscuros en claro). |
| 2 | Neumorfismo sutil: relieve leve en tarjetas de dato, botones, campos. Fondo plano que se funde con los componentes (como R-app-objetivo). |
| 3 | Fuera barra superior actual (atrás/adelante/casa/buscar/Ctrl K). Una franja: [plegar sidebar] · nombre de vista … [asistente] [campana] [min/max/cerrar]. Vacío = arrastre de ventana. |
| 4 | Buscar = ítem discreto del sidebar (como referencia). |
| 5 | Sidebar shadcn `collapsible="icon"`: selector de perfil arriba (cambia menú, T45), vistas del perfil + "Añadir vista", grupo Espacios con cuadradito de color, pie usuario/cuenta + Ajustes. Plegado = iconos + tooltip. |
| 6 | Asistente = panel lateral derecho integrado (misma superficie), chat + voz + propuestas a confirmar. Fuera botón flotante y textbox de esquina. |
| 7 | Campana abre desplegable con mismo estilo, avisos en filas compactas, aprobar/responder ahí, "Ver todo" → Bandeja. |
| 8 | Acciones del asistente se ven: transición a la vista → scroll al sitio → elemento entra/sale animado + resaltado (1–2 s, clic para saltar). Sin fecha: queda en Tu día "sin fecha" + sugerencia de fecha en el panel, sin abrir calendario. |
| 9 | Crear flujo: inicio con 3 ejemplos + "Describe tu flujo"; la IA arma borrador en pasos visuales; editor disparador → condición → acción. |
| 10 | "Planes" = Cuenta → Planes con Pricing Section 21st (6247), datos actuales. |
| 11 | Inicio tipo R dashboard: 4 tarjetas de dato, gráfica hechos vs por vencer (shadcn Chart; **`recharts` aprobada por la persona**), tabla Recientes, tarjetas de proyectos/espacios. |
| 12 | Agentes: columnas de igual alto, 5 primeros + "Ver todos (n)", scroll interno. |
| 13 | Contact Card 21st (5689) → "Sobre mí". |
| 14 | Una rama, 3 bloques de commits: sistema → armazón → vistas. Capturas al cerrar cada bloque. |
| 15 | Oscuro por defecto (#060606 fondo, #262626 superficies). Claro en Ajustes. |
| 16 | Thinking Orb se queda, en grises y pequeño, dentro del panel del asistente. |
| 17 | Botón "Asistente" (chispa) junto a la campana; panel cerrado al inicio; voz dentro; sin ayudas de teclado visibles. |
| 18 | Pie del sidebar: tarjeta útil "Próximo vencimiento: X en N días". |
| 19 | Varias acciones del asistente: primera completa, resto en cascada rápida. |

Transversal: skeletons en toda carga; aparición al hacer scroll; transiciones en todo (reduced-motion respetado); mismos datos y funciones (DEMO 2–6).

## Añadido 2 (12-11 tarde, persona: "ok a todo")
- **Q20** El bloque Chat de Hoy es el asistente en línea (caja, voz, respuestas), misma conversación que el panel; en Hoy no abre el panel.
- **Q21** Inicio gira alrededor de la caja del asistente: caja grande arriba con saludo y plantillas por oficio; respuesta y pasos debajo de la caja (misma conversación del panel); KPI, gráfica, Recientes y proyectos debajo.
- Visual sin consulta (mío): Agenda centrada, Mes con el mismo marco que Agenda; Sobre mí sin marcas «+»; Configuración compacta sin huecos.

## Añadido 3 (T50, 2026-12-11 18:20)

Respuestas de la persona a Q22–Q31: "q23 implementa las 2 y yo elijo cuál es mejor después de verlas; q25 sí así, también mira la lógica entre que se escribe, habla y el micro, a veces se bloquean cuando se usan entre sí; q26 como se va a eliminar la parte de chat en Hoy, que en ese apartado vaya el detalle y que el semáforo salga abajo del plan de día; q30 y también zoom de la app; resto ok".

- Q22 conversación se conserva por perfil; botón «Borrar historial de este perfil» con confirmación.
- Q23 dos variantes conmutables en Inicio: (a) la respuesta abre el panel lateral; (b) tarjeta flotante de alto fijo bajo la caja. La persona elige tras verlas.
- Q24 Inicio: caja (2/3) + 5 tarjetas a la derecha; debajo Hechos, Vencimientos, Recientes; proyectos al final.
- Q25 modo Hablar sin caja: orbe + subtítulos, Detener / Escribir; TTS local. Revisar bloqueos entre escribir, dictar y hablar.
- Q26 Hoy: el bloque Chat se quita; en su sitio va Detalle; el semáforo va debajo del plan del día; clic en tarea no salta abajo.
- Q27 Nuevo espacio (nombre, icono, tipo Kanban/Lista) como Borrador etiquetado hasta el contrato.
- Q28 vistas Tabla y Cronograma en «Añadir vista»; sugeridas por oficio.
- Q29 aviso «también con el asistente» + brillo; 1 vez por tipo y sesión, ≥10 min entre avisos, «No volver a mostrar».
- Q30 Apariencia: tema claro/oscuro/sistema, acento (6), tipografía, tamaño de texto y zoom de la app; Configuración a todo el ancho.
- Q31 Sobre mí y Cuenta con cabecera de perfil y dos columnas.
- Sin preguntar: Chat fuera de Hoy, modal de flujo centrado con desenfoque, sin destello de bordes al cambiar tema, Tab/Enter con foco visible, Borrar en el detalle.
- 12-11 · Q23 decidida por la persona tras probar: la respuesta se ve en el **panel lateral**; se retira la tarjeta bajo la caja. Pedido extra: con el asistente abierto, Detalle baja debajo de las 3 columnas a lo ancho; máximo 5 tarjetas por columna.
