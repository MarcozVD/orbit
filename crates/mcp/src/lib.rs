//! Orbit's stdio MCP surface. All data flows through the authenticated loopback API.
mod local;
mod tools;

use anyhow::Result;
use rmcp::{transport::stdio, ServiceExt};

pub async fn serve_stdio() -> Result<()> {
    let api = local::LocalApi::from_session()?;
    tools::OrbitTools::new(api)
        .serve(stdio())
        .await?
        .waiting()
        .await?;
    Ok(())
}
