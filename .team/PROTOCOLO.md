# Protocolo del equipo (hackatón)

Todo queda escrito en `.team/`; nada vive solo en una conversación. Así cualquier agente, o un relevo, puede retomar.

---

## §1. Brief (líder → agente)

`.team/briefs/T<n>-<agente>.md`. Corto pero autocontenido: el agente no ve la conversación del líder.

```markdown
# T<n> — <título> → <agente> (intento <k>)

**Timebox:** <minutos>
**Rama:** t<n>-<tema>
**Objetivo:** <qué tiene que quedar funcionando>
**Paso de demo que habilita o arregla:** <n…>

## ENTRADAS
- docs/IDEA.md §<n> · .team/CONTRATOS.md §<n>
- <handoffs y archivos con ruta>

## Hacer
1. …

## NO hacer / fuera de alcance
- …

## Criterio de aceptación
- [ ] <comprobable con un comando o una observación concreta>
- [ ] Pasos de demo <n…> siguen en verde

## Atajos permitidos
- <qué se puede simular o dejar como HUECO; si no se dice, solo lo marcado [H]>
```

---

## §2. Severidades

| Severidad | Significado | Efecto |
|---|---|---|
| `BLOQUEANTE` | Rompe la demo, incumple el criterio, riesgo de seguridad, regla [O] o [H] sin registrar | Impide `APROBADO` |
| `IMPORTANTE` | Bug o deuda real que no toca la demo | Va a `HUECOS.md` |
| `SUGERENCIA` | Mejora opcional | Va a `HUECOS.md` |

Pregunta para decidir: **¿lo vería el jurado o expone al usuario?**

---

## §3. Canal (`.team/canal.md`)

```
### <hh:mm> · T<n> · <de> → <para> · <TIPO>
<cuerpo, con hallazgos numerados si aplica>
```

| Tipo | De → para | Límite |
|---|---|---|
| `FALLO` / `CORREGIDO` | QA ↔ builder | 1 vuelta |
| `CONTRATO` | builder → integrador | pide un tipo, evento o endpoint nuevo o cambiado |
| `HUECO` | cualquiera → huecos | una línea |
| `ESCALA` | cualquiera → líder | cuando algo no se puede resolver en el canal |

El líder lee los `ESCALA` y los handoffs; el canal completo solo si algo se bloqueó.

---

## §4. Flujo

| Caso | Secuencia |
|---|---|
| **Antes de la hackatón** | tareas previas de `PLAN.md` (preguntas a la organización, prueba del puente o MCP, casos de términos validados, credenciales) |
| **Arranque** | líder escribe `DEMO.md` (guion del video) y `PLAN.md` → integrador: esqueleto Tauri + Rust compilando, `CONTRATOS.md`, tipos generados, `scripts/check.sh`, seed → builders en paralelo |
| **Tarea normal** | builder (rama) → QA de demo → integrador (merge) → huecos (en paralelo). Si el integrador no responde en el tiempo fijado, el builder hace merge con QA aprobado y `check` verde |
| **Checkpoint** (lo marca el plan) | integrador (build fresco de `main`) → QA (ruta de demo completa) → integrador (tag `demo-ok-<n>`) → huecos (resumen del bloque) |
| **Congelamiento** | solo tareas que arreglan la demo; huecos hace el informe de cierre |
| **Puntos de control** (horas 6 y 12) | líder verifica lo que pide `PLAN.md`; si falla, aplica el plan B escrito allí sin deliberar |
| **Fase de cierre** | huecos escribe README, `docs/DEMO-GUION.md`, `docs/AGENTES.md` y limitaciones → QA verifica el repo como el jurado (clon limpio, README al pie de la letra) → se graba el video sobre `demo-ok-video` |

| Resultado | Siguiente paso |
|---|---|
| QA `APROBADO` | integrador hace merge |
| QA `RECHAZADO` tras 1 vuelta | líder decide (§5) |
| Merge rompe el build o la demo | integrador revierte el merge y avisa con `ESCALA` |
| `BLOQUEADO` / `TIMEBOX` | líder decide (§5) |
| `CONTRATO` pedido | integrador propone; líder aprueba si afecta a más de un área |

---

## §5. Decisión del líder

En este orden de preferencia:

1. **Aceptar con hueco**, si no toca la demo ni la seguridad.
2. **Reintento** (máximo 2 intentos por tarea), si el arreglo es claro y cabe.
3. **Recortar** a lo que sí funciona.
4. **Cambiar de enfoque**: simular (etiquetado), plan B o mover al roadmap.
5. **Preguntar al usuario**, si cambia lo que se promete en el pitch.

Todo lo que no sea la opción 2 va a `DECISIONES.md`.

---

## §6. Handoff (agente → líder)

`.team/handoffs/T<n>-<agente>.md`

```markdown
# T<n> — <agente> — <APROBADO | RECHAZADO | HECHO | BLOQUEADO | TIMEBOX>

**Tiempo usado:** <min> de <timebox> · **Rama / commit:** <…>

## Qué se hizo
## Evidencia
- `<comando>` → <resultado>
## Criterio de aceptación
- [x] … — evidencia
- [ ] … — NO EJECUTADO: <motivo>
## Ruta de demo
- Pasos verificados: <n…> · Estado: <verde | rojo en n>
## Atajos tomados (obligatorio; "ninguno" si no hay)
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
## Preguntas abiertas
## Limpieza
- Procesos detenidos · temporales borrados · `git status` limpio fuera de la tarea
```

---

## §7. Guion del video (`.team/DEMO.md`)

Cada paso del video con: tiempo, qué se ve en pantalla, narración, cómo se verifica y estado. El líder define los pasos; QA actualiza el estado. Un paso solo está en verde si funciona **sin nada simulado** (H4).

---

## §8. Huecos (`.team/HUECOS.md`)

```
### H<n> · <título corto>
- **Tipo:** mock | hardcode | atajo | bug-conocido | falta-prueba | seguridad | ux | rendimiento | deuda | mejora | idea
- **Severidad:** alta | media | baja      **¿Afecta la demo?:** sí | no
- **Dónde:** `ruta:línea` (marca HUECO: sí/no) · T<n>
- **Qué falta:** …
- **Cómo taparlo:** …
- **Esfuerzo:** S (<1 h) | M (1-4 h) | L (>4 h)
- **Origen:** handoff de <agente> | marca en código | canal | decisión D<n>
- **Estado:** abierto | en curso (T<m>) | tapado (T<m>, commit) | descartado (D<n>)
```

---

## §9. Respaldos

Antes de un relevo, una pausa larga o algo arriesgado, el líder copia el árbol sin commitear a `.team/backups/<hh-mm>-T<n>/` (fuera de git).

## §10. Fallos de entorno

1. Mirar `CONOCIDOS.md`.
2. Repetir una vez en limpio (build fresco, puerto propio).
3. Si sigue: hallazgo con evidencia. Si es de entorno, el integrador lo registra en `CONOCIDOS.md` con causa verificada.
4. Si el sandbox bloquea algo, se pide aprobación; no se rodea.

## §11. Bitácora

`.team/log.md`, una línea por cambio de estado: `HH:MM | agente | T<n> | estado | una frase`.

## §12. Relevo por cuota

El líder hace respaldo, pasa el brief y el handoff parcial al relevo definido en `LINEAMIENTOS.md` y lo anota en `log.md`. Sin relevo: recorta la tarea y avisa al usuario.

## §13. Avisos al usuario por Telegram (si se usa)

> No confundir con las aprobaciones del producto (ntfy / Telegram desde Orbit), que construye builder-conexiones.


El líder envía con `bash .team/scripts/avisar.sh "<proyecto>" "texto"`:
- cambios de estado de la ruta de demo;
- tareas cerradas con **cómo probarlas** (comando, URL, QR de Expo);
- preguntas al usuario, cortas y con opciones;
- timebox vencido con propuesta de recorte;
- congelamiento, con huecos de severidad alta y lo simulado.

Formato: `[<proyecto>] T<n> ✅ <qué> · Probar: <cómo> · Demo: 🟢 1-5 🔴 6`. Si el envío falla, se sigue trabajando.

## Aviso al líder al terminar (D86, 2026-12-11)
Todo agente, al terminar una tarea, quedar bloqueado o necesitar una decisión de la persona, escribe en `.team/canal.md` **y** avisa al líder por hc: `hc send t8h "<agente>: <TERMINÓ|BLOQUEADO|PREGUNTA> <tarea> · <resumen de una línea> · detalle en canal.md"` seguido de `hc keys t8h enter`. Además el líder corre un vigilante (`.team/scripts/vigila-terminan.sh`) que avisa cuando un agente pasa de trabajando a reposo.
