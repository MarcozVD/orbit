# T26a — Activar contador y médica en el catálogo → builder-nucleo (intento 1)

**Timebox:** 45 min · **Rama:** feat/t26a-profiles (desde `origin/main`) · **Worktree:** `orbit-wt/t2-core` · Hazla antes o justo después de T12, lo que sea más corto.
**Fuente:** `.team/investigacion/R1-modulos-por-carrera.md` §6.2 (JSON propuesto de contador y médica).

## Hacer
1. `crates/store/data/profiles.json`: contador (`kind: accountant`, espacios Clientes / Obligaciones / Documentos, vocabulario cliente/obligación/vencimiento) y médica (`kind: custom`, espacios Pacientes / Agenda / Controles, vocabulario paciente/pendiente/cita) con `available: true`. `rule_ids: []` (sin tabla DIAN ni plazos EPS).
2. Seed de demo marcado como ficticio para ambos (2–3 clientes y obligaciones; 2–3 pacientes en iniciales y controles), sin datos clínicos.
3. Nombres que no choquen en el onboarding (R1 §6.2: "soy contador", "soy médica/médico").
4. Si cambia algún contrato, ESCALA al integrador.

## Criterio de aceptación
- [ ] `/api/profiles` devuelve ambos disponibles; aplicar el perfil crea sus espacios; seed visible.
- [ ] Pruebas; `bash scripts/check.sh` verde.

## Entrega
PR + `.team/handoffs/T26a-builder-nucleo.md`.
