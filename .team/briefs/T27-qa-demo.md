# T27 — QA de PR #32 (paleta Sky + Geist, recortado por D56) → qa-demo (intento 1)

**Commit:** `feat/t27-design` @ `7274725` · **Timebox:** 40 min · checkout por commit en `orbit-wt/qa` · **Handoff:** `.team/handoffs/T27-builder-app.md`
Va **antes** de T29: T32 (rediseño) se apoya en esto.

## Verificar (ventana de escritorio, claro y oscuro)
1. Paleta Sky aplicada como tokens (sin hex sueltos nuevos); tipografía Geist cargada sin red.
2. Contraste AA: la prueba nueva pasa y lo visible en Hoy, Calendario, Configuración y chat lo cumple.
3. Sin regresiones: onboarding, cambio de perfil, chat, Agentes; sin temblor a 1280×800 y 1920.
4. `bash scripts/check.sh` exit 0.
## Entrega
`.team/handoffs/T27-qa-demo.md` APROBADO / RECHAZADO, capturas `.team/capturas/T27-qa-*.png`, línea en `.team/canal.md`. Luego sigue con T29 (main ya tiene #30 y #27). Al terminar, P4: borra `orbit-wt/qa/target`.
