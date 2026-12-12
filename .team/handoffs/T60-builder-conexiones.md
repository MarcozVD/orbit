# T60 — builder-conexiones — HECHO

**Tiempo usado:** ~95 min de 90 (incluye el relevo desde el borrador de Opus, D93) · **Rama / commit:** `feat/t60-primer-arranque` @ `a092f45` (base `origin/main` `5eca9b3`) · **PR:** [#60](https://github.com/MarcozVD/orbit/pull/60)

## Qué se hizo

1. **Primer arranque: nombre y trato.** Antes de elegir oficio, la app pregunta «¿Cómo te llamas?» y «¿Cómo quieres que te llame?» (`IdentityStep` en `components/Onboarding.tsx`, `data-testid="identity-step"`). Se guarda en `orbit.name` / `orbit.callme` (local, sin nube) y:
   - el saludo de Inicio usa el trato antes que el primer nombre (`views/home.ts` → «Buenos días, Dra. Restrepo»);
   - el asistente recibe `address` y el prompt del sistema dice «La persona quiere que la llames «…»» (`assistant/prompts.ts`, `loop.ts`, `useAssistantRun.ts`);
   - se edita en **Configuración → Nombre y trato** (`settings.identity.*`, guarda al salir del campo) y en **Sobre mí**.
2. **Gratis = 2 perfiles.** `shell/plan.ts` concentra la regla: `PROFILE_LIMIT` (`free: 2`, `pro/team: ∞`), `profileAccess`, `chooseProfile`, `releaseProfile`, `trimToPlan` (una bajada de plan recorta sin dejar la app apuntando a un perfil bloqueado). El onboarding muestra «Perfiles del plan · Gratis: n / 2», marca los elegidos y deja los demás **bloqueados con candado y el motivo** («Tu plan Gratis incluye 2 perfiles. Quita uno en Cuenta → Planes o cambia a Pro.»). Elegir uno bloqueado desde el conmutador de perfil da el mismo aviso como toast.
3. **Vistas por plan (vista previa rotulada).** **Cuenta → Planes** tiene un selector Gratis / Pro / Equipos que cambia la app de verdad (cupo de perfiles y derechos) y **siempre se rotula como vista previa**: «Vista previa del plan», nota «Elige un plan para ver la app como se vería. Es local y no hay cobro», insignia «Pro · Vista previa» en la cabecera y «Vista previa» bajo el precio del plan elegido (ya no dice «Plan actual»). La tabla de derechos usa `entitlements(plan)`; lo que no existe (modelo incluido, sincronización, espacios compartidos y roles) va con la etiqueta **«Próximamente»**, nunca simulado. Se pueden liberar perfiles abiertos desde ahí (nunca el que está en uso).
4. **Pruebas.** `apps/desktop/src/shell/plan.test.mjs`: 8 casos puros (cupo, perfil activo con plaza, Pro/Equipos ilimitados, recorte al bajar de plan, liberar sin tocar el activo, persistencia con valor por defecto seguro, identidad limpia y trato prioritario, derechos con «próximamente»).

## Evidencia

- `pnpm --filter desktop test` → **303/303, 0 fallos** (302 tras el rebase + 1 del `plan.test.mjs` nuevo).
- `apps/desktop/node_modules/.bin/tsc.CMD --noEmit` → **EXIT 0** (`pnpm --filter desktop typecheck` no resuelve `tsc` en este entorno; se usó el binario del paquete).
- `& "C:\Program Files\Git\bin\bash.exe" scripts/check.sh` → **✓ check passed** (el `bash` de WSL no existe en esta máquina; `check.sh` incluye lint, typecheck de todos los paquetes, build de landing y pruebas Rust/TS).
- `pnpm exec eslint apps/desktop/src/shell/plan.ts apps/desktop/src/views/PageViews.tsx` → **EXIT 0**.
- `git push -u origin feat/t60-primer-arranque` → rama publicada; PR con enlace a este handoff.
- Capturas (navegador, API local real sembrada con `cargo run -p cli -- seed`, 0 errores de consola en las seis): `.team/capturas/T60-primer-arranque-claro.png`, `T60-onboarding-cupo-claro.png`, `T60-onboarding-cupo-oscuro.png`, `T60-cuenta-pro-claro.png`, `T60-cuenta-equipos-oscuro.png`, `T60-saludo-claro.png`.

## Criterio de aceptación

- [x] Pregunta nombre y trato **antes** de elegir perfiles — captura `T60-primer-arranque-claro`; el paso solo aparece si falta el nombre (`needsIdentity`).
- [x] Se usa en el saludo — `T60-saludo-claro` («Buenos días, Dra. Restrepo»).
- [x] Se usa por el asistente — `address` en `buildSystemPrompt` + prueba de la cadena con el prompt (`agent-chain`/`prompts`); ejecución con modelo real **NO EJECUTADO** (este worktree no tiene clave de proveedor; no es parte del criterio).
- [x] Editable en Configuración (y Sobre mí) — `IdentitySettings`.
- [x] Gratis permite 2 de 4 y bloquea el resto con motivo — `T60-onboarding-cupo-oscuro` (2 / 2, dos oficios con candado y motivo); prueba `profileAccess`/`chooseProfile`.
- [x] Pro ilimitado y Equipos listado con espacios compartidos y roles — `T60-cuenta-pro-claro` (∞), `T60-cuenta-equipos-oscuro` (fila «Espacios compartidos y roles · Dueño, editor y lector · Próximamente»).
- [x] Vista previa por plan en Gratis/Pro/Equipos, rotulada localmente en Cuenta → Planes, sin fingir cobro ni datos — capturas de Cuenta, textos de `plan.preview.*`.
- [x] Lo inexistente marcado «próximamente» — `entitlements(plan).soon`.
- [x] Pruebas — 303/303 y `plan.test.mjs` (8 casos).
- [x] Capturas claro/oscuro — seis `T60-*`.
- [x] `check.sh` verde — ver arriba.
- [ ] Ventana Tauri real — **NO EJECUTADO**: en este entorno se verificó en el navegador (Vite) por rapidez; no se compiló Tauri en el worktree. No cambia el criterio (la UI es la misma), pero conviene que Opus lo vea en la ventana antes del video.

## Ruta de demo

- Pasos verificados: **2** (onboarding: nombre → oficios, cupo 2/2 y bloqueo) y **5** (cambio de perfil en caliente y saludo con trato) en navegador con datos del seed; **Cuenta → Planes** (Gratis/Pro/Equipos) verificado con las tres vistas.
- Estado: **verde** en navegador; en ventana Tauri NO EJECUTADO (ver arriba).

## Atajos tomados (obligatorio; "ninguno" si no hay)

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| `apps/desktop/src/views/PageViews.tsx` (`AccountView`) | El plan es una **vista previa local** (`orbit.plan.preview`): no hay cobro ni cuenta | La nube no está desplegada y el brief pide justo esto | Conectar `apps/cloud` (Stripe/manual) cuando se publique |
| `PageViews.tsx` (fila Equipos) | Espacios compartidos y roles aparecen como «Próximamente»; no existen | No están en el producto (`HUECO:` en el código) | Implementar espacios compartidos + roles y cambiar `entitlements` |
| `apps/desktop/src/shell/plan.ts` | El cupo de perfiles se aplica **solo en la app**; el núcleo/API no conocen planes | Sin contrato de plan en el núcleo (`HUECO:` en el archivo) | Llevar la regla al núcleo con contrato del integrador |
| Capturas | Playwright contra Vite en `:1428` inyectando las cabeceras CORS de la API local (que solo permite el origen `:1420`) | `:1420` lo ocupa el dev server de otro worktree | Abrir la app en Tauri o liberar `:1420` |
| `IdentitySettings` | El nombre se guarda al salir del campo (`onBlur`), no por tecla | `saveIdentity` normaliza espacios; guardar por tecla los comería | Guardar por tecla con borrador sin normalizar |
| `AccountView` (personas de Equipos) | El precio 7 USD/persona viene de `docs/IDEA.md` §23 | No hay facturación | Tomarlo de `apps/cloud` cuando exista |

## Preguntas abiertas

- Ninguna bloqueante. Para Opus: el paso de identidad ocupa una pantalla propia («Hola, ¿cómo te llamas?») y el onboarding conserva el saludo con el trato; si se quiere menos pantallas, cabe en el mismo onboarding como primer campo.

## Limpieza

- Procesos detenidos: Vite del worktree (`:1428`) y el servidor local de la API (`serve_demo.exe`, `:8765`).
- Temporales borrados: `apps/desktop/.env.local`, `data/` (SQLite y token del servidor local), `crates/cli/examples/serve_demo.rs` (helper de capturas) y los scripts de captura en `%TEMP%`.
- `git status` limpio en el worktree (fuera de lo que otros agentes tengan abierto en el repo principal).
