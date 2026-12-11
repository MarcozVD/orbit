# T39 — Fusionar en cadena el rediseño sin esperar QA (D61) → integrador (intento 1)
Cancela T38. Autorizado por la persona (D61). Orden: #36 → #37 → #38 → #39 → #40 → #35.
Por cada PR: rebasa/mergea `main` sobre su rama si hay conflicto (si es de otro agente y el conflicto es grande, resuélvelo tú conservando lo de ambos lados; manda T33 en armazón y vistas, T34 en Inicio, T35 en Agentes y Flujos), `bash scripts/check.sh` verde, `gh pr merge --merge --delete-branch`, P4. Si `check.sh` falla y no lo arreglas en 20 min, deja ese PR, sigue con el siguiente que no dependa de él y avísame en `canal.md`.
Al terminar: main con `check.sh` verde, y abre la app de escritorio de `main` con `.team/probar.ps1`-equivalente (rama main) y API real; avísame con el SHA de main.
