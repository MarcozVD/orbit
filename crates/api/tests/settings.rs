mod common;

use common::Fixture;
use reqwest::StatusCode;
use serde_json::{json, Value};

#[tokio::test]
async fn reads_the_default_saves_and_validates_the_window() {
    let app = Fixture::start(false).await;

    let default: Value = app
        .get("/api/settings/quiet-hours")
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(default["quiet_hours"]["enabled"], true);
    assert_eq!(default["quiet_hours"]["start_hour"], 22);
    assert_eq!(default["quiet_hours"]["end_hour"], 7);

    let saved: Value = app
        .put("/api/settings/quiet-hours")
        .json(&json!({ "enabled": true, "start_hour": 13, "end_hour": 15 }))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(saved["quiet_hours"]["start_hour"], 13);
    assert_eq!(saved["quiet_hours"]["end_hour"], 15);

    let read: Value = app
        .get("/api/settings/quiet-hours")
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(read["quiet_hours"]["start_hour"], 13);
    assert_eq!(read["quiet_hours"]["end_hour"], 15);

    let equal = app
        .put("/api/settings/quiet-hours")
        .json(&json!({ "enabled": true, "start_hour": 9, "end_hour": 9 }))
        .send()
        .await
        .unwrap();
    assert_eq!(equal.status(), StatusCode::UNPROCESSABLE_ENTITY);

    let unauthorized = app
        .client
        .get(app.url("/api/settings/quiet-hours"))
        .send()
        .await
        .unwrap();
    assert_eq!(unauthorized.status(), StatusCode::UNAUTHORIZED);
}
