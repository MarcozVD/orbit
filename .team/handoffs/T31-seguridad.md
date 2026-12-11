# T31 — revisor-seguridad (L4, L3.4) — feat/t31-quiet-hours @ 668887d

crates/api/src/security.rs:70 · L4.4 · MAYOR · La lista de métodos del preflight CORS solo admite GET|POST|PATCH|DELETE (y Allow-Methods en la línea 117 igual). El nuevo `PUT /api/settings/quiet-hours` es la primera ruta PUT: desde la webview/Vite (origen distinto del API) el OPTIONS devuelve 403 y el guardado falla en la app real. Los tests de API (reqwest sin Origin) y el recorrido con `--disable-web-security` no lo detectan. · Arreglo: añadir "PUT" a la lista del preflight y a Allow-Methods (sigue exigiendo host/origen permitidos y token), o cambiar la ruta a PATCH/POST; añadir un test de preflight con Origin permitido.
crates/store/src/settings.rs:15 · L4.x · MENOR · Si el documento guardado queda corrupto/fuera de rango (edición manual de la BD), `quiet_hours()` devuelve error en cada tick del motor de avisos en vez de caer al default. · Arreglo opcional: validar al leer y usar el default.

Verificado sin hallazgos:
- Guard: la ruta está antes de la capa `security::check` (token constante en tiempo, Host/Origin, 401 sin token; test lo cubre). Solo localhost.
- Entrada: `QuietHours` tipada (u8, bool), JsonRejection -> 400, horas >23 o iguales -> 422, límite de cuerpo 1 MiB.
- Migración 0014: solo CREATE TABLE, no destructiva. SQL parametrizado (bind), clave constante; el usuario solo aporta JSON serializado.
- L4.10: desactivar solo afecta a `in_quiet_hours` (toast nativo/diferidos); no toca guard, token ni el resto de protecciones. Avisos sin datos nuevos; la ruta devuelve únicamente el ajuste.
No verificado: ventana Tauri nativa y preflight real (no ejecutado; deducido del código).

RECHAZADO (1 MAYOR: PUT bloqueado por el preflight; tras corregirlo, re-revisar solo security.rs).

## Ronda 2 — 148ead8 (git diff 668887d..148ead8)
- MAYOR security.rs:70/117 · CERRADO: "PUT" añadido al preflight y a Allow-Methods. El chequeo de Host/Origin sigue antes del de método y el token se sigue exigiendo tras el preflight; no se ensancha nada más. Prueba nueva `a_browser_preflight_accepts_put_from_the_ui_origin` (204, Allow-Origin reflejado, PUT en Allow-Methods).
- Origin no permitido: no se añadió prueba nueva en settings.rs, pero `crates/api/tests/http.rs:56` ya rechaza `https://outside.example` y el código de ese rechazo no cambió. Aceptable.
- MENOR settings.rs · CERRADO: JSON corrupto o fuera de rango/iguales cae al default con `tracing::warn!` (sin datos sensibles); pruebas para ambos casos. `save` sigue validando.
No ejecuté las pruebas; revisión por lectura del diff.

APROBADO (ronda 2)
