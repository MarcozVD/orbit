use std::path::Path;

use api::{ApiConfig, Server};
use reqwest::{Client, StatusCode};
use serde_json::{json, Value};
use tokio::{
    io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
    net::TcpStream,
    task::JoinHandle,
};

struct Fixture {
    client: Client,
    config: ApiConfig,
    task: JoinHandle<std::io::Result<()>>,
}

impl Fixture {
    async fn start() -> Self {
        let store = store::Store::memory().await.unwrap();
        let server = Server::bind(
            store,
            &Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules"),
            0,
            api::new_token(),
        )
        .await
        .unwrap();
        let config = server.config().clone();
        let fixture = Self {
            client: Client::builder().no_proxy().build().unwrap(),
            config,
            task: tokio::spawn(server.serve()),
        };
        fixture
            .post("/api/profiles/profile:lawyer/apply")
            .send()
            .await
            .unwrap()
            .error_for_status()
            .unwrap();
        fixture
    }

    fn url(&self, path: &str) -> String {
        format!("{}{path}", self.config.base_url)
    }

    fn get(&self, path: &str) -> reqwest::RequestBuilder {
        self.client
            .get(self.url(path))
            .header("X-Orbit-Token", &self.config.token)
    }

    fn post(&self, path: &str) -> reqwest::RequestBuilder {
        self.client
            .post(self.url(path))
            .header("X-Orbit-Token", &self.config.token)
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        self.task.abort();
    }
}

#[tokio::test]
async fn protects_http_and_websocket_with_token_host_and_origin() {
    let app = Fixture::start().await;
    assert_eq!(
        app.client
            .get(app.url("/api/health"))
            .send()
            .await
            .unwrap()
            .status(),
        200
    );
    for path in ["/api/items", "/ws"] {
        assert_eq!(
            app.client.get(app.url(path)).send().await.unwrap().status(),
            401
        );
        assert_eq!(
            app.get(path)
                .header("Host", "outside.example")
                .send()
                .await
                .unwrap()
                .status(),
            403
        );
        assert_eq!(
            app.get(path)
                .header("Origin", "https://outside.example")
                .send()
                .await
                .unwrap()
                .status(),
            403
        );
    }
    let origin = format!("http://localhost:{}", api::UI_PORT);
    let response = app
        .client
        .request(reqwest::Method::OPTIONS, app.url("/api/items"))
        .header("Origin", &origin)
        .header("Access-Control-Request-Method", "POST")
        .header(
            "Access-Control-Request-Headers",
            "content-type,x-orbit-token",
        )
        .send()
        .await
        .unwrap();
    assert_eq!(response.status(), 204);
    assert_eq!(response.headers()["access-control-allow-origin"], origin);
    for origin in ["tauri://localhost", "http://tauri.localhost"] {
        let response = app
            .get("/api/items")
            .header("Origin", origin)
            .send()
            .await
            .unwrap();
        assert_eq!(response.status(), 200);
        assert_eq!(response.headers()["access-control-allow-origin"], origin);
    }
    assert_eq!(
        app.get("/api/items")
            .header("Origin", "https://tauri.localhost")
            .send()
            .await
            .unwrap()
            .status(),
        403
    );
    assert_eq!(
        app.get("/api/items/missing").send().await.unwrap().status(),
        404
    );
    assert_eq!(
        app.post("/api/items")
            .json(&json!({
                "kind": "deadline", "title": " ", "space_id": "space:procesos"
            }))
            .send()
            .await
            .unwrap()
            .status(),
        422
    );
}

#[tokio::test]
async fn streams_creation_and_persists_the_case_b_calculation() {
    let app = Fixture::start().await;
    let mut socket = connect_events(&app).await;
    let created: Value = app
        .post("/api/items")
        .json(&json!({"kind":"deadline","title":"Auto de ejemplo","space_id":"space:procesos"}))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    let item_id = created["item"]["id"].as_str().unwrap();
    let event = tokio::time::timeout(std::time::Duration::from_secs(3), read_event(&mut socket))
        .await
        .unwrap();
    assert_eq!(event["name"], "item.created");
    assert_eq!(event["actor"]["kind"], "person");
    assert_eq!(event["actor"], event["payload"]["actor"]);
    assert_eq!(event["payload"]["item"]["id"], item_id);

    let case = json!({
        "start_date": "2026-12-04",
        "amount": 3,
        "unit": "business_days",
        "calendar": "co-judicial",
        "rule_id": "apelacion-auto"
    });
    let preview: Value = app
        .post("/api/deadlines/calculate")
        .json(&case)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(preview["result"]["due_date"], "2026-12-10");
    assert!(preview.get("calculation").is_none());

    let calculate = format!("/api/items/{item_id}/deadlines/calculate");
    let invalid = app.post(&calculate).json(&json!({
        "start_date": "2026-12-04", "amount": 0, "unit": "business_days", "calendar": "co-judicial"
    })).send().await.unwrap();
    assert_eq!(invalid.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let saved: Value = app
        .post(&calculate)
        .json(&case)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(saved["result"], preview["result"]);
    assert!(saved["result"]["excluded_days"]
        .as_array()
        .unwrap()
        .iter()
        .any(|day| day["date"] == "2026-12-08" && day["reason"] == "holiday"));
    assert_eq!(saved["calculation"]["item_id"], item_id);
    let calculation_id = saved["calculation"]["id"].as_str().unwrap();
    let item: Value = app
        .get(&format!("/api/items/{item_id}"))
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(item["item"]["calculation_id"], calculation_id);
    assert_eq!(item["item"]["due_date"], "2026-12-10");
    assert_eq!(item["calculation"], saved["calculation"]);
    let stored: Value = app
        .get(&format!("/api/calculations/{calculation_id}"))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(stored["calculation"], saved["calculation"]);
    let history: Value = app
        .get("/api/events")
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let logged = history["events"].as_array().unwrap();
    assert!(logged.contains(&event));
    assert!(logged
        .iter()
        .any(|logged| logged["name"] == "deadline.failed"));
    assert!(logged
        .iter()
        .any(|logged| logged["name"] == "deadline.computed"
            && logged["payload"]["calculation"]["id"] == calculation_id));
    assert!(logged.iter().any(|logged| logged["name"] == "item.updated"
        && logged["payload"]["item"]["calculation_id"] == calculation_id));
}

async fn connect_events(app: &Fixture) -> BufReader<TcpStream> {
    let authority = app.config.base_url.strip_prefix("http://").unwrap();
    let mut socket = BufReader::new(TcpStream::connect(authority).await.unwrap());
    let handshake = format!(
        "GET /ws HTTP/1.1\r\nHost: {authority}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\
         Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\
         X-Orbit-Token: {}\r\n\r\n",
        app.config.token,
    );
    socket.write_all(handshake.as_bytes()).await.unwrap();
    let mut line = String::new();
    socket.read_line(&mut line).await.unwrap();
    assert!(line.starts_with("HTTP/1.1 101"));
    loop {
        line.clear();
        assert_ne!(socket.read_line(&mut line).await.unwrap(), 0);
        if line == "\r\n" {
            break;
        }
    }
    socket
}

async fn read_event(socket: &mut BufReader<TcpStream>) -> Value {
    let opcode = socket.read_u8().await.unwrap();
    assert_eq!(opcode, 0x81);
    let length = match socket.read_u8().await.unwrap() {
        126 => u64::from(socket.read_u16().await.unwrap()),
        127 => socket.read_u64().await.unwrap(),
        len => u64::from(len),
    };
    let mut frame = vec![0; length.try_into().unwrap()];
    socket.read_exact(&mut frame).await.unwrap();
    serde_json::from_slice(&frame).unwrap()
}

#[tokio::test]
async fn mounts_the_assistant_routes_with_the_same_token() {
    let app = Fixture::start().await;

    let response = app.get("/api/assistant/status").send().await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let body: Value = response.json().await.unwrap();
    assert!(body["model"].is_string(), "status reports the model name");

    // The assistant guard is the API one: without the token it is refused (L4.4).
    let response = app
        .client
        .get(app.url("/api/assistant/status"))
        .send()
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}
