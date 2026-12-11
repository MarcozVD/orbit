# QA rápida de PR #7 (ESLint + CI) y PR #8 (tipos de Question) → qa-demo (después de PR #5)

**Timebox:** 20 min
1. **PR #9 `feat/core-item-inputs`:** `CreateItem` (deny_unknown_fields) / `UpdateItem` (opcionales) generados, iguales a §3.
1. **PR #8 `feat/core-questions`:** `check.sh` verde; `Question`/`QuestionState`/`QuestionSource` generados en `packages/shared/types` (sin editar a mano, L3.7); CONTRATOS §3 y §12 coinciden con los tipos; `from` obligatorio y solo `agent`/`orchestrator`/`workflow` (nunca `person`).
2. **PR #7 `chore/t1b-eslint`:** `pnpm lint` falla con un `console.log` de prueba en un archivo temporal (y pasa al quitarlo); `check.sh` verde; CI con `CARGO_PROFILE_DEV_DEBUG=0` y sin Actions de terceros nuevas.
3. Veredicto en cada PR y en `.team/handoffs/T1b-qa-demo.md`.
