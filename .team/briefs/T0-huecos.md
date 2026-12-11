# T0 — README básico del repo público → huecos (intento 1)

**Timebox:** 30 min
**Rama:** docs/t0-readme · **Worktree:** `C:/Users/mvale/Documents/orbit-wt/t0-readme` (ya creado; trabaja ahí)
**Objetivo:** `README.md` básico en la raíz para el repo público `MarcozVD/orbit`, entregado por PR.
**Paso de demo que habilita:** 7 (repo que el jurado hojea)

## ENTRADAS
- `docs/IDEA.md` §1–5 (qué es), §21–22 (arquitectura y stack), §26 (alcance de la hackatón), §28 (qué debe tener el README)
- `.team/PLAN.md` → Alcance

## Hacer
1. `README.md` en inglés (el jurado puede ser hispanohablante: añade al inicio una línea en español con el resumen). Secciones: título "Orbit" + una frase; "What it is" (3–5 viñetas, para cualquier profesión, ejemplo abogado/estudiante); "Status" (en construcción durante la hackatón del 10–12 dic 2026; nada simulado en el video); "Stack" (Tauri 2, Rust, React + TS, SQLite, Groq como LLM con modelo propio, Telegram vía Hermes); "Repository layout" (§22, marcado como planificado); "How it's built" (equipo de agentes, enlace a `.team/` y a `docs/AGENTES.md` como "coming soon"); "Getting started" con `<coming soon>`; "License" `<TBD>`.
2. Sin capturas todavía; deja un comentario HTML `<!-- screenshots -->` donde irán.
3. Commit (Conventional Commits, inglés, con `Co-Authored-By` de tu modelo), `git push -u origin docs/t0-readme`, `gh pr create --base main --title "docs: add initial README" --body "<resumen> · Handoff: .team/handoffs/T0-huecos.md"`.
4. Handoff en `C:/Users/mvale/Documents/orbit/.team/handoffs/T0-huecos.md` con el enlace del PR.

## NO hacer
- No inventar funciones que no estén en IDEA.md ni prometer cosas como hechas. No tocar otros archivos. No hacer merge.

## Criterio de aceptación
- [ ] PR abierto contra `main` con solo `README.md`
- [ ] Ninguna afirmación de funcionalidad "lista": todo en futuro o "in progress"

## Atajos permitidos
- Ninguno.
