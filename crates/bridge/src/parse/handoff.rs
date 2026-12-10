use orbit_core::RunStatus;
use store::{BridgeRun, BridgeSnapshot};

use super::{
    actor, push_question, question_text, remember, run_id, run_status, task_key, visible_lines,
};

pub(crate) fn read(filename: &str, document: &str, snapshot: &mut BridgeSnapshot) {
    let mut lines = visible_lines(document);
    let Some(heading) = lines.next().and_then(|line| line.strip_prefix("# ")) else {
        return;
    };
    let mut columns = heading.trim_start_matches("Handoff ").splitn(3, " — ");
    let (Some(task), Some(author_field)) = (columns.next().and_then(task_key), columns.next())
    else {
        return;
    };
    let alternate = author_field.split_once(':');
    let Some(author) = actor(alternate.map_or(author_field, |(name, _)| name)) else {
        return;
    };
    let body: Vec<_> = lines.collect();
    let status = columns.next().and_then(run_status).or_else(|| {
        alternate.map(|(_, details)| {
            run_status(details)
                .or_else(|| {
                    body.iter()
                        .find_map(|line| line.strip_prefix("## ").and_then(run_status))
                })
                .unwrap_or(RunStatus::Running)
        })
    });
    let Some(status) = status else {
        return;
    };
    remember(snapshot, &author);
    snapshot.runs.push(BridgeRun {
        id: run_id(Some(&task), &author),
        task: Some(task),
        actor: author.clone(),
        status,
    });
    for line in body {
        if let Some(text) = question_text(line) {
            push_question(snapshot, &author, text, filename);
        }
    }
}
