# Equipo de agentes para la hackatón

Siete agentes pensados para 24 horas y para la rúbrica del evento. La meta es una: **que lo que sale en el video funcione de verdad y el repositorio lo respalde**. Y una regla que lo sostiene: **ningún atajo es invisible**. Todo lo que se deja pendiente queda anotado para después.

Este mismo equipo es parte de la demo: Orbit lee su carpeta `.team/` con el **puente de archivos** y muestra en su kanban cómo avanzó la construcción (dogfooding). Por eso todo lo que el equipo escribe en `.team/` va al repositorio.

```
                          ┌───────────────────────┐
            usuario ────► │         LÍDER         │ ◄── no programa
             (Telegram)   │ guion primero ·       │
                          │ recorta · decide      │
                          └───────────┬───────────┘
                                      │ brief con timebox
                   ┌──────────────────┼──────────────────┐
                   ▼                  ▼                  ▼
            BUILDER NÚCLEO      BUILDER APP       BUILDER CONEXIONES
            Rust: datos,        React: Hoy,       asistente (LLM, voz),
            eventos, reglas,    vistas, perfiles, Google Calendar, ICS,
            API, MCP, puente    onboarding        ntfy / Telegram
                   │                  │                  │
                   └────────┬─────────┴─────────┬────────┘
                            ▼                   ▼
                       QA DE DEMO ──────► INTEGRADOR
                   prueba, seguridad,    contratos, merge,
                   ruta del video        build siempre verde
                            │                   │
                            └─────────┬─────────┘
                                      ▼
                            ANOTADOR DE HUECOS
                  registra atajos y pendientes; al cierre escribe
                  README, guion, AGENTES.md y limitaciones
```

## Los 7 agentes

| # | Agente | Qué hace |
|---|---|---|
| 1 | **Líder** | Escribe el guion del video y el plan, recorta, asigna y decide. Habla con el usuario. No programa |
| 2 | **Integrador** | Esqueleto Tauri + Rust, contratos y tipos generados, merges a `main`, build y scripts de demo |
| 3 | **Builder núcleo** | Rust: SQLite, eventos, motor de vencimientos con pruebas, API local, MCP, puente de archivos, feed ICS, notificaciones |
| 4 | **Builder app** | React + TypeScript: onboarding, perfiles, Hoy, kanban, lista, calendario, proyectos, apartado de agentes, pre-acciones |
| 5 | **Builder conexiones** | Asistente (LLM + Whisper), Google Calendar en dos vías, avisos proactivos, aprobaciones y preguntas de agentes al celular (ntfy o Telegram) |
| 6 | **QA de demo** | Prueba cada entrega, revisa seguridad, mantiene la ruta del video en verde y verifica el repo como lo haría el jurado |
| 7 | **Anotador de huecos** | Registra todo lo pendiente; al cierre escribe README, guion, `docs/AGENTES.md` y limitaciones |

No hay investigador fijo: cada builder investiga lo de su tarea y el líder puede lanzar consultas puntuales.

## Cómo fluye una tarea

```
líder → builder (rama t<n>) → QA de demo → integrador (merge) → anotador de huecos
           ▲            │
           └── 1 vuelta ┘
```

Si el integrador tarda más de lo fijado en `LINEAMIENTOS.md`, el builder puede hacer merge él mismo **solo** con QA aprobado y `scripts/check.sh` en verde. Así el integrador no se vuelve cuello de botella.

## Elegir modelos

Los modelos los eliges tú en la tabla **Agentes** de `LINEAMIENTOS.md`.

| Agente | Qué necesita | Gasto |
|---|---|---|
| Líder | El mejor razonamiento y contexto largo | Medio |
| Integrador | Buen modelo de código, cuidadoso con git, Cargo y Tauri | Medio |
| Builders | El mejor modelo de código que puedas pagar; el de núcleo, fuerte en Rust | **Alto** |
| QA de demo | Código rápido y **de otra familia que los builders** | Medio |
| Anotador de huecos | Rápido y barato; buena lectura y redacción | Bajo |

El límite real suele ser la cuota: define el relevo de cada agente antes de empezar.

## Estructura

```
LINEAMIENTOS.md          ← producto, comandos, agentes y modelos, permisos, reglas
agentes/
  lider.md · integrador.md · builder.md (3 instancias) · qa-demo.md · huecos.md
.team/
  PROTOCOLO.md           ← brief, handoff, canal, flujo, huecos
  PLAN.md                ← tareas, puntos de control, tareas previas, reanudación
  DEMO.md                ← guion del video con verificación por paso
  CONTRATOS.md           ← tipos, eventos, API, MCP, puente, reglas
  HUECOS.md · DECISIONES.md · CONOCIDOS.md · canal.md · log.md
  briefs/ · handoffs/ · backups/ (fuera de git) · scripts/
docs/IDEA.md             ← el producto
docs/PERFILES.md         ← catálogo de perfiles por profesión (módulos, reglas, widgets)
```

## Antes de arrancar

1. Copia `LINEAMIENTOS.md`, `agentes/`, `.team/` y `docs/IDEA.md` al repo.
2. En `LINEAMIENTOS.md`: modelos y relevos, horas de control, idioma, permisos de push.
3. Haz las tareas previas de `.team/PLAN.md` (preguntas a la organización, prueba del puente o MCP, casos de términos validados, credenciales de Google, ntfy o Telegram).
4. Si quieres avisos por Telegram al usuario, usa la configuración de Hermes de tu `comunicador.md` original (perfil `equipo`, `avisar.sh`): el líder llama al script.
5. `.team/backups/` va en `.gitignore`; **el resto de `.team/` se sube**.
6. Traduce la cabecera de cada agente a tu harness y copia el cuerpo tal cual. Para los builders, un archivo por instancia con la línea **Área** cambiada.

| Concepto | OpenCode | Claude Code | Otro |
|---|---|---|---|
| Prompt | `.opencode/agents/*.md` | `.claude/agents/*.md` | system prompt |
| Puede escribir en | `permissions` → `edit` | `tools` + hooks | lista blanca |
| Herramientas | `permissions` | `tools:` | — |
| Delegar | `subagent` | `Agent`/Task | API |
| Modelo | `model:` | `model:` | — |

## Las reglas que lo hacen funcionar

1. **El guion manda.** Solo se construye lo que sale en el video; lo demás es roadmap.
2. **Nada simulado en el video.** Lo simulado solo sirve para desarrollar, y se etiqueta.
3. **Contratos primero.** Tipos, eventos y API fijados antes de que los builders vayan en paralelo; tipos generados desde Rust.
4. **El líder no programa** y es el único que recorta alcance.
5. **Nadie se califica a sí mismo.** QA es de otra familia de modelo.
6. **Atajos honestos.** Se marcan `HUECO:` y quedan registrados.
7. **La seguridad no se recorta.**
8. **Puntos de control con plan B** (horas 0, 6 y 12).
9. **Todo queda escrito en `.team/`.** Es memoria del equipo, evidencia para el jurado y datos para el dogfooding.
