use serde_json::Value;

/// Keep the provider's text unless confidence metadata identifies a trailing hallucination.
pub(crate) fn transcript(body: &Value) -> Option<String> {
    let text = body.get("text")?.as_str()?;
    let Some(segments) = body.get("segments").and_then(Value::as_array) else {
        return Some(text.to_owned());
    };
    let end = segments
        .iter()
        .rposition(|segment| !uncertain_tail(segment))
        .map_or(0, |index| index + 1);
    if end == segments.len() {
        return Some(text.to_owned());
    }
    Some(
        segments[..end]
            .iter()
            .map(|segment| segment.get("text")?.as_str().map(str::trim))
            .collect::<Option<Vec<_>>>()?
            .join(" "),
    )
}

fn uncertain_tail(segment: &Value) -> bool {
    let (Some(text), Some(silence), Some(confidence)) = (
        segment.get("text").and_then(Value::as_str),
        segment.get("no_speech_prob").and_then(Value::as_f64),
        segment.get("avg_logprob").and_then(Value::as_f64),
    ) else {
        return false;
    };
    let closing = text
        .trim_matches(|character: char| !character.is_alphanumeric())
        .to_lowercase();
    let typical_outro = matches!(
        closing.as_str(),
        "gracias" | "muchas gracias" | "gracias por ver el video" | "gracias por ver el vídeo"
    ) || closing.starts_with("subtítulos por ");
    (silence >= 0.75 && confidence <= -1.0)
        || (typical_outro && silence >= 0.55 && confidence <= -0.75)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn ignores_an_uncertain_outro_but_preserves_a_spoken_thanks() {
        let response = |silence, confidence| {
            json!({
                "text": "¿Qué tengo hoy? Gracias.",
                "segments": [
                    {"text": "¿Qué tengo hoy?", "no_speech_prob": 0.1, "avg_logprob": -0.2},
                    {"text": " Gracias.", "no_speech_prob": silence, "avg_logprob": confidence}
                ]
            })
        };
        assert_eq!(
            transcript(&response(0.83, -0.9)).as_deref(),
            Some("¿Qué tengo hoy?")
        );
        assert_eq!(
            transcript(&response(0.7, -0.2)).as_deref(),
            Some("¿Qué tengo hoy? Gracias.")
        );
        assert_eq!(
            transcript(&json!({"text": "Gracias."})).as_deref(),
            Some("Gracias.")
        );
    }

    #[test]
    fn removes_only_the_uncertain_tail_and_can_return_empty_text() {
        let uncertain = json!({"text": "Gracias.", "no_speech_prob": 0.98, "avg_logprob": -1.5});
        let certain = json!({"text": "¿Y mañana?", "no_speech_prob": 0.01, "avg_logprob": -0.2});
        assert_eq!(
            transcript(&json!({"text": "Gracias. ¿Y mañana?", "segments": [&uncertain, certain]}))
                .as_deref(),
            Some("Gracias. ¿Y mañana?")
        );
        assert_eq!(
            transcript(&json!({"text": "Gracias.", "segments": [uncertain]})).as_deref(),
            Some("")
        );
    }
}
