mod common;

use common::{connect_events, matching_event, Fixture};
use reqwest::StatusCode;
use serde_json::{json, Value};

#[tokio::test]
async fn mounts_the_assistant_routes_with_the_same_token() {
    let app = Fixture::start(false).await;
    for path in ["/api/assistant/status", "/api/questions", "/api/notices"] {
        assert_eq!(app.get(path).send().await.unwrap().status(), StatusCode::OK);
        assert_eq!(
            app.client.get(app.url(path)).send().await.unwrap().status(),
            StatusCode::UNAUTHORIZED
        );
    }
    let body: Value = app
        .get("/api/assistant/status")
        .send()
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert!(body["model"].is_string(), "status reports the model name");
}

#[tokio::test]
async fn protects_http_and_websocket_with_token_host_and_origin() {
    let app = Fixture::start(false).await;
    assert_eq!(
        app.client
            .get(app.url("/api/health"))
            .send()
            .await
            .unwrap()
            .status(),
        200
    );
    for path in ["/api/items", "/api/assistant/status", "/ws"] {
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
    for path in ["/api/items", "/api/assistant/chat"] {
        let response = app
            .client
            .request(reqwest::Method::OPTIONS, app.url(path))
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
    }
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
    let app = Fixture::start(false).await;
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
    let event = matching_event(&mut socket, |event| {
        event["name"] == "item.created" && event["payload"]["item"]["id"] == item_id
    })
    .await;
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
        .json(&json!({"start_date": "2026-12-04", "rule_id": "apelacion-auto"}))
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
