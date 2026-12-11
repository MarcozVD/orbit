use axum::{
    extract::{Request, State},
    http::{header, HeaderMap, HeaderName, HeaderValue, Method, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

const TOKEN: &str = "x-orbit-token";

#[derive(Clone)]
pub(super) struct Access {
    token: String,
    hosts: [String; 3],
    origins: [String; 3],
}

impl Access {
    pub(super) fn new(port: u16, token: &str) -> Self {
        Self {
            token: token.to_owned(),
            hosts: [
                format!("127.0.0.1:{port}"),
                format!("localhost:{port}"),
                "tauri://localhost".into(),
            ],
            origins: [
                "tauri://localhost".into(),
                "http://tauri.localhost".into(),
                format!("http://localhost:{}", crate::UI_PORT),
            ],
        }
    }
}

pub(super) async fn check(State(access): State<Access>, request: Request, next: Next) -> Response {
    let headers = request.headers();
    let has_origin = headers.contains_key(header::ORIGIN);
    let origin = single_header(headers, &header::ORIGIN)
        .filter(|value| {
            value
                .to_str()
                .is_ok_and(|text| access.origins.iter().any(|allowed| allowed == text))
        })
        .cloned();
    let health = request.method() == Method::GET && request.uri().path() == "/api/health";

    if health {
        return cors(next.run(request).await, origin);
    }

    let host = single_header(headers, &header::HOST)
        .and_then(|value| value.to_str().ok())
        .or_else(|| {
            (!headers.contains_key(header::HOST))
                .then(|| request.uri().authority().map(|value| value.as_str()))
                .flatten()
        });
    if !host.is_some_and(|host| access.hosts.iter().any(|allowed| allowed == host))
        || (has_origin && origin.is_none())
    {
        return rejected(StatusCode::FORBIDDEN, "Host u origen no permitido");
    }

    // A browser sends OPTIONS before it is allowed to send the authentication header.
    if request.method() == Method::OPTIONS && origin.is_some() {
        let method = single_header(headers, &header::ACCESS_CONTROL_REQUEST_METHOD)
            .and_then(|value| value.to_str().ok());
        if matches!(method, Some("GET" | "POST" | "PUT" | "PATCH" | "DELETE")) {
            return cors(StatusCode::NO_CONTENT.into_response(), origin);
        }
        return rejected(StatusCode::FORBIDDEN, "Método no permitido");
    }

    let authenticated = single_header(headers, &HeaderName::from_static(TOKEN))
        .is_some_and(|value| same_token(value.as_bytes(), access.token.as_bytes()));
    if !authenticated {
        return cors(
            rejected(StatusCode::UNAUTHORIZED, "Token local inválido"),
            origin,
        );
    }
    cors(next.run(request).await, origin)
}

fn single_header<'a>(headers: &'a HeaderMap, name: &HeaderName) -> Option<&'a HeaderValue> {
    let all = headers.get_all(name);
    let mut values = all.iter();
    let value = values.next()?;
    values.next().is_none().then_some(value)
}

fn same_token(actual: &[u8], expected: &[u8]) -> bool {
    if actual.len() != expected.len() {
        return false;
    }
    actual
        .iter()
        .zip(expected)
        .fold(0, |difference, (left, right)| {
            std::hint::black_box(difference | (left ^ right))
        })
        == 0
}

fn cors(mut response: Response, origin: Option<HeaderValue>) -> Response {
    if let Some(origin) = origin {
        let headers = response.headers_mut();
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            HeaderValue::from_static("content-type, x-orbit-token"),
        );
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_METHODS,
            HeaderValue::from_static("GET, POST, PUT, PATCH, DELETE, OPTIONS"),
        );
        headers.append(header::VARY, HeaderValue::from_static("Origin"));
    }
    response
}

fn rejected(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "error": message }))).into_response()
}
