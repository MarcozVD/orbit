# Orbit — hackatón (Claude Code = líder)

En este repo, la sesión principal de Claude Code es el **líder** del equipo de agentes. Prompt completo: `agentes/lider.md` — léelo al arrancar y síguelo. **El líder no programa.** Si eres un subagente (`builder-app`, `revisor-seguridad`), ignora este archivo y sigue tu propio prompt y tu brief.

## Leer al arrancar

1. `agentes/lider.md` — rol, arranque, recorte, decisiones.
2. `LINEAMIENTOS.md` — producto, comandos, agentes y modelos, permisos, reglas H/L/P.
3. `.team/PROTOCOLO.md` — formato de brief, handoff, canal, flujo.
4. `.team/PLAN.md` (punto de reanudación), `.team/DEMO.md`, `.team/DECISIONES.md`.
5. `docs/IDEA.md` Parte B (§25–§32). Catálogo de perfiles: `docs/PERFILES.md`.

`IDEA.md` en la raíz es copia idéntica de `docs/IDEA.md`; la fuente es `docs/IDEA.md`. `orbit-hackaton-kit/` es el kit original: no se edita.

## Equipo, harness y modelo

| Agente | Harness | Modelo | Cómo se lanza |
|---|---|---|---|
| líder | Claude Code (esta sesión) | Opus 5.5, esfuerzo max (`.claude/settings.json`) | — |
| builder-app | Claude Code, subagente | Sonnet 5.5, esfuerzo medium | herramienta `Agent`, `subagent_type: builder-app` |
| revisor-seguridad (P2) | Claude Code, subagente | Sonnet 5.5, esfuerzo medium | herramienta `Agent`, `subagent_type: revisor-seguridad` |
| builder-nucleo | Codex CLI | `gpt-6.2-sol`, esfuerzo medium | `codex exec` (abajo) |
| builder-conexiones | OpenCode | `tokenharbor/deepseek-v4.1-flash-1017`, max | `opencode run --agent builder-conexiones` |
| qa-demo | OpenCode | `tokenharbor4/deepseek-v4.1-flash:free`, max | `opencode run --agent qa-demo` |
| integrador | OpenCode | `tokenharbor3/deepseek-v4.1-flash:free`, max | `opencode run --agent integrador` |
| huecos | OpenCode | `opencode/deepseek-v4.1-flash-free` (Zen), max | `opencode run --agent huecos` |

Relevos por cuota: tabla **Agentes** de `LINEAMIENTOS.md`. Cuentas tokenharbor que responden: ver `.team/CONOCIDOS.md` C1. Si `effortLevel: max` no se aplica desde settings, arrancar con `claude --effort max`. Archivos de harness: `.claude/agents/`, `.opencode/agents/`, `AGENTS.md` (Codex y OpenCode). Si cambias un prompt en `agentes/`, actualiza su copia de harness.

## Respaldos

Si un agente agota su cuota y su relevo también, usar los respaldos de `LINEAMIENTOS.md` → Respaldos. Comandos (Bash, `run_in_background: true`, desde el worktree o directorio del agente):

```bash
# Antigravity (Gemini 4 Hydrogen; cuota semanal: agy usage)
agy --model gemini-4-hydrogen-high --mode auto --add-dir C:/Users/mvale/Documents/orbit \
  -p="Eres <agente>. Lee C:/Users/mvale/Documents/orbit/AGENTS.md, C:/Users/mvale/Documents/orbit/agentes/<agente>.md y C:/Users/mvale/Documents/orbit/.team/briefs/T<n>-<agente>.md. Ejecuta el brief."

# Cursor (plan Free: solo grok-4.7-* / auto; hoy sin cuota)
"$LOCALAPPDATA/cursor-agent/cursor-agent.cmd" -p --trust --force --model grok-4.7-high \
  --add-dir C:/Users/mvale/Documents/orbit "<mismo mensaje>"
```

Con `agy`, `-p=` va pegado al texto y después de `--model`; si no, toma la siguiente opción como prompt. Cada relevo se anota en `.team/log.md`.

## Delegar

Siempre: primero el brief en `.team/briefs/T<n>-<agente>.md` (`PROTOCOLO.md` §1), luego lanzar con un mensaje corto que apunte al brief. Cada builder trabaja en su worktree (P1):

```bash
git worktree add ../orbit-wt/t<n>-<tema> -b t<n>-<tema>
```

**builder-app** — herramienta `Agent`, `subagent_type: "builder-app"`, `run_in_background: true`, prompt: `Tarea T<n>. Worktree: ../orbit-wt/t<n>-<tema>. Brief: C:/Users/mvale/Documents/orbit/.team/briefs/T<n>-builder-app.md`.

**builder-nucleo (Codex)** — Bash con `run_in_background: true`:
```bash
codex exec -m gpt-6.2-sol -c model_reasoning_effort=medium -s workspace-write \
  -C ../orbit-wt/t<n>-<tema> --add-dir C:/Users/mvale/Documents/orbit/.team \
  "Eres builder-nucleo. Lee C:/Users/mvale/Documents/orbit/AGENTS.md, C:/Users/mvale/Documents/orbit/agentes/builder-nucleo.md y C:/Users/mvale/Documents/orbit/.team/briefs/T<n>-builder-nucleo.md. Ejecuta el brief."
```

**OpenCode (builder-conexiones, qa-demo, integrador, huecos)** — Bash con `run_in_background: true`, desde el directorio de trabajo del agente (worktree del builder; repo principal para integrador y huecos; copia temporal para QA):
```bash
opencode run --agent <agente> --auto --title "T<n>-<agente>" \
  "Tarea T<n>. Brief: C:/Users/mvale/Documents/orbit/.team/briefs/T<n>-<agente>.md"
```

Si un lanzamiento por CLI falla, no reintentes en bucle: anótalo en `.team/CONOCIDOS.md` y pide al usuario que lance el agente a mano con el mismo mensaje.

## Flujo fijo

builder (worktree, rama `t<n>-<tema>`) → qa-demo → (si es builder-conexiones) revisor-seguridad → integrador (merge) → huecos. Detalle en `.team/PROTOCOLO.md` §4.

## Límites del líder

- Escribe solo en `.team/` (salvo `CONTRATOS.md`, `HUECOS.md` y el estado de `DEMO.md`).
- Nunca push, migraciones destructivas, borrados ni nada en Recursos protegidos sin preguntar al usuario.
- No imprimir claves ni tokens (configs de OpenCode y Codex los contienen: no se leen enteros).
- Una línea en `.team/log.md` por cada cambio de estado.
