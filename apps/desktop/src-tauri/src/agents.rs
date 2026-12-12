use agentd::local::{self, LocalIssuer};
use serde::Serialize;
use tauri::{Manager, State, WebviewWindow};

pub struct DesktopAgents(Result<(String, LocalIssuer), String>);

#[derive(Serialize)]
pub struct AgentSession {
    base_url: String,
    token: String,
}

#[tauri::command]
pub fn agent_registry() -> Vec<agentd::agents::AgentInfo> {
    agentd::agents::registry()
}

#[tauri::command]
pub fn agent_session(
    window: WebviewWindow,
    agents: State<'_, DesktopAgents>,
) -> Result<AgentSession, String> {
    if window.label() != "main" {
        return Err("Abre el asistente en la ventana principal de Orbit.".into());
    }
    let (base_url, issuer) = agents.0.as_ref().map_err(Clone::clone)?;
    Ok(AgentSession {
        base_url: base_url.clone(),
        token: issuer
            .token()
            .map_err(|_| "No se pudo iniciar la sesión local de agentes.")?,
    })
}

pub fn start(app: &tauri::App) {
    let result = tauri::async_runtime::block_on(start_service(app));
    app.manage(DesktopAgents(result));
}

async fn start_service(app: &tauri::App) -> Result<(String, LocalIssuer), String> {
    let directory = local::config_directory().ok_or("No se encontró la carpeta de usuario.")?;
    let data = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "No se encontró la carpeta de datos de Orbit.")?;
    std::fs::create_dir_all(&data).map_err(|_| "No se pudo crear la carpeta de datos de Orbit.")?;
    let secret = api::read_or_create_token(&data.join("agentd.token"))
        .map_err(|_| "No se pudo preparar el secreto local de agentes.")?;
    let mut config = local::configuration(&directory)
        .map_err(|_| "Revisa agentd.local.toml en la carpeta de Orbit.")?;
    if config.rules_dir.is_none() {
        config.rules_dir = super::rules_directory(app).ok();
    }
    // Each app instance owns its service; a standalone process can still use port 8787.
    local::address(&config.bind).map_err(|_| "Los agentes deben escuchar en 127.0.0.1.")?;
    config.bind = "127.0.0.1:0".into();
    let (listener, router, issuer) =
        local::prepare(config, &directory, &secret)
            .await
            .map_err(|_| {
                "No se pudo iniciar el servicio de agentes. Revisa agentd.local.toml y agentd.env."
            })?;
    let address = listener
        .local_addr()
        .map_err(|_| "No se pudo abrir el puerto de agentes.")?;
    tauri::async_runtime::spawn(async move {
        if let Err(error) = local::serve(listener, router).await {
            eprintln!(
                "orbit-desktop: local agent service stopped ({})",
                error.kind()
            );
        }
    });
    Ok((format!("http://{address}"), issuer))
}
