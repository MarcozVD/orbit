# T37 — Que la demo no choque con el límite de Groq (8000 tokens/min) → builder-conexiones (intento 1)

**Rama:** `fix/t37-token-budget` desde `origin/main` (apílala sobre #40 si la necesitas; dilo en el PR) · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 90 min · **Pasos de demo:** 3, 5
**Dato tuyo:** gpt-oss-120b en Groq = 1000 solicitudes y **8000 tokens por minuto**; los 429 venían de los tokens. El video encadena paso 3 y paso 5 en menos de un minuto.

## Hacer
1. Mide cuántos tokens gasta una vuelta completa del paso 3 y del paso 5 (prompt del sistema + esquemas de herramientas + historial + respuesta). Anótalo en el handoff.
2. Bájalo sin perder calidad: esquemas de herramientas compactos, solo las herramientas del oficio/contexto activo, historial recortado, saludo de Inicio calculado en local (ya lo es: confirma que no llama al modelo).
3. Meta: pasos 3 + 5 seguidos < 6000 tokens en total, con margen. Si no se llega, propón en el handoff un modelo de Groq con más cuota por minuto (dato verificado en su consola o docs), sin cambiarlo tú.
4. Pruebas: un test que falle si el prompt de una vuelta del paso 3 pasa de un tope fijado.
## Entrega
PR + `.team/handoffs/T37-builder-conexiones.md`, `bash scripts/check.sh` verde. Luego QA + P2.
