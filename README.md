# Orbit

**El espacio de trabajo que se arma según tu oficio: un asistente hace el trabajo, no solo te da una hoja en blanco.**

> Hackatón del 10 al 12 de diciembre de 2026. App de escritorio (Tauri 2 + Rust + React). Datos locales. **Demo ficticia, rotulada como ficticia.**

## Descargar

En [GitHub Releases](https://github.com/MarcozVD/orbit/releases) encontrarás el instalador de Orbit para Windows 10/11 x64, el panel Orbit Lite para Deska y las instrucciones de instalación.

## Video

[![Teaser de Orbit: le hablas, calcula el plazo y muestra de dónde sale la fecha](docs/assets/orbit-teaser.jpg)](docs/assets/orbit-teaser.mp4)

Teaser de 20 s hecho con /brag-slim. El video completo (2 min) se añade al enviar.

<!-- GIF: pendiente de la grabación final (tag demo-ok-video) -->

**Video (2 min):** `<pendiente de grabación>` <!-- sin verificar -->

## Arrancar con datos de ejemplo

Requisitos: **Windows 10/11**, Node ≥ 22, pnpm 10.33, Rust estable y las dependencias de Tauri 2 (WebView2). Una vez instalado el entorno:

```sh
pnpm install --frozen-lockfile
pnpm demo
```

`pnpm demo` (= `cargo run -p cli -- demo`) escribe datos ficticios en `data/orbit.sqlite`, arranca la API local en `127.0.0.1:8765` y abre la app. Para verla en el navegador: `cargo run -p cli -- demo --ui`. <!-- sin verificar: no ejecutado en esta pasada -->

## Qué es real y qué no

**Real, en `main` (`5eca9b3`; última puerta registrada: `scripts/check.sh` EXIT 0 y 295/295 pruebas de escritorio, verificada el 12 dic):**

| Pieza | Qué hace |
|---|---|
| App Tauri + núcleo Rust + SQLite | Ítems, espacios, proyectos, eventos y API local con token |
| Onboarding por oficio | «soy abogada litigante» arma el espacio, el vocabulario y las reglas del perfil |
| Motor de vencimientos | Calendario judicial colombiano, festivos, vacancia, días excluidos, cálculo con norma y fuente |
| Asistente | Chat real con Groq (`openai/gpt-oss-120b`) y herramientas que crean ítems, calculan plazos y agendan; **Dictar** transcribe con Whisper de Groq y **Hablar** responde con la voz local del sistema (un resumen, sin nombres ni notas) |
| Avisos | Motor de avisos, tarjeta Sí/No/Otra hora, notificación nativa de Windows y horas de silencio |
| Agentes y Flujos | Cadena real de 5 agentes (Conversador, Lector, Sintetizador, Clasificador, Planificador) que propone y, tras confirmar, escribe; el tablero lee la `.team/` **real** de este repo por el puente de archivos y responder escribe `.team/respuestas.md` |
| MCP | `orbit mcp` expone el tablero por stdio a Claude Code / Claude Desktop |
| Deska | Panel Orbit Lite con `compute_deadline`, `list_today` y `add_item`, más ZIP de publicación |
| Perfiles | Abogado, estudiante, contador y médica, con módulos y datos propios |

**No está construido (no se presenta como hecho):**

- **Google Calendar, Outlook e ICS**: sale «próximamente» en Configuración; no conecta nada (D48, H80).
- **Telegram**: **no es canal de Orbit**. Solo lo usa el equipo de agentes para avisar a la persona (D43).
- **Code Mode** y **onboarding conversacional**: placeholders en `crates/sandbox` (H83); la salida hablada ya existe con la voz local del sistema, pero no con voz natural.
- **Landing publicada**: `apps/landing` está construida y sus planes enlazan a la beta; falta publicarla y fijar su URL (H60).
- **Deska real**: el panel se verificó fuera de Deska; falta la prueba en la app (H69).
- **macOS/Linux**: solo se probó en Windows.

**Simulado o limitado en la demo** (detalle en `.team/HUECOS.md` y `docs/DEMO-GUION.md`): el aviso de las 07:30 se dispara con `POST /api/notices/tick` (demo/debug o `ORBIT_DEMO=1`, H72) y los toasts nativos se atribuyen a la consola en un build de desarrollo: grabar con el build instalado (H71). El seed ya calcula el recurso Pérez relativo a hoy (H100) y las cadenas de los pasos 3 y 5 se ejecutaron con el modelo real el 12 dic (H96/H97/H103). Sigue sin observarse el toast nativo de Windows (H101) y sin probarse el panel dentro de Deska (H69).

## Futuro

Lo que sigue, en el orden en que lo mostraríamos en 10 s. Nada de esto está terminado; el estado dice hasta dónde llega hoy.

| # | Qué viene | Estado |
|---|---|---|
| 1 | **Sincronización entre dispositivos** (plan Pro): escritorio, web y móvil con CRDT y servidor opcional o autoalojado. | diseñado (`docs/IDEA.md` §18) |
| 2 | **Redactor y Verificador**: dos agentes más en la cadena; el Verificador contrasta cálculos y duplicados y el Redactor escribe el borrador. | registrados y desactivados, «Próximamente» en la app |
| 3 | **Code Mode**: la API de Orbit como TypeScript dentro de un sandbox QuickJS local, en modo ensayo con vista previa antes de aplicar. | diseñado; `crates/sandbox` es un placeholder |
| 4 | **Google Calendar y Outlook en dos vías**: leer tu agenda para saber cuándo estás libre y escribir allí los bloques de Orbit. | diseñado; hoy solo «próximamente» en Configuración |
| 5 | **Voz natural y modelo local de texto**: una voz más humana y seguir trabajando sin conexión con un modelo en tu equipo. | en parte: ya hay dictado y voz local del sistema; la voz natural y el modelo local están diseñados |
| 6 | **Nube de cuentas, planes y equipos**: registro, Gratis/Pro/Equipos, asientos, roles, cuotas y facturación de prueba. | código listo en `apps/cloud` (13 pruebas); el despliegue quedó incompleto y en pausa (D87), sin conectar con la app |
| 7 | **Mods, widgets y marketplace**: widgets como Spotify y clima, SDK de mods y perfiles y plantillas publicados por la comunidad y los gremios. | diseñado (`docs/IDEA.md` §16) |
| 8 | **Workflows ampliados**: los flujos actuales (editor visual y flujos aprendidos) suman YAML, lenguaje natural y disparadores externos. | en parte: editor visual y flujos aprendidos ya funcionan; el resto está diseñado |

## Cómo lo construimos con agentes

Orbit lo construyó un equipo de **7 agentes + líder** en tres harnesses (Claude Code, Codex y OpenCode), coordinados solo con archivos en [`.team/`](.team/): plan, decisiones, briefs, handoffs, QA y registro de huecos. Ese mismo equipo aparece dentro de Orbit por el puente de archivos.

La evidencia —roles, modelos, tareas por agente, vueltas de corrección, decisiones, recortes y huecos— está en **[`docs/AGENTES.md`](docs/AGENTES.md)**, con las cifras sacadas de `.team/log.md` y de los handoffs.

## Perfiles disponibles

| Perfil | Módulos propios (ejemplos) |
|---|---|
| Abogado | Procesos, Poderdantes, Audiencias, Ficha 360, Semáforo, términos CGP |
| Estudiante | Materias, Entregas, Semana académica, plan de estudio |
| Contador | Clientes, Obligaciones, Matriz DIAN (2026), Ficha 360 |
| Médica | Agenda, Pacientes (iniciales), Controles, Ficha 360 |

## Conexiones

- **Asistente (LLM en la nube)**: Groq; clave en el llavero del sistema, nunca en la webview. El plan gratis del producto prevé conectar tu propio modelo (D49).
- **MCP por stdio**: ver más abajo.
- **Puente de archivos**: cualquier orquestador que escriba `.team/` reporta en Agentes.
- **Deska**: panel de la comunidad; ver más abajo.
- **No incluidos**: Google Calendar, Outlook, ICS, Telegram, sync entre dispositivos.

## Usar Orbit desde tu agente

Abre la app de Orbit y compila la CLI con `cargo build -p cli`. Usa la ruta absoluta de `target/debug/orbit.exe` en Windows o `target/debug/orbit` en macOS y Linux.

En **Claude Code**:

```sh
claude mcp add --transport stdio orbit -- C:/ruta/a/orbit/target/debug/orbit.exe mcp
claude mcp list
```

En **Claude Desktop**, añade a `mcpServers` y reinicia:

```json
{
  "mcpServers": {
    "orbit": {
      "command": "C:/ruta/a/orbit/target/debug/orbit.exe",
      "args": ["mcp"]
    }
  }
}
```

La CLI lee `api.token` de la instalación de escritorio. Si Orbit usa otra base, configura `ORBIT_DB_PATH` con la misma ruta absoluta en el cliente; si cambiaste el puerto, `ORBIT_API_PORT`. En Claude Code se pasan con `--env NOMBRE=valor` antes de `--`; en Claude Desktop, en `env`.

Prueba «¿Qué vence esta semana?». El agente puede leer el tablero, crear y mover ítems, consultar el plan del día, calcular un término desde `start_date` y `rule_id`, y enviar preguntas al apartado Agentes. [Claude Code por stdio](https://code.claude.com/docs/en/mcp#option-3-add-a-local-stdio-server) · [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers).

## Orbit en Deska

Orbit Lite calcula vencimientos del calendario judicial colombiano y guarda pendientes para Hoy (hora de Bogotá). Funciona sin servidor Orbit y conserva los pendientes en el almacenamiento del panel.

1. Instala Deska con paneles de la comunidad (1.26 o posterior) y MCP de paneles (SDK 4).
2. Desde la raíz de Orbit: `pnpm install --frozen-lockfile` y `pnpm --filter orbit-deska build`. La carpeta para cargar es `apps/deska/dist/`.
3. En Deska: **Marketplace → Tuyos → Mis paneles → Crear un panel → Cargar una carpeta**. Selecciona `apps/deska/dist/`, donde está `panel.json`.
4. Para probar el MCP, abre una tarea supervisada local y permite las acciones del panel. Pide calcular cuándo vence una reposición iniciada el 7 de diciembre de 2026: el agente descubre el panel con `panels_connected` y llama `panel_action` con `action: "compute_deadline"` e `input: { "start_date": "2026-12-07", "rule_id": "reposicion" }`. Resultado esperado: `2026-12-11`.

`compute_deadline` y `list_today` leen datos; `add_item` guarda `{ "title": "Revisar el expediente" }`. [Guía de Deska](https://www.deska.dev/docs/panel-debugging) · [MCP para paneles](https://deska.dev/es/docs/panel-mcp).

Para archivar o compartir: `pnpm --filter orbit-deska run package` deja `apps/deska/orbit-lite.zip` con `panel.json` en la raíz. [Formato del paquete](https://www.deska.dev/docs/panel-manifest).

## Documentación

- [`docs/IDEA.md`](docs/IDEA.md) — el producto completo y el roadmap.
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — lo construido, con diagrama.
- [`docs/AGENTES.md`](docs/AGENTES.md) — el equipo que lo construyó, con cifras.
- [`docs/DEMO-GUION.md`](docs/DEMO-GUION.md) — guion del video y planes B.
- [`docs/PERFILES.md`](docs/PERFILES.md) — perfiles y módulos.
- [`docs/ORBIT-POR-OFICIO.md`](docs/ORBIT-POR-OFICIO.md) — cómo lo usaría un abogado, un ingeniero de sistemas, un estudiante, un contador o una médica, y qué de eso existe hoy.
- [`docs/adr/`](docs/adr/) — decisiones grandes, una por archivo.
- [`.team/HUECOS.md`](.team/HUECOS.md) — lo que falta, por severidad.

## Stack y estructura

| Capa | Tecnología |
|---|---|
| Escritorio | Tauri 2 |
| Núcleo | Rust: tokio, axum, sqlx + SQLite, `rmcp`, `notify`, chrono, serde |
| Interfaz | React + TypeScript + Tailwind + shadcn; GSAP para transiciones |
| Asistente | Groq (`openai/gpt-oss-120b` y `whisper-large-v3`) |
| Monorepo | pnpm workspaces + Cargo workspace |

```
/apps/desktop          → Tauri + React
/apps/deska            → panel Orbit Lite para Deska
/apps/landing          → página pública (sin publicar)
/crates
  /core /store /events /rules /api /mcp /bridge /notify /llm /voice /sandbox /cli
/packages/shared       → tipos generados, cliente, i18n, paquetes de perfil
/packages/ui           → componentes compartidos y asistente
/rules                 → festivos, vacancia y reglas por perfil (datos)
/docs                  → producto, arquitectura, agentes, guion, ADRs
/.team                 → plan, decisiones, handoffs y bitácora del equipo
```

## Limitaciones conocidas

- Solo Windows probado; el empaquetado MSI/NSIS no se verificó en esta pasada.
- El seed es ficticio; el cálculo del recurso Pérez ya se ancla a una fecha relativa a hoy (H100 cerrado en T58).
- Los pasos 3 y 5 se ejecutaron con el modelo real el 12 dic; quedan H101 (toast nativo sin observar) y H102 (filtro por perfil en la interfaz) en la ruta, con plan B por paso en el guion.
- Sin Google/ICS, sin sync, sin app móvil.
- La API local no tiene límite de frecuencia (H12) y la CSP del shell sigue en `null` (H9).
- Datos de reglas (festivos, DIAN) pendientes de validación profesional (H4, H108).

## Licencia

`<TBD>`
