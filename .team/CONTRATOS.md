# Contratos entre áreas

> Los escribe y mantiene el integrador. Nadie los cambia por su cuenta (H8). Fuente: `docs/IDEA.md` §4 y §8.2.
> Fuente: `docs/IDEA.md` §6, §7.3, §13 y §14. Origen único de los tipos: `crates/core` → generados a `packages/shared/types` con `<ts-rs | specta>`.

## 1. Tipos del dominio
<Ítem, Espacio, Proyecto, Perfil, Actor, Agente, Run, Evento: campos, tipos y valores permitidos>

## 2. Catálogo de eventos
| Evento | Carga | Quién lo emite | Quién lo escucha |
|---|---|---|---|
| `item.creado` | | | |
| `item.movido` | | | |
| `run.iniciado` | | | |
| `run.progreso` | | | |
| `run.aprobacion_pedida` | | | |
| `run.aprobacion_resuelta` | | | |
| `run.finalizado` | | | |

## 3. API local
| Método | Ruta | Entrada | Salida | Errores |
|---|---|---|---|---|

Tiempo real: `<WebSocket /ws | eventos de Tauri>`

## 4. Herramientas MCP
| Herramienta | Parámetros | Respuesta |
|---|---|---|

## 5. Webhook genérico de agentes
`POST /api/agent-events` — <esquema, validación, autenticación local>

## 6. Puente de archivos
<carpeta vigilada, qué archivos lee (PLAN.md, log.md, handoffs), cómo mapea tareas → ítems, agentes → actores, estados → columnas>

## 7. Motor de vencimientos
<entrada, salida, formato del cálculo explicado, formato de las tablas en rules/ y de los casos de prueba>

## 8. Perfiles
<formato de un paquete de perfil: vocabulario, espacios, columnas, pre-acciones, reglas, vista inicial, prioridades de Hoy>

## 9. Aprobaciones remotas
<formato del token, caducidad, endpoint de respuesta, ntfy/Telegram>

## 10. Calendario
<mapeo ítem ↔ evento de Google, URL del feed ICS, qué se sincroniza en cada sentido>

## 11. Avisos proactivos
<tipos de aviso (resumen diario, vencimiento cercano, choque de agenda, pregunta pendiente), canales, horas de silencio, máximo por día, formato de la respuesta que crea un bloque>

## 12. Preguntas de agentes (dos vías)
<formato de una pregunta en el puente (`PREGUNTA … → @usuario` o `ESCALA`), ruta del archivo de respuestas y su formato (fecha, id, pregunta, respuesta, actor), herramienta MCP `preguntar_usuario`, endpoint `POST /api/questions`, estados (pendiente, respondida, caducada)>

## 13. Voz de salida
<qué textos se leen, interruptores "solo con audífonos" y "no leer nombres", motor de síntesis>

## 13b. Proveedores de modelo (trae tu propio modelo)
<proveedores soportados (API compatibles y locales), cómo se guarda y prueba la clave, qué funciones se apagan sin modelo, cómo se decide entre Code Mode y herramientas directas según el modelo conectado, indicador de "modelo conectado" en la interfaz>

## 14. Code Mode
<API `orbit` expuesta al sandbox (generada desde los tipos de core), herramientas `buscar_api(tema)` y `ejecutar(codigo, modo: ensayo|aplicar)`, formato de la vista previa (cambios propuestos), límites (tiempo, memoria, operaciones), umbral de ítems que convierte un script de agente en aprobación, formato de errores para que el modelo reintente>

## 15. Datos simulados
<cómo se marca un dato o agente simulado y cómo lo muestra la interfaz>

## Historial
| Fecha y hora | Cambio | Pedido por | Afecta a |
|---|---|---|---|
