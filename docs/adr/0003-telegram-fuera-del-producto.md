# ADR 0003 — Telegram no es parte de Orbit

- **Decisión:** D43 (10 dic 2026, 18:52)
- **Estado:** vigente (reemplaza D7 y D12 para la app)

## Contexto
La idea inicial (D7, D12) era avisar y aprobar desde el celular por Telegram, a través del gateway de Hermes. Eso mezclaba el canal del equipo con el producto y dejaba un id de chat personal en el repositorio (D42).

## Decisión
Telegram **solo** es el canal del equipo de agentes para avisar a la persona. Orbit no lo usa. Los avisos del producto son:
- notificación nativa de Windows (`tauri-plugin-notification`, aprobado);
- respuesta dentro de la app (tarjeta Sí/No/Otra hora y Sileo).

El PR #18 (T9) no se fusiona; se rescatan `NoticeKind::Reminder` y `schedule_reminder` sin Telegram. Se desinstala el gancho de Hermes y se borra su archivo de token.

## Consecuencia
- `README.md` no puede presentar Telegram como conexión de la app (H79, corregido en T46).
- El video no muestra celular en los pasos 3, 4 ni 6.
- Queda una rama local con el id de chat en su historial; borrarla es decisión de la persona (H78).
- El equipo sigue recibiendo avisos por Telegram: eso no es producto.

## Enlaces
`.team/DECISIONES.md` D7, D12, D42, D43, D64 · `.team/HUECOS.md` H78, H79
