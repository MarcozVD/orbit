# T36 — qa-demo — APROBADO (condicionado: sobre f72a278; UI NO EJECUTADA)

**Tiempo usado:** ~55 de 50 min · **Rama / commit probado:** `feat/t36-study-plan` @ `f72a278` · **Ojo:** la rama ya tiene `43548f9` (fix del builder: gsap, licencia, validación de ids de navegación) que **no** está probado.

## Qué se hizo
1. `bash scripts/check.sh` en copia temporal (worktree fuera del repo, `.env` copiado sin imprimir) → **✓ check passed** (build/tests/clippy Rust, tipos, lint, landing; `apps/desktop` **129/129** JS).
2. API local de demo en puerto propio 8790 (sin Vite; ver Entorno) con datos sembrados (`items` = 50, intervalos ocupados = 6).
3. Escenarios vivos contra `POST /api/assistant/chat` (Groq real, herramienta `plan_blocks` declarada); el planificador de la app se ejecutó sobre los `tool_calls` y se contrastó con `GET /api/items`:
   - **A Estudiante** (parcial 18/12 4 h + entrega 14/12 3 h, «sin chocar con mis clases»): `plan_blocks` llamado → 4 bloques (13/12 08–10 y 10:30–11:30 hora local; 17/12 08–10 y 10:30–12:30), **0 solapes** con eventos/bloques del API, **0 en horas de silencio**, tope diario respetado.
   - **B Abogado** («audiencia el martes 15, 4 h»): `plan_blocks` llamado → 2 bloques de 2 h el 14/12, 0 solapes, 0 en silencio. El modelo mandó dos compromisos idénticos (duplicado benigno: ambos mapean al mismo pendiente por título+fecha).
   - **C No cabe** («examen sábado 12, 15 h»): `plan_blocks` llamado → 5 bloques (11/12) y **7 h sin ubicar** con motivo «No cabe todo antes del 2026-12-12: faltan 7 h». No inventa bloques.
4. Sondeo de cuota Groq: 4 llamadas seguidas → 4× HTTP 200. **No se reprodujo el 429.**

## Hallazgos
- **IMPORTANTE** (no bloquea la demo): en A/B/C el modelo pasó `daily_max_hours` = 8 en vez del 4 por defecto del brief. El tope lo decide el modelo; conviene fijarlo en el código o en el prompt. Archivo: `apps/desktop/src/assistant/tools.ts` (`daily_max_hours`) / `prompts.ts`.
- **SUGERENCIA**: en B, dos compromisos con mismo título y fecha generan dos bloques iguales sin distinguirlos (`Preparar audiencia` ×2). Podría unirse en uno.
- **POR LECTURA**: `planning.ts` usa 22–07 fijas como en el atajo declarado; `freeSegments` y `nextChunk` cubren solapes y tamaños 60–120. No vi fallos.
- Ningún BLOQUEANTE reproducido sobre `f72a278`.

## Criterio de aceptación (brief T36)
- [x] `check.sh` exit 0 — ver Evidencia.
- [x] Perfil Estudiante con Groq real: bloques antes de cada fecha, 0 solapes, 0 en silencio, tope respetado (verificado con la API, no a ojo).
- [ ] Navega a Calendario y resalta el bloque — **NO EJECUTADO**: el puerto 1420 lo ocupa otro proceso (`qa-t31`, `orbit-desktop`) y `orbit demo --ui` no arranca sin él. No maté ese proceso (no es mío). Sin Vite ni ventana no hay captura.
- [x] Caso que no cabe: lo dice con motivo, no inventa bloques.
- [x] Abogado funciona igual.
- [ ] Groq 429: **NO EJECUTADO como escenario** — 0 apariciones en 7 llamadas (3 escenarios + 4 sondeos); la cuota estaba disponible.
- Capturas: **ninguna** (no hubo UI).

## Ruta de demo
- Pasos verificados: 1 (API, escenario A) · Estado: verde a nivel API; **sin verificar en UI** (paso 5 de DEMO.md: navegación y resaltado).

## Entorno
- Windows 11, Node 22.19. Build de `f72a278` en worktree temporal. API de demo en `127.0.0.1:8790` (ejemplo temporal `crates/cli/examples/qa_api.rs`, no commiteado). Modelo: Groq vía bridge local, tool `plan_blocks` declarada en la llamada (no el prompt completo de la app).

## Atajos tomados (QA)
| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| Harness QA | Llamada HTTP directa + planificador ejecutado en Node; no se ejecutó `run` del tool en el navegador | Tiempo y puerto 1420 ocupado | Ejecutar UI con Vite en otro puerto o tras liberar 1420 |
| Prompt | Prompt de sistema propio, no el de `buildSystemPrompt` | Sin tiempo para armar el contexto del perfil | Repetir con el prompt real de la app |

## Para huecos
- Verificar en UI (navegación a Calendario + resaltado) con la app real tras liberar 1420.
- Probar el 429 real de Groq (con cuota agotada) y comprobar que la UI muestra mensaje claro.
- Re-probar `43548f9` (commit nuevo del builder) antes de merge.

## Limpieza
- API de demo detenida por PID (solo la mía, 35600). Worktree `qa-t36` eliminado y podado; carpeta y logs temporales borrados. `qa-t31` y demás worktrees no tocados. Repo principal sin cambios míos.
