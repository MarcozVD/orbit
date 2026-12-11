# T44 — Módulos y motores propios de cada oficio (no solo cambiar nombres) → builder-nucleo (intento 1)

**Rama:** `feat/t44-trade-engines` desde `origin/main` · **Worktree:** `orbit-wt/t2-core` · **Timebox:** 240 min · **Decisión:** D64
La persona: "en abogado simplemente el Kanban cambia a Proyectos; no son cosas diferenciales". Hoy T26 dejó cinco módulos genéricos de oficio (Ficha 360, Semáforo, Semana académica, Matriz de obligaciones, Calculadora). No basta.
**Insumo:** `.team/investigacion/R1-modulos-por-carrera.md` (§2–§5, §9) y `docs/PERFILES.md` §2 y §6 (motores de oficio). El investigador amplía (ver R2).

## Hacer
Por perfil disponible, 2–3 **módulos que solo ese oficio tiene**, con datos y lógica propios (no etiquetas):
- **Abogado:** radar de términos por proceso (línea de tiempo de vencimientos CGP con estado), ficha de proceso con actuaciones y próximo término, calendario de audiencias con preparación (checklist), cálculo de término con "ver cálculo".
- **Estudiante:** nota necesaria (qué nota hace falta para aprobar según ponderaciones), carga y choques por semana, plan por bloques (T36) como módulo visible, promedio ponderado.
- **Contador:** calendario de obligaciones por cliente (matriz cliente × obligación con vencimiento según NIT, dato con fuente y fecha), semáforo por cliente.
- **Médica:** agenda de controles con recordatorio y seguimiento de pacientes (datos ficticios, sin datos reales, aviso de privacidad).
1. Cada módulo: motor en `crates/` o `apps/desktop/src/lib/` con pruebas, dato con fuente y fecha (`PERFILES.md` §9), nada inventado: si falta el dato, el módulo lo dice.
2. El catálogo de módulos de cada perfil queda declarado en `profiles.json` (no dispersos en el código), para que el menú y los huecos los lean (T45 y T42).
3. Pruebas con casos conocidos por motor; los de ley marcados `validated_by: pending-<oficio>` hasta que alguien del oficio los valide (L5.1).
4. Coordina con builder-app (T42/T45): tú entregas datos + componente de datos; la forma visual sale de shadcn/Impeccable.

## Entrega
PR(s) + `.team/handoffs/T44-builder-nucleo.md`, `bash scripts/check.sh` verde. QA con datos del seed.
