use std::{env, path::PathBuf, time::Duration};

use anyhow::{anyhow, bail, Context, Result};
use reqwest::{header::HeaderValue, redirect::Policy, Client, Method, Url};
use rmcp::model::ErrorData as McpError;
use serde::de::DeserializeOwned;
use serde_json::Value;

const MAX_RESPONSE_BYTES: usize = 8 * 1024 * 1024;

#[derive(Clone)]
pub(crate) struct LocalApi {
    client: Client,
    base: Url,
    token: HeaderValue,
}

impl LocalApi {
    pub(crate) fn from_session() -> Result<Self> {
        let path = token_path()?;
        let token = api::read_token(&path).with_context(|| {
            format!(
                "Inicia Orbit y comprueba que exista el archivo privado {}",
                path.display()
            )
        })?;
        Self::new(api::configured_port()?, &token)
    }

    pub(crate) fn new(port: u16, token: &str) -> Result<Self> {
        if port == 0 {
            bail!("ORBIT_API_PORT debe indicar el puerto de la sesión de Orbit");
        }
        if token.len() != 64 || !token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            bail!("El archivo de token de Orbit no tiene el formato esperado");
        }
        let mut token = HeaderValue::from_str(token)?;
        token.set_sensitive(true);
        let client = Client::builder()
            .no_proxy()
            .redirect(Policy::none())
            .timeout(Duration::from_secs(8))
            .build()?;
        let base = Url::parse(&format!("http://127.0.0.1:{port}"))?;
        Ok(Self {
            client,
            base,
            token,
        })
    }

    pub(crate) async fn get<T: DeserializeOwned>(
        &self,
        route: &[&str],
        query: &[(&str, &str)],
    ) -> Result<T, McpError> {
        self.send(Method::GET, route, query, None).await
    }

    pub(crate) async fn post<T: DeserializeOwned>(
        &self,
        route: &[&str],
        body: Value,
    ) -> Result<T, McpError> {
        self.send(Method::POST, route, &[], Some(body)).await
    }

    async fn send<T: DeserializeOwned>(
        &self,
        method: Method,
        route: &[&str],
        query: &[(&str, &str)],
        body: Option<Value>,
    ) -> Result<T, McpError> {
        let mut url = self.base.clone();
        url.path_segments_mut()
            .map_err(|()| McpError::internal_error("Ruta local inválida", None))?
            .clear()
            .extend(route);
        let mut request = self
            .client
            .request(method, url)
            .query(query)
            .header("X-Orbit-Token", &self.token);
        if let Some(body) = body {
            request = request.json(&body);
        }
        let mut response = request.send().await.map_err(|_| {
            McpError::internal_error("Orbit no respondió en el puerto local de esta sesión", None)
        })?;
        let status = response.status();
        let mut bytes = Vec::new();
        while let Some(chunk) = response
            .chunk()
            .await
            .map_err(|_| McpError::internal_error("No se pudo leer la respuesta de Orbit", None))?
        {
            if bytes.len() + chunk.len() > MAX_RESPONSE_BYTES {
                return Err(McpError::internal_error(
                    "La respuesta de Orbit es demasiado grande",
                    None,
                ));
            }
            bytes.extend_from_slice(&chunk);
        }
        if !status.is_success() {
            let fallback = format!("Orbit respondió HTTP {}", status.as_u16());
            let payload: Option<Value> = serde_json::from_slice(&bytes).ok();
            let message = payload
                .as_ref()
                .and_then(|value| value.get("error"))
                .and_then(Value::as_str)
                .filter(|text| {
                    text.len() <= 1024
                        && self.token.to_str().is_ok_and(|token| !text.contains(token))
                })
                .unwrap_or(&fallback);
            let details = Some(serde_json::json!({"http_status": status.as_u16()}));
            return Err(if status.is_client_error() {
                McpError::invalid_params(message.to_owned(), details)
            } else {
                McpError::internal_error(fallback, details)
            });
        }
        serde_json::from_slice(&bytes)
            .map_err(|_| McpError::internal_error("Respuesta inesperada de Orbit", None))
    }
}

fn token_path() -> Result<PathBuf> {
    if let Some(value) = env::var_os("ORBIT_DB_PATH") {
        if value.is_empty() {
            bail!("ORBIT_DB_PATH está vacío");
        }
        return Ok(std::path::absolute(PathBuf::from(value))?.with_file_name("api.token"));
    }
    let base = if cfg!(target_os = "windows") {
        env_path("LOCALAPPDATA")
    } else if cfg!(target_os = "macos") {
        env_path("HOME").map(|path| path.join("Library/Application Support"))
    } else {
        env_path("XDG_DATA_HOME")
            .filter(|path| path.is_absolute())
            .or_else(|| env_path("HOME").map(|path| path.join(".local/share")))
    };
    Ok(base
        .ok_or_else(|| {
            anyhow!("No se encontró el directorio de datos de Orbit. Configura ORBIT_DB_PATH")
        })?
        .join("app.orbit.desktop/api.token"))
}

fn env_path(name: &str) -> Option<PathBuf> {
    env::var_os(name)
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
}
