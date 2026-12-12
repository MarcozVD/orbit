//! Explicit desktop mode. The listener and bearer tokens share a per-user trust boundary.

use std::net::{Ipv4Addr, SocketAddr};
use std::path::Path;
use std::sync::Arc;

use axum::extract::{Request, State};
use axum::http::{header, HeaderValue, Method, StatusCode};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use jsonwebtoken::{encode, Algorithm, EncodingKey, Header};
use tokio::net::TcpListener;

use crate::auth::{Claims, Verifier};
use crate::config::{Auth, Models};
use crate::secrets::Secrets;
use crate::{http, AppState, Config};

pub(crate) const ISSUER: &str = "orbit-local";
const AUDIENCE: &str = "agentd-local";

pub use llm::secrets::agent_config_directory as config_directory;

pub type LocalError = Box<dyn std::error::Error + Send + Sync>;

pub fn configuration(directory: &Path) -> Result<Config, LocalError> {
    let path = directory.join("agentd.local.toml");
    let config = match path.try_exists()? {
        true => Config::load(&path).map_err(|_| "Revisa el formato de agentd.local.toml.")?,
        false => Config {
            auth: Auth {
                alg: "HS256".into(),
                hs256_secret_env: Some("AGENTD_LOCAL_SECRET".into()),
                allow_hs256_dev: true,
                issuer: Some(ISSUER.into()),
                audience: Some(AUDIENCE.into()),
                ..Auth::default()
            },
            models: local_models(),
            ..Config::default()
        },
    };
    Ok(config)
}

fn local_models() -> Models {
    let mut models = Models::default();
    for pair in [&mut models.fast, &mut models.medium, &mut models.long] {
        if let Some(target) = &mut pair.fallback {
            target.model = "deepseek/deepseek-v4.1-flash-1017-free".into();
        }
    }
    models
}

pub struct LocalIssuer(EncodingKey);

impl LocalIssuer {
    pub fn new(secret: &str) -> Result<Self, LocalError> {
        if secret.trim().len() < 32 {
            return Err("El secreto local de agentd necesita al menos 32 bytes.".into());
        }
        Ok(Self(EncodingKey::from_secret(secret.trim().as_bytes())))
    }

    pub fn token(&self) -> Result<String, LocalError> {
        let iat = chrono::Utc::now().timestamp();
        Ok(encode(
            &Header::new(Algorithm::HS256),
            &Claims {
                sub: "orbit-desktop".into(),
                plan: "free".into(),
                iat: Some(iat),
                exp: iat + 120,
                iss: Some(ISSUER.into()),
                aud: Some(serde_json::json!(AUDIENCE)),
                jti: None,
            },
            &self.0,
        )?)
    }
}

pub fn address(bind: &str) -> Result<SocketAddr, LocalError> {
    let address: SocketAddr = bind.parse()?;
    if address.ip() != Ipv4Addr::LOCALHOST {
        return Err("HS256 solo se permite en 127.0.0.1.".into());
    }
    Ok(address)
}

pub async fn prepare(
    mut config: Config,
    directory: &Path,
    secret: &str,
) -> Result<(TcpListener, axum::Router, LocalIssuer), LocalError> {
    config.validate()?;
    if !config.auth.alg.eq_ignore_ascii_case("HS256")
        || !config.auth.allow_hs256_dev
        || config.auth.issuer.as_deref() != Some(ISSUER)
        || config.auth.audience.as_deref() != Some(AUDIENCE)
    {
        return Err("Revisa la sección auth de agentd.local.toml.".into());
    }
    let address = address(&config.bind)?;
    let issuer = LocalIssuer::new(secret)?;
    let secrets = load_model_keys(directory)?;
    if config.models == Models::default() {
        config.models = local_models();
    }
    fill_default_levels(&mut config.models, &secrets);
    // Credentials from a desktop file/keychain belong to these endpoints only.
    for (_, pair) in config.model_pairs() {
        for target in std::iter::once(&pair.primary).chain(pair.fallback.iter()) {
            let expected = match target.key_env.as_str() {
                "TOKENHARBOR_API_KEY" => "https://tokenharbor.ai/v1",
                "TOKENROUTER_API_KEY" => "https://api.tokenrouter.com/v1",
                "GROQ_API_KEY" => llm::DEFAULT_GROQ_BASE_URL,
                _ => return Err("Clave de proveedor desconocida para agentd local.".into()),
            };
            if target.base_url.trim_end_matches('/') != expected {
                return Err("El endpoint local no coincide con el proveedor de la clave.".into());
            }
        }
    }
    config.prompts_dir = directory.join(&config.prompts_dir);
    config.rules_dir = config.rules_dir.map(|path| directory.join(path));
    config.records_file = config.records_file.map(|path| directory.join(path));
    let verifier = Verifier::hs256(secret.trim().as_bytes(), ISSUER, AUDIENCE);
    let state = AppState::with_credentials(config, verifier, secrets);
    let listener = TcpListener::bind(address).await?;
    let host = listener.local_addr()?.to_string();
    let router = http::router(Arc::new(state)).layer(middleware::from_fn_with_state(host, access));
    Ok((listener, router, issuer))
}

pub fn load_model_keys(directory: &Path) -> Result<Secrets, LocalError> {
    let mut keys = llm::secrets::read_agent_keys(directory)?;
    if !keys.contains_key("GROQ_API_KEY") {
        if let Some(key) = llm::secrets::read_keychain(llm::ProviderKind::Groq) {
            keys.insert("GROQ_API_KEY".into(), key);
        }
    }
    let assistant = llm::load_provider_config(&llm::default_path());
    if assistant.kind == llm::ProviderKind::OpenAi {
        let name = match assistant.base_url.trim_end_matches('/') {
            "https://tokenharbor.ai/v1" => Some("TOKENHARBOR_API_KEY"),
            "https://api.tokenrouter.com/v1" => Some("TOKENROUTER_API_KEY"),
            _ => None,
        };
        if let Some(name) = name.filter(|name| !keys.contains_key(*name)) {
            if let Some(key) = llm::secrets::read_keychain(llm::ProviderKind::OpenAi) {
                keys.insert(name.into(), key);
            }
        }
    }
    Ok(Secrets::from_map(keys)?)
}

fn fill_default_levels(models: &mut Models, secrets: &Secrets) {
    if *models != local_models() {
        return;
    }
    let available = |target: &crate::config::Target| secrets.get(&target.key_env).is_some();
    let spare = [&models.fast, &models.strong]
        .into_iter()
        .flat_map(|pair| std::iter::once(&pair.primary).chain(pair.fallback.iter()))
        .find(|target| available(target))
        .cloned();
    let Some(spare) = spare else {
        return;
    };
    for pair in [
        &mut models.fast,
        &mut models.medium,
        &mut models.long,
        &mut models.strong,
    ] {
        if !available(&pair.primary) && !pair.fallback.as_ref().is_some_and(available) {
            pair.primary = spare.clone();
            pair.fallback = None;
        }
    }
}

async fn access(State(host): State<String>, request: Request, next: Next) -> Response {
    let headers = request.headers();
    let mut hosts = headers.get_all(header::HOST).iter();
    let mut origins = headers.get_all(header::ORIGIN).iter();
    let origin = origins.next().cloned();
    let allowed_origin = origin.as_ref().is_none_or(|origin| {
        matches!(
            origin.to_str(),
            Ok("http://tauri.localhost" | "tauri://localhost")
        ) || (cfg!(debug_assertions) && origin == "http://localhost:1420")
    });
    if !hosts.next().is_some_and(|value| value == host.as_str())
        || hosts.next().is_some()
        || origins.next().is_some()
        || !allowed_origin
    {
        return StatusCode::FORBIDDEN.into_response();
    }
    let mut response = if request.method() == Method::OPTIONS
        && origin.is_some()
        && headers
            .get(header::ACCESS_CONTROL_REQUEST_METHOD)
            .is_some_and(|value| value == "POST")
    {
        StatusCode::NO_CONTENT.into_response()
    } else {
        next.run(request).await
    };
    if let Some(origin) = origin {
        let headers = response.headers_mut();
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
        headers.insert(header::VARY, HeaderValue::from_static("Origin"));
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_METHODS,
            HeaderValue::from_static("POST"),
        );
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            HeaderValue::from_static("authorization, content-type"),
        );
    }
    response
}

pub async fn serve(listener: TcpListener, router: axum::Router) -> std::io::Result<()> {
    axum::serve(listener, router).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::routing::post;
    use tower::ServiceExt;

    #[test]
    fn accepts_only_ipv4_loopback() {
        for bind in ["0.0.0.0:8787", "localhost:8787", "[::]:8787"] {
            assert!(address(bind).is_err());
        }
        assert!(address("127.0.0.1:0").is_ok());
    }

    #[test]
    fn the_local_template_matches_the_default_auth_address_and_models() {
        let file = toml::from_str::<Config>(include_str!("../agentd.local.toml")).unwrap();
        let defaults = configuration(Path::new("nonexistent-agentd-test-dir")).unwrap();
        assert_eq!(file.auth, defaults.auth);
        assert_eq!(file.bind, defaults.bind);
        assert_eq!(file.models, defaults.models);
    }

    #[test]
    fn local_issuer_and_production_identity_are_distinct() {
        let secret = "a-minimum-of-thirty-two-bytes-long";
        let token = LocalIssuer::new(secret).unwrap().token().unwrap();
        let valid = Verifier::hs256(secret.as_bytes(), ISSUER, AUDIENCE);
        assert_eq!(valid.verify(&token).unwrap().sub, "orbit-desktop");
        let production = Verifier::hs256(secret.as_bytes(), "orbit", "agentd");
        assert!(production.verify(&token).is_err());
    }

    #[test]
    fn each_supported_key_supports_all_default_levels() {
        for name in ["TOKENHARBOR_API_KEY", "TOKENROUTER_API_KEY", "GROQ_API_KEY"] {
            let secrets =
                Secrets::from_map([(name.to_string(), "example".to_string())].into()).unwrap();
            let mut config = Config {
                models: local_models(),
                ..Config::default()
            };
            fill_default_levels(&mut config.models, &secrets);
            assert!(config
                .model_pairs()
                .iter()
                .all(|(_, pair)| pair.primary.key_env == name
                    || pair
                        .fallback
                        .as_ref()
                        .is_some_and(|target| target.key_env == name)));
        }
    }

    #[tokio::test]
    async fn browser_preflight_only_allows_the_app_origin_and_loopback_host() {
        let host = "127.0.0.1:8787";
        let app = axum::Router::new()
            .route("/v1/run", post(|| async { StatusCode::OK }))
            .layer(middleware::from_fn_with_state(host.to_owned(), access));
        for (request_host, origin, status) in [
            (host, "http://tauri.localhost", StatusCode::NO_CONTENT),
            (host, "https://example.test", StatusCode::FORBIDDEN),
            (
                "example.test",
                "http://tauri.localhost",
                StatusCode::FORBIDDEN,
            ),
        ] {
            let response = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::OPTIONS)
                        .uri("/v1/run")
                        .header(header::HOST, request_host)
                        .header(header::ORIGIN, origin)
                        .header(header::ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(response.status(), status);
            if status == StatusCode::NO_CONTENT {
                assert_eq!(
                    response.headers()[header::ACCESS_CONTROL_ALLOW_ORIGIN],
                    origin
                );
            } else {
                assert!(!response
                    .headers()
                    .contains_key(header::ACCESS_CONTROL_ALLOW_ORIGIN));
            }
        }
    }
}
