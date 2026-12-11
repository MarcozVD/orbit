use std::{
    fs,
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};

use chrono::Utc;
use rmcp::{
    model::{object, CallToolRequestParams},
    service::{RoleClient, RunningService},
    ServiceExt,
};
use serde_json::{json, Value};
use tokio::process::Command;

struct TempFolder(PathBuf);

impl TempFolder {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!("orbit-mcp-{}", api::new_token()));
        fs::create_dir(&path).unwrap();
        Self(path)
    }
}

impl Drop for TempFolder {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

async fn call(client: &RunningService<RoleClient, ()>, name: &'static str, args: Value) -> Value {
    let result = client
        .call_tool(CallToolRequestParams::new(name).with_arguments(object(args)))
        .await
        .unwrap();
    assert_ne!(result.is_error, Some(true), "{name} returned an error");
    result.structured_content.expect("structured tool result")
}

#[tokio::test]
async fn stdio_client_exercises_all_tools_against_orbit() {
    let scratch = TempFolder::new();
    let team = scratch.0.join("team");
    fs::create_dir(&team).unwrap();
    let token = api::read_or_create_token(&scratch.0.join("api.token")).unwrap();
    let rules = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules");
    let app = api::Server::bind_with_bridge(
        store::Store::memory().await.unwrap(),
        &rules,
        0,
        token,
        Some(team),
    )
    .await
    .unwrap();
    let config = app.config().clone();
    let server = tokio::spawn(app.serve());
    let http = reqwest::Client::builder().no_proxy().build().unwrap();
    let request = |method, route: &str| {
        http.request(method, format!("{}{route}", config.base_url))
            .header("X-Orbit-Token", &config.token)
    };
    let seeded: Value = request(reqwest::Method::POST, "/api/profiles/profile:lawyer/apply")
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    let space = seeded["spaces"][0]["id"].as_str().unwrap();
    let mut child = Command::new(env!("CARGO_BIN_EXE_orbit"));
    child
        .arg("mcp")
        .env("ORBIT_DB_PATH", scratch.0.join("test.sqlite"))
        .env(
            "ORBIT_API_PORT",
            config.base_url.rsplit(':').next().unwrap(),
        );
    let mut child = child
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .unwrap();
    let pipes = (child.stdout.take().unwrap(), child.stdin.take().unwrap());
    let client = ().serve(pipes).await.unwrap();
    let mut names: Vec<_> = client
        .list_all_tools()
        .await
        .unwrap()
        .into_iter()
        .map(|tool| tool.name.into_owned())
        .collect();
    names.sort();
    assert_eq!(
        names,
        [
            "calcular_vencimiento",
            "crear_item",
            "leer_tablero",
            "listar_hoy",
            "mover_item",
            "preguntar_usuario"
        ]
    );

    let deadline = call(
        &client,
        "calcular_vencimiento",
        json!({"start_date": "2026-12-07", "rule_id": "reposicion"}),
    )
    .await;
    assert_eq!(deadline["result"]["due_date"], "2026-12-11");
    let mismatch = client
        .call_tool(
            CallToolRequestParams::new("calcular_vencimiento").with_arguments(object(json!({
                "start_date": "2026-12-07", "rule_id": "reposicion", "amount": 1,
            }))),
        )
        .await;
    assert!(mismatch.is_err() || mismatch.is_ok_and(|result| result.is_error == Some(true)));

    let due_date = (Utc::now() - chrono::Duration::days(1)).date_naive();
    let created = call(&client, "crear_item", json!({"kind": "task", "title": "Revisar borrador MCP", "space_id": space, "due_date": due_date})).await;
    let id = created["item"]["id"].as_str().unwrap();
    assert_eq!(created["item"]["source"], "agent");
    let item: Value = request(reqwest::Method::GET, &format!("/api/items/{id}"))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(item["item"]["title"], "Revisar borrador MCP");

    let board = call(&client, "leer_tablero", json!({"space_id": space})).await;
    assert!(!board["columns"].as_array().unwrap().is_empty());
    assert_eq!(board["items"][0]["id"], id);
    let today = call(&client, "listar_hoy", json!({})).await;
    assert_eq!(today["items"][0]["id"], id);
    assert!(today["suggested_blocks"].is_array());
    let moved = call(
        &client,
        "mover_item",
        json!({"item_id": id, "status": "done"}),
    )
    .await;
    assert_eq!(moved["item"]["status"], "done");
    assert_eq!(
        call(&client, "listar_hoy", json!({})).await["items"],
        json!([])
    );

    let question = call(
        &client,
        "preguntar_usuario",
        json!({"question": "¿Revisamos el borrador?", "options": ["Sí", "No"]}),
    )
    .await;
    assert_eq!(question["question"]["state"], "pending");
    assert_eq!(question["question"]["from"]["id"], "agent:mcp");
    let answer = async {
        loop {
            let listed: Value = request(reqwest::Method::GET, "/api/questions?state=pending")
                .send()
                .await
                .unwrap()
                .error_for_status()
                .unwrap()
                .json()
                .await
                .unwrap();
            if let Some(question) = listed["questions"]
                .as_array()
                .unwrap()
                .iter()
                .find(|entry| entry["text"] == "¿Publicamos el borrador?")
            {
                let id = question["id"].as_str().unwrap();
                request(
                    reqwest::Method::POST,
                    &format!("/api/questions/{id}/answer"),
                )
                .json(&json!({"answer": "Adelante"}))
                .send()
                .await
                .unwrap()
                .error_for_status()
                .unwrap();
                break;
            }
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
    };
    let (waited, ()) = tokio::time::timeout(Duration::from_secs(10), async {
        tokio::join!(
            call(
                &client,
                "preguntar_usuario",
                json!({"question": "¿Publicamos el borrador?", "wait": true})
            ),
            answer
        )
    })
    .await
    .unwrap();
    assert_eq!(waited["answer"], "Adelante");
    client.cancel().await.unwrap();
    assert!(tokio::time::timeout(Duration::from_secs(5), child.wait())
        .await
        .unwrap()
        .unwrap()
        .success());
    server.abort();
    let _ = server.await;
}
