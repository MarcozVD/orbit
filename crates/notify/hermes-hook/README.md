# Gancho de Telegram para Orbit (Hermes)

Orbit **no** hace polling de su propio bot: el gateway de Hermes es el único dueño del token
(D12). Este gancho se carga **dentro del gateway** y, por cada mensaje entrante, reenvía a la API
local de Orbit las respuestas del contrato §11:

```
SÍ <bloque>     → { "answer": "yes",   "block_id": "<bloque>" }
NO <bloque>     → { "answer": "no",    "block_id": "<bloque>" }
OTRA <bloque>   → { "answer": "other", "block_id": "<bloque>" }
```

El `<bloque>` es el `proposed_block.id` que aparece en el mensaje del aviso (el mismo que ya
manda `crates/notify`). El gancho busca el aviso **sin responder** cuyo bloque coincide y llama a
`POST /api/notices/:id/respond`; el resto del flujo (crear el `time_block`, emitir
`block.scheduled`) es el de T13 y no se reimplementa aquí.

## Qué garantiza (L4.2, L4.6, L4.12)

- Solo chats de la lista `chat_ids` del archivo de configuración; el resto se ignora.
- Solo la gramática exacta; nada de texto libre y nada se ejecuta.
- Un id desconocido o ya respondido no llega a la ruta de respuesta (y la API devolvería `409`).
- El token local vive en un archivo privado (`%LOCALAPPDATA%\orbit\hermes-hook.json`), con ACL
  del usuario; el gancho nunca lo imprime y no escribe nada por stdout.
- La API tiene que ser local (`http://127.0.0.1`, `localhost` o `::1`).

## Instalación (Windows)

```powershell
pwsh -File crates/notify/hermes-hook/install.ps1 -Chat <tu chat id> -Profile equipo
```

El chat y el token se eligen siempre de forma explícita: `-Chat <id>` (o
`ORBIT_TELEGRAM_CHATS`, separados por comas) y el token de `-TokenFile <ruta>` (por defecto el de
la app Tauri) o de la variable de entorno `ORBIT_API_TOKEN`. **Ningún dato real está en el
repositorio.**

Perfiles de Hermes:

| `-Profile` | Carpeta del gancho |
|---|---|
| *(vacío)* | `%LOCALAPPDATA%\hermes\hooks\orbit-telegram` |
| `equipo` | `%LOCALAPPDATA%\hermes\profiles\equipo\hooks\orbit-telegram` |

En un gateway multiperfil el gancho se carga la primera vez que un evento ocurre **dentro de ese
perfil**; con `profile_routes` el chat de la persona cae en `equipo`, así que el gancho va en
`profiles/equipo/hooks/`. Reinicia el gateway (`hermes gateway restart`, o Ctrl+C y
`hermes gateway run`) para que lo cargue.

## Desinstalación (Windows)

```powershell
pwsh -File crates/notify/hermes-hook/uninstall.ps1 -Profile equipo
```

Borra la carpeta del gancho y su configuración privada (con `-KeepConfig` conserva el token).
Reinicia el gateway después.

## Dónde vive cada cosa (para la revisión de seguridad)

| Cosa | Ruta |
|---|---|
| Gancho instalado | `%LOCALAPPDATA%\hermes\profiles\equipo\hooks\orbit-telegram\` (`HOOK.yaml` + `handler.py`) |
| Configuración con el token | `%LOCALAPPDATA%\orbit\hermes-hook.json` (ACL del usuario; **fuera del repo**) |
| Alternativa por entorno | `ORBIT_API_URL`, `ORBIT_API_TOKEN`, `ORBIT_TELEGRAM_CHATS` (separados por comas) |
| Token de la app | `%LOCALAPPDATA%\app.orbit.desktop\api.token` (app Tauri); `data/api.token` / `.env.local` en `demo --ui` |

El **código** del gancho no contiene ningún token: lo lee al ejecutarse de la configuración o del
entorno. El token local es el de la API (`data/api.token` junto a la base de datos de la app; en
modo navegador, el `VITE_ORBIT_TOKEN` de `apps/desktop/.env.local`). Nunca lo pegues en `.team/`
ni en un handoff.

## Pruebas

```powershell
python -m unittest discover -s crates/notify/hermes-hook/tests -v
```

Cubren el parser, el filtro de chat y el flujo completo contra un servidor HTTP simulado.

## Configuración (archivo privado)

```json
{
  "api_url": "http://127.0.0.1:8765",
  "token": "<64 hex>",
  "chat_ids": ["<tu chat id>"],
  "hermes_target": "telegram"
}
```

`hermes_target` queda para futuras confirmaciones de vuelta; hoy el gancho no envía mensajes.
