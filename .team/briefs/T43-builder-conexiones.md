# T43 — Conectar tu propio LLM (BYO) → builder-conexiones (intento 1)

**Rama:** `feat/t43-byo-llm` desde `origin/main` · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 150 min · **Decisión:** D64 · **Después de** T41.
La persona: "no tengo activado que si tú mismo manejas un LLM lo puedas conectar". Hoy el asistente usa solo Groq con la clave de `.env`.

## Hacer
1. **Configuración > Asistente**: elegir proveedor — Groq (por defecto), **compatible con OpenAI** (URL base + clave + modelo; sirve para OpenRouter, TokenRouter, LM Studio, Ollama local `http://127.0.0.1:11434/v1`), Anthropic (clave + modelo). Campo "Probar conexión" con respuesta clara ("Conectado: modelo X" / "No se pudo: motivo en palabras simples").
2. **Dónde vive la clave:** en el almacén seguro del sistema (Tauri/credential store de Windows), nunca en SQLite plano, nunca en logs, nunca en el contenido de las capturas; la UI solo muestra los últimos 4 caracteres. Sin clave en el JS del navegador cuando sea posible: las llamadas salen por el backend local (token + Origin ya exigidos).
3. Las capacidades del modelo importan: detecta si soporta herramientas (tool calls); si no, el asistente avisa en llano qué funciones no tendrá, sin romperse.
4. Con T41: la cola de peticiones y los reintentos usan los límites del proveedor elegido (configurables; por defecto los medidos de Groq).
5. Lenguaje para no programadores: "Conectar tu propio asistente" con explicación corta de qué es la clave y que se guarda solo en este equipo.
6. Pruebas: proveedor falso OpenAI-compatible local; clave inválida; sin red; no aparece la clave en ninguna respuesta de la API ni en logs.

## Entrega
PR + `.team/handoffs/T43-builder-conexiones.md`, `bash scripts/check.sh` verde, capturas `.team/capturas/T43-*.png`. P2 obligatorio (claves) + QA.
