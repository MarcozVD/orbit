# T8 — builder-nucleo — HECHO

**Tiempo usado** · ~54 min de 150 · **Rama / commit** · feat/t8-bridge / 98cc51c · [PR #10](https://github.com/MarcozVD/orbit/pull/10) contra main.

## Qué se hizo

- El puente vigila una carpeta configurada con ORBIT_BRIDGE_DIR. En la demo de un worktree busca la .team del checkout principal. CLI y Tauri comparten el arranque de la API.
- El proyecto Orbit (equipo de agentes) tiene ID project:orbit-team. PLAN.md actualiza sus ítems y estados. Los handoffs aportan runs y la bitácora aporta registros de progreso. Las lecturas repetidas preservan IDs y evitan repetir eventos.
- Las rutas GET /api/runs y GET/POST /api/questions exponen los registros. El puente detecta PREGUNTA y ESCALA. POST /api/questions/:id/answer agrega una entrada en respuestas.md y registra question.answered. Un intento persistido se reanuda tras un fallo del archivo. Se aplica el plazo de 60 minutos de §12.
- Migración SQLite aditiva. Los archivos del equipo se leen desde la carpeta validada y se rechazan rutas ascendentes, archivos enlazados y puntos de reanálisis.
- Incorporado 39a7105 del PR #8. T2 (#5) ya está en main. PR #8 sigue abierto y feat/t8-bridge conserva su commit como dependencia.

## Evidencia

- Git Bash scripts/check.sh → exit 0. Pasaron 50 pruebas Rust en Windows, Clippy con -D warnings, regeneración TS sin cambios, typecheck, lint y tres pruebas JS.
- cargo run --locked -p cli -- demo --ui → 19 ítems del PLAN real y 32 runs al consultar el proyecto. La demo usó un puerto API de prueba porque 8765 estaba ocupado por preview. La .team real se usó en lectura.
- Tauri con una copia temporal de .team → una edición del PLAN se reflejó en 0,30 s y emitió item.moved. La pregunta nueva apareció en /api/questions y la respuesta se agregó únicamente al archivo de la copia.
- Pruebas de integración → estados de §6, ambos formatos de bitácora, ambos encabezados de handoff, idempotencia, respuestas concurrentes, caducidad, recuperación tras reinicio y rechazo de .. y de un hard link hacia otro archivo. El test de symlink se ejecuta en Unix.
- Migración de una SQLite inicializada por T2 → los cinco ítems conservaron su documento byte a byte y PRAGMA foreign_key_check quedó limpio.

## Criterio de aceptación

- [x] La demo por navegador sirve las tareas reales con estado y agente.
- [x] Editar la copia actualiza el ítem en menos de dos segundos y emite item.moved.
- [x] La pregunta detectada se puede responder por API y se agrega al archivo de respuestas de la copia.
- [x] Check completo verde.
- [x] Rama publicada y PR #10 abierto contra main.

## Ruta de demo

- Paso 6 · Verificados tablero, actores, runs, pregunta y respuesta por API. La integración de la vista y el envío al celular quedan en sus tareas.

## Atajos tomados

Ninguno.

## Preguntas abiertas

- Integrar origin/main en feat/t8-bridge cuando PR #8 entre. T2 #5 ya está integrado.

## Limpieza

- Worktree limpio. Servidores y ventanas de prueba detenidos. Copias y SQLite temporales eliminadas. .env.local de la demo retirado. La aplicación solo agregó respuestas en la copia de prueba.
