# Fallos conocidos de entorno

| ID | Síntoma | Causa verificada | Cómo evitarlo | Registrado por |
|---|---|---|---|---|
| C1 | Error de saldo o de cuota gratis en tokenharbor | Prueba 2026-12-10: `deepseek-v4.1-flash-1017` solo responde en `tokenharbor` y `tokenharbor4` (tokenharbor1 sin saldo, 2 y 3 sin plan). `:free` responde en `tokenharbor`, `tokenharbor3` y `tokenharbor4`; tokenharbor1 y 2 agotaron la cuota gratis hasta el 12 dic | Usar solo esas cuentas; relevo a otra cuenta que funcione | líder |
| C2 | Cursor CLI: "You've hit your usage limit"; Kimi: "auth.login_required" | Prueba 2026-12-10: Cursor en plan Free con límite agotado (Free solo permite Grok 4.7/4.6 y Auto); Kimi Code sin sesión | No usarlos como relevo hasta comprobar cuota (Cursor) o hacer `kimi login` (Kimi) | líder |
| C3 | `agy -p --model X "texto"` ignora el texto | `-p` toma la siguiente opción como prompt | Usar `--model X -p="texto"` | líder |
| C4 | Varias TUI de OpenCode abren todas el mismo agente | Comprobado 2026-12-10: sin `--standalone` todas usan el servicio de fondo compartido y su config (la del primero que arrancó) | Lanzar cada una con `OPENCODE_CONFIG_CONTENT='{"default_agent":"<agente>"}'` y `opencode --standalone` | líder |
| C5 | `hc send` a un shell PowerShell: "Error al dar formato a una cadena" | Comprobado 2026-12-10: `hc send` envuelve el texto en `<hc from="…">…</hc>` y PowerShell no lo parsea | Lanzar el programa directamente con `hc run … pwsh -NoExit -Command "…"`; `hc send` solo a TUIs de agentes | líder |
