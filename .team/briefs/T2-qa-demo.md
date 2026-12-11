# QA de T2 (PR #5) → qa-demo (intento 1)

**Timebox:** 40 min · **Rama:** `feat/t2-core` · handoff `.team/handoffs/T2-builder-nucleo.md` · brief `.team/briefs/T2-builder-nucleo.md`

## Hacer
1. Copia limpia (`git worktree add --detach … origin/feat/t2-core`), `git merge origin/main` en la copia si hace falta, `bash scripts/check.sh`.
2. Seguridad L4.4 (esto es lo más importante): API solo en 127.0.0.1; sin token → 401; token malo → 401; `Host` ajeno → 403; `Origin` ajeno → 403; `Origin` `http://tauri.localhost` aceptado, `https://tauri.localhost` rechazado; el token no aparece en logs ni en la base de datos (L4.1, L4.12); `.env.local` en `.gitignore`.
3. Funcional: `cargo run -p cli -- demo --ui` → ítems del seed por `/api/items`; crear, mover y borrar ítems; `POST /api/items/:id/deadlines/calculate` con el caso (b) → 10/12/2026 y exclusión del 8 dic, persistido; `item.created` por `/ws` y `/api/events` con actor; perfiles abogado/estudiante con espacios, contador/médica `available: false`.
4. Bordes: JSON inválido → 400/422 sin pánico; id inexistente → 404; SQL con comillas en el título no rompe nada (L4.3).
5. Veredicto en el PR (`gh pr comment 5`) y en `.team/handoffs/T2-qa-demo.md`.
