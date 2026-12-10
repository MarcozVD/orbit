use std::{
    fs,
    path::{Path, PathBuf},
};

use reqwest::{Client, StatusCode};
use serde_json::{json, Value};

struct TeamCopy(PathBuf);

impl TeamCopy {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!("orbit-api-bridge-{}", uuid::Uuid::new_v4()));
        fs::create_dir(&path).unwrap();
        fs::write(path.join("canal.md"), "PREGUNTA ¿Publicamos? → @usuario\n").unwrap();
        Self(path)
    }
}

impl Drop for TeamCopy {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap();
    }
}

#[tokio::test]
async fn serves_questions_and_appends_an_authenticated_answer() {
    let team = TeamCopy::new();
    let store = store::Store::memory().await.unwrap();
    let server = api::Server::bind_with_bridge(
        store,
        &Path::new(env!("CARGO_MANIFEST_DIR")).join("../../rules"),
        0,
        api::new_token(),
        Some(team.0.clone()),
    )
    .await
    .unwrap();
    let config = server.config().clone();
    let server_task = tokio::spawn(server.serve());
    let client = Client::builder().no_proxy().build().unwrap();
    let questions = format!("{}/api/questions", config.base_url);
    let request = |method, url: &str| {
        client
            .request(method, url)
            .header("X-Orbit-Token", &config.token)
    };

    assert_eq!(
        client.get(&questions).send().await.unwrap().status(),
        StatusCode::UNAUTHORIZED
    );
    let notices = format!("{}/api/notices", config.base_url);
    assert_eq!(
        request(reqwest::Method::GET, &notices)
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::OK
    );

    let agent = json!({"id":"agent:qa","kind":"agent","name":"QA","simulated":false});
    let body = json!({"from":agent,"text":"¿Continúo?"});
    let created: Value = request(reqwest::Method::POST, &questions)
        .json(&body)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(created["question"]["source"], "api");
    assert_eq!(created["question"]["state"], "pending");
    assert_eq!(created["question"]["options"], json!([]));

    let mut invalid = body.clone();
    invalid["from"]["kind"] = json!("person");
    assert_eq!(
        request(reqwest::Method::POST, &questions)
            .json(&invalid)
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::BAD_REQUEST
    );
    let mut invalid = body;
    invalid["state"] = json!("answered");
    assert_eq!(
        request(reqwest::Method::POST, &questions)
            .json(&invalid)
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::BAD_REQUEST
    );

    let listed: Value = request(reqwest::Method::GET, &format!("{questions}?state=pending"))
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    let entries = listed["questions"].as_array().unwrap();
    assert_eq!(entries.len(), 2);
    let bridge = entries
        .iter()
        .find(|question| question["source"] == "bridge")
        .unwrap();
    let id = bridge["id"].as_str().unwrap();
    let endpoint = format!("{questions}/{id}/answer");
    let answer = json!({"answer":"Sí, publica"});
    let response: Value = request(reqwest::Method::POST, &endpoint)
        .json(&answer)
        .send()
        .await
        .unwrap()
        .error_for_status()
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(response["question"]["state"], "answered");
    assert_eq!(
        request(reqwest::Method::POST, &endpoint)
            .json(&answer)
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::CONFLICT
    );
    let missing = format!("{questions}/missing/answer");
    assert_eq!(
        request(reqwest::Method::POST, &missing)
            .json(&answer)
            .send()
            .await
            .unwrap()
            .status(),
        StatusCode::NOT_FOUND
    );

    let notes = fs::read_to_string(team.0.join("respuestas.md")).unwrap();
    assert!(notes.contains("- **Respuesta:** Sí, publica"));
    assert_eq!(notes.matches(id).count(), 1);
    let history: Value = request(
        reqwest::Method::GET,
        &format!("{}/api/events", config.base_url),
    )
    .send()
    .await
    .unwrap()
    .json()
    .await
    .unwrap();
    assert!(history["events"].as_array().unwrap().iter().any(|event| {
        event["name"] == "question.answered"
            && event["actor"]["kind"] == "person"
            && event["payload"]["question_id"] == id
    }));
    server_task.abort();
    let _ = server_task.await;
    tokio::time::sleep(std::time::Duration::from_millis(100)).await;
}
