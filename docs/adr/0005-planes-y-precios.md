# ADR 0005 — Planes y precios

- **Decisión:** D49 (11 dic 2026, 00:05)
- **Estado:** vigente; la landing aún no está publicada (H60)

## Contexto
Hacía falta un modelo de negocio coherente con «local-first» y con el coste real del producto: el LLM en la nube y el mantenimiento de reglas profesionales.

## Decisión
Planes **acumulativos**:

| Plan | Precio | Incluye |
|---|---|---|
| **Gratis** | 0 USD | Todo local, 2 perfiles, todas las vistas, motores y reglas básicas, voz del sistema, resumen diario, feed ICS y apartado de agentes. **Asistente con IA solo si conectas tu propio modelo** |
| **Pro** | 10 USD/mes | Lo de Gratis + modelo de Orbit incluido, perfiles ilimitados, Google/Outlook, sync, avisos avanzados y paquetes de reglas verificados |
| **Equipos** | 7 USD/persona/mes | Pro por persona con 30 % de descuento + espacios compartidos, roles y auditoría |

## Consecuencia
- La app muestra los planes en **Cuenta**; el botón «Cambiar plan» queda desactivado hasta que exista `VITE_ORBIT_LANDING_URL` (H60).
- El plan gratis no subsidia tokens: quien quiera el modelo incluido paga Pro.
- La landing (`apps/landing`) implementa esta tabla; publicarla es trabajo pendiente, no producto terminado.

## Enlaces
`.team/DECISIONES.md` D49 · `docs/IDEA.md` §23 · `apps/landing/src/sections/Plans.tsx` · `.team/HUECOS.md` H60
