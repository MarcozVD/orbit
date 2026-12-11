# T2 — builder-nucleo — HECHO

**Tiempo usado** · ~36 min de 180, incluida D27 · **Rama / commit** · feat/t2-core / 37578ff · [PR #5](https://github.com/MarcozVD/orbit/pull/5) contra main.

## Qué se hizo

- SQLite con migración inicial y repositorios para Item, Space, Profile, Project, Calculation y Event. El evento se inserta en la misma transacción que el cambio y se publica en el bus tras el commit.
- API HTTP y WebSocket en 127.0.0.1. Token en cabecera, Host y Origin exactos, CORS para la interfaz de desarrollo y orígenes Tauri de §3. El token del escritorio se conserva en un archivo local con permisos de usuario. En navegador se crea apps/desktop/.env.local para la sesión, cubierto por .gitignore.
- Catálogo de perfiles en crates/store/data/profiles.json. Abogado y estudiante tienen paquetes con espacios, columnas y vocabulario. Contador y Médica aparecen con available: false. Médica usa el tipo custom del contrato.
- POST /api/deadlines/calculate devuelve una vista previa. POST /api/items/:id/deadlines/calculate persiste y enlaza el cálculo, y emite deadline.computed e item.updated. Los errores del motor emiten deadline.failed.
- Tauri inicia la API en setup y expone api_config con base_url y token. Los eventos nativos usan el nombre del catálogo y entregan el mismo Event que WebSocket.
- Excepción D27 completada en PR #1 / 047c64b y fusionada en feat/t2-core. PR #4 y PR #1 siguen abiertos. El PR #5 incorpora su historia.
- ORBIT_API_PORT permite cambiar el puerto (8765 por defecto). ORBIT_DB_PATH permite usar otra SQLite. El CLI usa data/orbit.sqlite en el repo por defecto. El escritorio usa su directorio local de aplicación por defecto. El CLI pasa su ruta al escritorio cuando arranca la demo.

## Evidencia

- Git Bash scripts/check.sh → exit 0. Compilación y 41 pruebas Rust, Clippy con -D warnings, regeneración TS sin diferencias, pnpm typecheck, lint y 3 pruebas JS.
- SQLite nueva mediante orbit seed dos veces → cuatro perfiles, seis espacios, cuatro proyectos, cinco ítems, un cálculo y trece eventos en ambas ejecuciones. PRAGMA foreign_key_check sin incidencias.
- cargo run --locked -p cli -- demo --ui con SQLite temporal → Vite 200. curl /api/items devuelve 200 con cinco ítems, 401 sin token y 403 con Host ajeno.
- target/debug/orbit-desktop.exe con SQLite temporal y Vite local → log «Orbit API listening at http://127.0.0.1:52504». GET /api/health y GET /api/items con autenticación devuelven 200.
- Pruebas HTTP aceptan el Origin exacto http://tauri.localhost aprobado por el líder y rechazan https://tauri.localhost.
- WebSocket e historial reciben el mismo item.created con actor person. Las pruebas de cálculo enlazan el caso (b), con vencimiento 2026-12-10 y exclusión de 2026-12-08 (holiday). La ruta de cálculo y la del ítem devuelven el mismo Calculation persistido.

## Criterio de aceptación

- [x] Check completo verde.
- [x] Ítems del seed servidos en modo navegador. HTTP 401, 403, 404 y 422 probados.
- [x] Caso (b) persistido y enlazado con la ruta de ítem aprobada en §3.
- [x] Evento item.created con actor en historial y WebSocket.
- [x] Arranque automático de la API desde Tauri. Evidencia en el log anterior.
- [x] Rama publicada y PR abierto contra main, pendiente de QA.

## Ruta de demo

- Paso 2 · Verificados el catálogo y la aplicación del perfil con sus espacios.
- Paso 3 · Verificados alta del ítem, cálculo real de T3 y consulta de su explicación persistida.
- Paso 5 · Verificadas las materias Cálculo II e Ingeniería de Software en el seed.
- Pasos 2–6 completos · Pendientes de las integraciones y la interfaz de sus respectivas tareas.

## Atajos tomados

| Ubicación | Qué se dejó | Por qué | Cómo taparlo |
|---|---|---|---|
| crates/api/src/lib.rs | Listados completos mediante un HUECO de paginación | Atajo autorizado en el brief | Añadir paginación a los listados cuando crezcan |
| crates/store/data/profiles.json | Contador y Médica solo como próximos perfiles | Alcance del brief | Crear paquetes y activar los perfiles cuando estén listos |

## Preguntas abiertas

- Montaje de llm::router en /api/assistant/*. Pendiente de que T5 publique crates/llm. El contrato de cálculo por ítem ya está disponible.
- Empaquetado Windows y pasos completos del video pendientes de QA. Probados el arranque Tauri de desarrollo y el Origin de producción por HTTP.

## Limpieza

- Worktrees de T2 y T3 limpios. Procesos de prueba detenidos. SQLite temporales eliminadas y apps/desktop/.env.local retirado. Tokens excluidos del log y del PR.
