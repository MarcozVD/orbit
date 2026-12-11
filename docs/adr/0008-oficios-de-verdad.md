# ADR 0008 — Oficios de verdad, no solo etiquetas

- **Decisión:** D64 (11 dic 2026, 10:20)
- **Estado:** vigente; T44 sin fusionar (#42) y T43/T45 en curso al 11 dic

## Contexto
Cambiar el nombre del perfil no basta: un abogado, un estudiante, un contador y una médica necesitan módulos, menús y datos distintos. Además, el LLM no debía quedar atado a un solo proveedor.

## Decisión
1. Cada perfil tiene **módulos propios** con motores y datos (T44; el investigador amplía en R2).
2. El **menú lateral cambia por perfil** y la persona puede añadir/quitar/reordenar vistas (T45, dentro de T42): Proyectos para abogado, Agentes y Flujos para quien trabaja con agentes.
3. **LLM propio** (T43): Groq, proveedores compatibles con OpenAI (OpenRouter, TokenRouter, LM Studio, Ollama) y Anthropic, con la clave en almacén seguro; P2 obligatorio.
4. Los avisos de avance al líder-persona siguen por Telegram, **solo como canal del equipo** (`.team/scripts/avisar.sh`).

## Consecuencia
- `profiles.json` incorpora `trade_modules` y `default_menu`; la app los lee por id sin cambiar el contrato HTTP de perfil.
- El trabajo de oficio crece en datos que hay que validar (H4, H108): la tabla DIAN cubre 2026 y tres obligaciones; lo médico usa pacientes ficticios.
- El punto 4 **no** convierte Telegram en canal del producto (D43): es el equipo avisando a la persona.

## Enlaces
`.team/DECISIONES.md` D64, D43 · `.team/handoffs/T44-builder-nucleo.md` · `.team/investigacion/R2-modulos-y-menu.md` · `.team/HUECOS.md` H4, H108
