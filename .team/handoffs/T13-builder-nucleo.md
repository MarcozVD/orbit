# T13 — builder-nucleo — HECHO

**Tiempo usado** · ~26 min de 150 · **Rama / commit** · feat/t13-notices / 1526692 (implementación a972481) · [PR #12](https://github.com/MarcozVD/orbit/pull/12) contra main.

## Qué se hizo

- D33 aplicado. NoticeId, Notice, NoticeKind, NoticeAnswer y ProposedBlock son aditivos en orbit-core. Tipos de TypeScript regenerados y reexportados. La rama incorpora main hasta b288fbb.
- crates/notify propone franjas de una hora de 08:00 a 18:00 en Bogotá. Usa los festivos de rules/, evita fines de semana y excluye eventos y bloques superpuestos, incluso con offsets distintos. Solo propone en años cubiertos por el calendario.
- El motor usa un reloj inyectable, evalúa avisos en el proceso de la API y silencia de 22:00 a 07:00. ORBIT_DIGEST_TIME configura el resumen en HH:MM de Bogotá y usa 08:00 por defecto. El resumen cuenta en el máximo de seis avisos diarios, y SQLite evita duplicados entre ticks concurrentes.
- GET /api/day-plan, GET /api/notices con filtros kind y answered, y POST /api/notices/:id/respond. SÍ reserva el bloque y registra item.created y block.scheduled en la misma transacción. La reserva vuelve a verificar el vencimiento y las colisiones. NO registra atención. OTRA devuelve hasta tres franjas. Una segunda respuesta devuelve 409.
- POST /api/notices/tick se monta en demo o debug y usa el mismo middleware L4.4. Su hora sirve de referencia a sus propios avisos de prueba. La API en operación normal usa el reloj del servicio.
- Migración aditiva 0013_notices.sql. Usé la versión 13 para conservar la numeración de T8. Avisos, cuota, respuestas y vínculo con el ítem del que nace cada bloque se guardan en el store.
- Canal InApp mediante NoticeChannel en crates/notify/src/channel.rs. Delivery entrega aviso, actor, fecha local, clave de deduplicación y marca de demo. InApp usa Store::publish_notice para reclamar cuota, persistir el aviso y emitir notice.sent. T9 puede implementar el trait con su transporte y preservar el control de duplicados.

## Evidencia

- Git Bash scripts/check.sh → exit 0. Build, pruebas Rust, Clippy con -D warnings, generación TypeScript sin diferencias, typecheck, ESLint y pruebas JS pasaron.
- Demo browser con SQLite temporal y puerto API 49390. Con el seed y un evento ocupado de 08:00 a 09:00, el plan del 09/12/2026 propuso las 09:00 para preparar el recurso que vencía el 10/12.
- Ticks autenticados del 09/12 a las 23:00 y 07:30. El primero no emitió; a las 07:30 se recibió una vez el aviso de Pérez vs. Gómez. SÍ creó el time_block con source assistant y vínculo con item:auto-perez.
- Pruebas de motor y API verifican cupo, carreras de ticks, festivos, hora de silencio, el texto del aviso, 3 alternativas, 409 al repetir respuesta y block.scheduled por WebSocket con actor y source_item_id.
- cargo test --release --target-dir target/t13-release --config profile.release.opt-level=0 -p api --test notices manual_tick_is_unavailable_in_regular_release_mode → 1 prueba verde. La ruta devolvió 404 en release regular con token válido.

## Criterio de aceptación

- [x] Plan del día con el seed, anterior al vencimiento y sin colisiones.
- [x] Tick a las 07:30 con un aviso; repetición idempotente y silencio a las 23:00.
- [x] SÍ crea el bloque y lo anuncia por WebSocket. OTRA ofrece tres franjas cuando hay espacio.
- [x] Pruebas específicas y check completo verdes.
- [x] PR abierto contra main.

## Ruta de demo

- Pasos 3 y 4 · Verificados el núcleo de planificación, aviso, respuesta y bloque. El recorrido completo depende de T18 para la vista, T9 para Telegram y T7 para sincronización de calendario.

## Atajos tomados

Ninguno.

## Preguntas abiertas

- QA de PR #12 y revisión de los tipos aditivos D33 por el integrador.

## Limpieza

- Worktree limpio, servidor y watcher de prueba detenidos. Base temporal y .env.local de demo retirados. T13 mantiene su caché de release bajo target/.

## Tejido con T8

- PR #12 actualizado a `b71df17` tras integrar `origin/main` (`784714d`). API y demo sirven puente, preguntas, plan del día y avisos desde el mismo servidor. El arranque ejecuta la caducidad de preguntas y el motor de avisos. Tauri conserva `bind_with_bridge` y el demo mantiene el tick manual autenticado.
- `StoreError::Conflict` conserva el 409 de preguntas. Avisos mantiene `NoticeConflict` para sus propios 409.
- `scripts/check.sh` salió con código 0 (62 pruebas Rust, 12 JS, Clippy, tipos generados, typecheck y lint). La prueba HTTP del puente comprueba también que el mismo token permite listar avisos y que la respuesta duplicada sigue devolviendo 409.
- Push verificado. Pendiente repetición rápida de QA sobre este commit y merge del integrador.
