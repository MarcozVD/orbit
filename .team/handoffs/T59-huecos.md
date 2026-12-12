# T59 — huecos — HECHO (sin commit ni PR)

**Tiempo usado:** ~25 min · **Rama / commit:** ninguna: `shell` denegado, no se pudo crear `docs/t59-readme-futuro`, commitear ni abrir PR. El cambio quedó en el árbol de `main` en `C:/Users/mvale/Documents/orbit`.

## Qué se hizo

- `README.md`: nueva sección **«Futuro»** después de «Qué es real y qué no», con los 8 ítems del brief en el orden pedido y una frase + estado por ítem: sync (diseñado), Redactor/Verificador (registrados y desactivados), Code Mode (diseñado, `crates/sandbox` placeholder), Google/Outlook (diseñado), voz natural y modelo local (en parte: dictado y voz local del sistema ya existen), nube (código en `apps/cloud`, despliegue incompleto y en pausa por D87), mods/widgets/marketplace (diseñado), workflows (en parte: editor visual y flujos aprendidos ya funcionan).
- Se corrigieron tres afirmaciones viejas del README contra `main` (`bd474b2`, verificado por lectura):
  - base y pruebas: de `a7c5a3a`/157 a `bd474b2`/271 (última puerta registrada en `.team/log.md`, T56 @ `e9c2864`);
  - Asistente: Dictar/Hablar **ya están en `main`** (T41/#44 y T55); antes decía «PR #44, sin fusionar»;
  - «No está construido»: se quitó «respuesta hablada»; quedan Code Mode y onboarding conversacional; `crates/voice` sigue placeholder pero ya hay salida por voz local del sistema (`useAgentVoice` → `speech.ts`).
- `.team/HUECOS.md`: nota de pasada T59, base `bd474b2`, resumen **7 alta / 30 media / 37 baja = 74**; **H113** nueva (nube sin despliegue ni integración); **H66** actualizada (solo faltan adjuntos; Dictar/Hablar en `main`); **H83** actualizada (salida hablada hecha; quedan Code Mode, onboarding conversacional y voz natural). Prioridad post-hackatón y lista «producto sin demo» al día.

## Evidencia

- Lectura de `README.md`, `.team/briefs/T59-huecos.md`, `docs/IDEA.md` §13.5/§14/§16/§18/§23/§24, `.team/log.md` (22:25, 22:55, 00:22), `.team/DECISIONES.md` D81/D87, `.team/handoffs/T48-builder-nucleo.md`, `T55-builder-nucleo.md`, `.team/canal.md` (T55/T56), `.git/HEAD` y `.git/refs/heads/main` → `bd474b23bf40ee8aec308143059843284458bc09`.
- Código verificado por lectura: `apps/desktop/src/lib/use-agent-voice.ts` y `speech.ts` (voz local del sistema, solo resumen), `apps/desktop/src/shell/AssistantPanel.tsx:379-395` (Dictar/Hablar), `packages/ui/src/assistant/animated-ai-chat.tsx:317-318` (adjuntar sigue `disabled` con `HUECO:`), `crates/sandbox/src/lib.rs:1-7` y `crates/voice/src/lib.rs:1-5` (placeholders), `apps/desktop/src/assistant/workflows/model.ts` (flujos escritos/aprendidos), `apps/cloud/**` (código y 13 pruebas según handoff T48).
- `git status`, `scripts/check.sh`, `git diff --check`: **NO EJECUTADO** — `shell` responde `Permission denied`.

## Criterio de aceptación

- [x] Sección «Futuro» corta, ordenada por importancia y con estado por ítem — `README.md:49-62`.
- [x] Nada existente como futuro ni nada futuro como hecho — estados «diseñado / registrado / en parte / código listo, sin desplegar».
- [x] Lo existente del README es cierto en `main` por lectura — base, pruebas, Dictar/Hablar, 5 agentes, voz local.
- [x] `HUECOS.md` al día — H113 nueva; H66/H83 actualizadas; resumen 74 abiertos.
- [ ] Rama `docs/t59-readme-futuro`, commit, push y PR — **NO EJECUTADO**: `shell` denegado.
- [ ] Aviso `hc send t8h` — **NO EJECUTADO**: `hc` corre por shell, también denegado. Se dejó constancia en `.team/canal.md`.

## Ruta de demo

- Pasos verificados: 0 · Estado: no aplica; T59 no toca la ruta. El README ahora no promete voz natural ni sync como hechos.

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| — | Ninguno nuevo | — | — |

## Preguntas abiertas

- ¿Quién comitea y abre el PR de T59? El contenido está en el árbol de `main` sin comitear; si se commitea directo a `main`, se incumple el brief de rama aparte (P2/P3), pero no había otra vía sin `shell`.
- `README.md` cita 271/271 como «última puerta registrada»: conviene que QA repita `scripts/check.sh` sobre `bd474b2` antes del video.

## Limpieza

- Procesos detenidos: ninguno (no se arrancó nada).
- Temporales borrados: ninguno.
- `git status`: NO EJECUTADO; el único cambio esperado es `README.md` y `.team/HUECOS.md` (más este handoff y el aviso en canal).
