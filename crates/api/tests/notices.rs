mod common;

use common::{connect_events, matching_event, Fixture};
use reqwest::StatusCode;
use serde_json::{json, Value};

#[tokio::test]
async fn ticks_with_authentication_and_schedules_a_real_block_over_websocket() {
    let app = Fixture::start(true).await;
    let item: Value = app
        .post("/api/items")
        .json(&json!({
            "kind": "deadline", "title": "Entregar recurso", "space_id": "space:procesos",
            "due_date": "2026-09-11"
        }))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    let item_id = item["item"]["id"].as_str().unwrap();
    app.post("/api/items")
        .json(&json!({
            "kind": "event", "title": "Turno ocupado", "space_id": "space:procesos",
            "starts_at": "2026-09-10T13:00:00Z", "ends_at": "2026-09-10T14:00:00Z"
        }))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap();

    let plan: Value = app
        .get("/api/day-plan?date=2026-09-10")
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(
        plan["suggested_blocks"][0]["start"],
        "2026-09-10T09:00:00-05:00"
    );

    let tick = "/api/notices/tick";
    let morning = json!({"now":"2026-09-10T07:30:00-05:00"});
    let quiet = json!({"now":"2026-09-10T23:00:00-05:00"});
    for path in [tick, "/api/notices", "/api/day-plan"] {
        let method = if path == tick {
            reqwest::Method::POST
        } else {
            reqwest::Method::GET
        };
        assert_eq!(
            app.client
                .request(method, app.url(path))
                .send()
                .await
                .unwrap()
                .status(),
            StatusCode::UNAUTHORIZED
        );
    }
    let silence: Value = app
        .post(tick)
        .json(&quiet)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(silence["notices"], json!([]));
    let mut ws = connect_events(&app).await;

    let first: Value = app
        .post(tick)
        .json(&morning)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(first["notices"].as_array().unwrap().len(), 1);
    let notice = &first["notices"][0];
    assert_eq!(notice["kind"], "deadline_soon");
    assert_eq!(notice["payload"]["item_id"], item_id);
    // H102: the app needs the owning space to hide notices of another profile.
    assert_eq!(notice["payload"]["space_id"], "space:procesos");
    assert!(notice["message"]
        .as_str()
        .unwrap()
        .contains("¿Te reservo una hora el 2026-09-10 a las 09:00?"));
    let original = notice["proposed_block"]["id"].as_str().unwrap();
    assert!(notice["message"]
        .as_str()
        .unwrap()
        .contains(&format!("SÍ {original}")));
    let notice_id = notice["id"].as_str().unwrap();
    let event = matching_event(&mut ws, |event| {
        event["name"] == "notice.sent" && event["payload"]["notice"]["id"] == notice_id
    })
    .await;
    assert_eq!(event["payload"]["notice"]["id"], notice_id);
    let repeat: Value = app
        .post(tick)
        .json(&morning)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(repeat["notices"], json!([]));

    app.post("/api/items")
        .json(&json!({
            "kind": "deadline", "title": "Revisar anexos", "space_id": "space:procesos",
            "due_date": "2026-09-11"
        }))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap();
    let second: Value = app
        .post(tick)
        .json(&morning)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    let second_id = second["notices"][0]["id"].as_str().unwrap();
    let other_endpoint = format!("/api/notices/{second_id}/respond");
    let alternatives: Value = app
        .post(&other_endpoint)
        .json(&json!({ "answer":"other" }))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    let blocks = alternatives["suggested_blocks"].as_array().unwrap();
    assert_eq!(blocks.len(), 3);
    assert_eq!(blocks[0]["start"], "2026-09-10T10:00:00-05:00");
    assert_eq!(
        app.post(&other_endpoint)
            .json(&json!({"answer":"other"}))
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::CONFLICT
    );

    let endpoint = format!("/api/notices/{notice_id}/respond");
    let yes = json!({"answer":"yes","block_id":original});
    assert_eq!(
        app.post(&endpoint)
            .json(&json!({"answer":"yes"}))
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::BAD_REQUEST
    );
    let schedule: Value = app
        .post(&endpoint)
        .json(&yes)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(schedule["item"]["kind"], "time_block");
    assert_eq!(schedule["item"]["source"], "assistant");
    assert_eq!(schedule["item"]["starts_at"], "2026-09-10T09:00:00-05:00");
    let event = matching_event(&mut ws, |event| {
        event["name"] == "block.scheduled" && event["payload"]["source_item_id"] == item_id
    })
    .await;
    assert_eq!(event["payload"]["source_item_id"], item_id);
    assert_eq!(event["actor"]["kind"], "person");
    assert_eq!(event["payload"]["item"]["id"], schedule["item"]["id"]);
    assert_eq!(
        app.post(&endpoint)
            .json(&yes)
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::CONFLICT
    );
    assert_eq!(
        app.post(&endpoint)
            .json(&json!({"answer":"no"}))
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::CONFLICT
    );
    let list: Value = app
        .get("/api/notices?kind=deadline_soon&answered=true")
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert!(list["notices"]
        .as_array()
        .unwrap()
        .iter()
        .any(|entry| entry["id"] == notice_id && entry["answer"] == "yes"));
}

#[cfg(not(debug_assertions))]
#[tokio::test]
async fn manual_tick_is_unavailable_in_regular_release_mode() {
    let app = Fixture::start(false).await;
    assert_eq!(
        app.post("/api/notices/tick")
            .json(&json!({ "now": "2026-09-10T07:30:00-05:00" }))
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::NOT_FOUND
    );
}
