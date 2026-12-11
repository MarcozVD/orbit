# T36 — Paso 5 de la demo: plan de estudio en bloques sin choques → builder-conexiones (intento 1)

**Rama:** `feat/t36-study-plan` desde `origin/main` (o apilada sobre `feat/t34-home-agent` si la necesitas; dilo en el PR) · **Worktree:** `orbit-wt/t5-assistant` · **Timebox:** 150 min · **Paso de demo:** 5
**Hoy:** el asistente tiene `create_item`, `schedule_block`, etc., pero ninguna herramienta reparte varios bloques. `DEMO.md` paso 5: perfil Estudiante, "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes" → plan de estudio en bloques sin choques.

## Hacer
1. Herramienta `plan_blocks` (mutates:true): recibe uno o más compromisos con fecha (examen, entrega) y horas de trabajo estimadas; crea los ítems que falten y reparte bloques de 1–2 h **antes** de cada fecha, sin chocar con bloques ni eventos existentes, fuera de horas de silencio (T31, si ya está en main; si no, 22–07) y con un tope diario razonable. Devuelve la propuesta en lenguaje llano.
2. Funciona para cualquier oficio (no solo estudiante): el abogado puede pedir "prepara la audiencia del martes, 4 horas".
3. Con T34: tras crear, `navigate` a Calendario y los bloques aparecen resaltados.
4. Pruebas: sin choques con un calendario lleno; respeta la fecha límite; si no cabe, lo dice y propone lo que sí cabe (sin inventar).
5. Seed del estudiante: verifica que el ejemplo de DEMO paso 5 tenga datos con los que chocar (algún bloque/clase ya puesto).

## Entrega
PR + `.team/handoffs/T36-builder-conexiones.md`, capturas `.team/capturas/T36-*.png`, `bash scripts/check.sh` verde. Luego QA (Haiku) + P2.
