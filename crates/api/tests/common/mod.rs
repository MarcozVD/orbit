// Shared HTTP fixture for the integration tests; each test binary uses a different subset.
#![allow(dead_code)]

use std::path::Path;

use api::{ApiConfig, Server};
use reqwest::Client;
use serde_json::Value;
use tokio::{
    io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
    net::TcpStream,
    task::JoinHandle,
};

pub struct Fixture {
    pub client: Client,
    config: ApiConfig,
    task: JoinHandle<std::io::Result<()>>,
}

impl Fixture {
    pub async fn start(demo: bool) -> Self {
        let store = store::Store::memory().await.unwrap();
        let rules = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules");
        let token = api::new_token();
        let server = if demo {
            Server::bind_demo(store, &rules, 0, token, None).await
        } else {
            Server::bind(store, &rules, 0, token).await
        }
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

    pub fn url(&self, path: &str) -> String {
        format!("{}{path}", self.config.base_url)
    }

    pub fn get(&self, path: &str) -> reqwest::RequestBuilder {
        self.client
            .get(self.url(path))
            .header("X-Orbit-Token", &self.config.token)
    }

    pub fn post(&self, path: &str) -> reqwest::RequestBuilder {
        self.client
            .post(self.url(path))
            .header("X-Orbit-Token", &self.config.token)
    }

    pub fn put(&self, path: &str) -> reqwest::RequestBuilder {
        self.client
            .put(self.url(path))
            .header("X-Orbit-Token", &self.config.token)
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        self.task.abort();
    }
}

pub async fn connect_events(app: &Fixture) -> BufReader<TcpStream> {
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

pub async fn matching_event(
    socket: &mut BufReader<TcpStream>,
    matches: impl Fn(&Value) -> bool,
) -> Value {
    tokio::time::timeout(std::time::Duration::from_secs(3), async {
        loop {
            let event = read_event(socket).await;
            if matches(&event) {
                break event;
            }
        }
    })
    .await
    .unwrap()
}
