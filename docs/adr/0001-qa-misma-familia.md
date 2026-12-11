# ADR 0001 — QA comparte familia de modelo con builder-conexiones

- **Decisión:** D2 (10 dic 2026)
- **Estado:** vigente, con relevos posteriores (D50, log 23:34–23:44 y 10:52)

## Contexto
El equipo reparte cuentas y modelos gratuitos. `qa-demo` y `builder-conexiones` quedaron en la misma familia (DeepSeek).

## Decisión
Se acepta que QA use la misma familia y se compensa con **P2**: una revisión extra de L4 hecha por Claude sobre lo que produce builder-conexiones.

## Consecuencia
- QA y el builder pueden compartir puntos ciegos; la revisión P2 es obligatoria, no opcional.
- Cuando la cuota se agotó, QA se relevó a Antigravity, Codex y OpenCode Zen (D50); la regla de fondo no cambió.
- Coste: una pasada más de revisión por PR de conexiones. Beneficio: no bloquear la ruta de demo por cuota.

## Enlaces
`.team/DECISIONES.md` D2, D50 · `.team/log.md` 23:34–23:44 · `.team/PROTOCOLO.md` P2
