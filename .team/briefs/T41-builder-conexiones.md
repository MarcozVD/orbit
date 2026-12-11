# T41 — Dictar y Hablar son dos botones; el asistente no se corta por límites del proveedor → builder-conexiones (intento 1)

**Rama:** `feat/t41-dictate-talk` desde `origin/main` (tras los merges de D61; mientras tanto sobre `feat/t34-home-agent`) · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 150 min · **Decisión:** D62 · sigue a T37
**Skills:** `impeccable` principal; `gsap`/`genjutsu` para el movimiento (D58).

## 1. Dos botones distintos
Hoy el dictado se trata como si la persona estuviera hablando con el asistente. Separar:
- **Dictar** (ícono de micrófono): el texto aparece en vivo en la caja mientras se habla; **no envía** nada al asistente hasta que la persona pulse Enviar. Es solo transcribir.
- **Hablar** (ícono del asistente): modo conversación. Al pulsarlo aparece el **icono de la IA con el primer componente que dio la persona (Thinking Orbs)**, animado como "cargando/pensando/escuchando/actuando" según el estado, con transición suave entre estados. La persona habla, el asistente escucha, ejecuta y responde. Salir del modo con el mismo botón o Esc.
- Los dos estados no se pisan: si se dicta, el asistente no actúa; si se habla, no se llena la caja de texto.

## 2. El proceso no debe quedarse parado
Síntoma: a veces el chat se pausa tras cierto tiempo porque el proveedor bloquea las peticiones (límite por minuto, 429, corte). Por ejemplo "enséñame mi calendario" y se queda ahí.
- Tras T37 (presupuesto de tokens), añade: cola de peticiones con **espacio entre llamadas** según el límite medido (1000 req y 8000 tokens/min), reintento con espera y **reanudación automática** del mismo pedido sin repetir acciones que escriben.
- Mientras espera, la persona ve un estado claro y animado ("un momento, el servicio va lento…") en el orbe, no un silencio.
- Acciones de solo lectura como mostrar el calendario (`navigate`) **no deben depender del modelo**: si el pedido es claramente "enséñame X" ("calendario", "proyectos", "agentes"…), resuélvelo en local con una regla simple (mismo `navigate`) y deja que el modelo solo explique si hace falta.
- Si hay un segundo proveedor/modelo configurado, falla a él y avisa; si no, propón en el handoff cuál (dato verificado).
- Pruebas: simulacro de 429 continuo → el pedido termina sin acción duplicada; "enséñame mi calendario" con el modelo bloqueado igual navega.

## 3. Transición del cambio de vista del asistente
Coordina con T40 (builder-app): usa su transición común; tú disparas el cambio y el resalte del elemento sin cortes.

## Criterio de aceptación
Capturas/GIF en ventana de escritorio: Dictar, Hablar (orbe animado), bloqueo simulado y reanudación (`.team/capturas/T41-*.png`). `bash scripts/check.sh` verde.
## Entrega
PR + `.team/handoffs/T41-builder-conexiones.md`. QA + P2 después.
