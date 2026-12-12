//! Entry point: load the configuration, build the state and serve.
//!
//! `agentd [--config agentd.toml]`. The server refuses to start when the token verification
//! material or the key *names* are wrong; a level without a key starts with a warning and honest
//! 503 answers instead of pretending to work.

use std::path::PathBuf;

use agentd::{config::Config, http, local, state::AppState};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), local::LocalError> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .json()
        .init();

    let mut args = std::env::args().skip(1).peekable();
    let is_local = args.next_if(|arg| arg == "--local").is_some();
    if is_local {
        let directory = local::config_directory().ok_or("No se encontró la carpeta de usuario.")?;
        let config = match (args.next(), args.next(), args.next()) {
            (None, None, None) => local::configuration(&directory)?,
            (Some(flag), Some(path), None) if flag == "--config" => {
                Config::load(&PathBuf::from(path)).map_err(|_| "Revisa agentd.local.toml.")?
            }
            _ => return Err("uso: agentd --local [--config agentd.local.toml]".into()),
        };
        let secret = std::env::var("AGENTD_LOCAL_SECRET")
            .map_err(|_| "Falta AGENTD_LOCAL_SECRET para ejecutar agentd por separado.")?;
        let (listener, router, _) = local::prepare(config, &directory, &secret).await?;
        tracing::info!(bind = %listener.local_addr()?, "agentd local listening");
        axum::serve(listener, router)
            .with_graceful_shutdown(shutdown_signal())
            .await?;
        return Ok(());
    }

    let path = match (args.next(), args.next(), args.next()) {
        (None, None, None) => {
            PathBuf::from(std::env::var("AGENTD_CONFIG").unwrap_or_else(|_| "agentd.toml".into()))
        }
        (Some(flag), Some(path), None) if flag == "--config" => PathBuf::from(path),
        _ => {
            eprintln!("uso: agentd [--config agentd.toml]");
            std::process::exit(2);
        }
    };

    let config = Config::load(&path)?;
    if config.auth.alg.eq_ignore_ascii_case("HS256") {
        return Err("HS256 requiere --local y escucha solo en 127.0.0.1.".into());
    }
    // Compose publishes the port on host loopback and overrides the bind inside the container.
    let bind = std::env::var("AGENTD_BIND").unwrap_or_else(|_| config.bind.clone());
    let state = AppState::build(config)?;
    let ready = state.router.status();
    for level in &ready {
        if level.ready {
            tracing::info!(level = level.level, targets = ?level.configured, "model level ready");
        } else {
            tracing::warn!(
                level = level.level,
                missing = ?level.missing_keys,
                "model level has no key; requests that need it will answer 503"
            );
        }
    }

    let listener = tokio::net::TcpListener::bind(&bind).await?;
    tracing::info!(bind = %bind, "agentd listening");
    axum::serve(listener, http::router(std::sync::Arc::new(state)))
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut signal) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            let _ = signal.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("shutting down");
}
