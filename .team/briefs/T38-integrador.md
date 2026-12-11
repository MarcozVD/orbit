# T38 — Versión combinada para ver el rediseño completo (sin tocar main) → integrador (intento 1)

**Pedido de la persona.** Rama local `integr/combo-redesign` (no se sube, no es un PR, no toca `main`). **Worktree:** `orbit-wt/t23-preview` (`git checkout -B integr/combo-redesign origin/main`).
## Hacer
1. Fusiona en este orden las ramas remotas: `feat/t27-design` si falta, `feat/t32-shell` (#36), `feat/t33-views` (#37), `feat/t35-agents-flows` (#38), `feat/t34-home-agent` (#39), `feat/t36-study-plan` (#40), `feat/t31-quiet-hours` (#35). Si `feat/t33-views` ya incluye a las anteriores, no repitas.
2. Resuelve conflictos conservando lo de ambos lados; si dos PR cambian la misma vista, manda lo de T33 para el armazón y lo de T34 para Inicio y T35 para Agentes y Flujos. Anota cada conflicto en `.team/handoffs/T38-integrador.md`.
3. `bash scripts/check.sh` verde sobre la combinada (CARGO_TARGET_DIR propio, P4: bórralo después).
4. Ábrela con la app de escritorio y API real: `pwsh C:/Users/mvale/Documents/orbit/.team/probar.ps1 integr/combo-redesign` en una terminal hc (`hc run --bg --outlive-parent --no-notify --name orbit-prueba --cwd C:/Users/mvale/Documents/orbit pwsh -NoExit -File ...`). El puerto 1420 lo tiene el vite de builder-app (`t4b-app`, PID 29708): **no lo mates**; pídele en `canal.md` que lo cierre y espera a que lo libere.
5. Avisa a la persona y al líder en `canal.md`: combinada lista, qué conflictos hubo, qué falla (si algo).
