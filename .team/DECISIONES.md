# Decisiones

| ID | Fecha y hora | Decisión | Alternativas | Origen (usuario / orquestador / handoff) | Afecta |
|---|---|---|---|---|---|
| D1 | 2026-12-10 | Equipo en 3 harnesses: líder Opus 5.5 y builder-app Sonnet 5.5 en Claude Code; builder-nucleo en Codex `gpt-6.2-sol` (más trabajo); builder-conexiones, qa-demo, integrador y huecos en OpenCode con DeepSeek de tokenharbor | Todo en Claude Code | usuario | LINEAMIENTOS → Agentes |
| D4 | 2026-12-10 | huecos usa el DeepSeek gratis de OpenCode Zen (`opencode/deepseek-v4.1-flash-free`) en vez de tokenharbor | tokenharbor free | usuario | huecos |
| D5 | 2026-12-10 | Subagentes Sonnet en esfuerzo medium. Respaldos: Antigravity (Gemini 4 Hydrogen, cuota semanal libre) como relevo 2 de builder-nucleo, builder-app y qa-demo; Cursor (Free, sin cuota) y Kimi (sin sesión) en reserva | Sin respaldos | usuario | LINEAMIENTOS → Respaldos |
| D2 | 2026-12-10 | qa-demo comparte familia (DeepSeek) con builder-conexiones; se compensa con P2 (revisión L4 extra por Claude) | QA en otro modelo | orquestador | qa-demo, builder-conexiones |
| D3 | 2026-12-10 | Esfuerzo: líder max, Codex medium, DeepSeek (free y de pago) max. Agentes free repartidos en cuentas tokenharbor distintas para no agotar una sola cuota gratis | Todos en la misma cuenta | usuario | LINEAMIENTOS → Agentes |
