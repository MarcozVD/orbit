# Fallos conocidos de entorno

| ID | Síntoma | Causa verificada | Cómo evitarlo | Registrado por |
|---|---|---|---|---|
| C1 | Error de saldo o de cuota gratis en tokenharbor | Prueba 2026-12-10: `deepseek-v4.1-flash-1017` solo responde en `tokenharbor` y `tokenharbor4` (tokenharbor1 sin saldo, 2 y 3 sin plan). `:free` responde en `tokenharbor`, `tokenharbor3` y `tokenharbor4`; tokenharbor1 y 2 agotaron la cuota gratis hasta el 12 dic | Usar solo esas cuentas; relevo a otra cuenta que funcione | líder |
| C2 | Cursor CLI: "You've hit your usage limit"; Kimi: "auth.login_required" | Prueba 2026-12-10: Cursor en plan Free con límite agotado (Free solo permite Grok 4.7/4.6 y Auto); Kimi Code sin sesión | No usarlos como relevo hasta comprobar cuota (Cursor) o hacer `kimi login` (Kimi) | líder |
| C3 | `agy -p --model X "texto"` ignora el texto | `-p` toma la siguiente opción como prompt | Usar `--model X -p="texto"` | líder |
