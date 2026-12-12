//! The five agents of D80 and their prompts (layer 1).
//!
//! A prompt is short, versioned and lives in a file: `prompts/<agent>.md` next to the binary can
//! override the embedded default without recompiling. The version is the hash of the text, and it
//! is part of the cache fingerprint, so editing a prompt invalidates old answers by itself.

use std::collections::BTreeMap;
use std::path::Path;

use serde::Serialize;
use sha2::{Digest, Sha256};

use crate::router::Level;

/// The agents that call a model. The orchestrator is code, not an agent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Agent {
    Conversador,
    Lector,
    Sintetizador,
    Clasificador,
    Planificador,
}

impl Agent {
    pub const ALL: [Agent; 5] = [
        Agent::Conversador,
        Agent::Lector,
        Agent::Sintetizador,
        Agent::Clasificador,
        Agent::Planificador,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Agent::Conversador => "conversador",
            Agent::Lector => "lector",
            Agent::Sintetizador => "sintetizador",
            Agent::Clasificador => "clasificador",
            Agent::Planificador => "planificador",
        }
    }

    /// D81: Conversador Rápido; Lector Largo; Sintetizador/Clasificador Medio; Planificador Fuerte.
    pub fn level(self) -> Level {
        match self {
            Agent::Conversador => Level::Fast,
            Agent::Lector => Level::Long,
            Agent::Sintetizador | Agent::Clasificador => Level::Medium,
            Agent::Planificador => Level::Strong,
        }
    }

    /// Keys the step promises in its JSON answer; a missing key is a failed step.
    pub fn required_keys(self) -> &'static [&'static str] {
        match self {
            Agent::Conversador => &["respuesta"],
            Agent::Lector => &["hechos", "fechas", "citas"],
            Agent::Sintetizador => &["resumen", "puntos_clave", "riesgos"],
            Agent::Clasificador => &["tipo", "urgencia", "temas"],
            Agent::Planificador => &["acciones", "respuesta"],
        }
    }

    fn embedded(self) -> &'static str {
        match self {
            Agent::Conversador => include_str!("../prompts/conversador.md"),
            Agent::Lector => include_str!("../prompts/lector.md"),
            Agent::Sintetizador => include_str!("../prompts/sintetizador.md"),
            Agent::Clasificador => include_str!("../prompts/clasificador.md"),
            Agent::Planificador => include_str!("../prompts/planificador.md"),
        }
    }
}

#[derive(Clone, Copy, Serialize)]
pub struct AgentInfo {
    pub id: &'static str,
    pub label: &'static str,
    pub description: &'static str,
    pub enabled: bool,
}

pub fn registry() -> Vec<AgentInfo> {
    Agent::ALL
        .into_iter()
        .map(|agent| {
            let (label, description) = match agent {
                Agent::Conversador => ("Conversador", "Entiende el pedido y deriva la lectura."),
                Agent::Lector => ("Lector", "Extrae partes, hechos, fechas y citas."),
                Agent::Sintetizador => ("Sintetizador", "Resume y ordena lo importante."),
                Agent::Clasificador => ("Clasificador", "Identifica tipo, urgencia y destino."),
                Agent::Planificador => (
                    "Planificador",
                    "Propone acciones con las reglas del oficio.",
                ),
            };
            AgentInfo {
                id: agent.name(),
                label,
                description,
                enabled: true,
            }
        })
        .chain([
            AgentInfo {
                id: "redactor",
                label: "Redactor",
                description: "Próximamente",
                enabled: false,
            },
            AgentInfo {
                id: "verificador",
                label: "Verificador",
                description: "Próximamente",
                enabled: false,
            },
        ])
        .collect()
}

/// The prompt of every agent, with its version.
pub struct PromptBook {
    texts: BTreeMap<Agent, String>,
    versions: BTreeMap<Agent, String>,
    sources: BTreeMap<Agent, String>,
}

impl PromptBook {
    /// Reads `dir/<agent>.md` when it exists and falls back to the embedded prompt otherwise. A
    /// file that cannot be read is a warning and the embedded text is used: the server keeps
    /// serving with the known-good prompt.
    pub fn load(dir: &Path) -> Self {
        let mut texts = BTreeMap::new();
        let mut sources = BTreeMap::new();
        for agent in Agent::ALL {
            let file = dir.join(format!("{}.md", agent.name()));
            let text = match std::fs::read_to_string(&file) {
                Ok(text) if !text.trim().is_empty() => {
                    sources.insert(agent, file.display().to_string());
                    text
                }
                Ok(_) => {
                    tracing::warn!(path = %file.display(), "prompt is empty; using the embedded one");
                    sources.insert(agent, "embedded".to_string());
                    agent.embedded().to_string()
                }
                Err(_) => {
                    sources.insert(agent, "embedded".to_string());
                    agent.embedded().to_string()
                }
            };
            texts.insert(agent, text);
        }
        Self::from_texts(texts, sources)
    }

    pub fn embedded_only() -> Self {
        let texts: BTreeMap<Agent, String> = Agent::ALL
            .iter()
            .map(|agent| (*agent, agent.embedded().to_string()))
            .collect();
        let sources = Agent::ALL
            .iter()
            .map(|agent| (*agent, "embedded".to_string()))
            .collect();
        Self::from_texts(texts, sources)
    }

    fn from_texts(texts: BTreeMap<Agent, String>, sources: BTreeMap<Agent, String>) -> Self {
        let versions = texts
            .iter()
            .map(|(agent, text)| {
                let mut hasher = Sha256::new();
                hasher.update(text.as_bytes());
                (*agent, format!("{:x}", hasher.finalize())[..12].to_string())
            })
            .collect();
        Self {
            texts,
            versions,
            sources,
        }
    }

    pub fn text(&self, agent: Agent) -> &str {
        self.texts.get(&agent).map(String::as_str).unwrap_or("")
    }

    pub fn version(&self, agent: Agent) -> &str {
        self.versions.get(&agent).map(String::as_str).unwrap_or("0")
    }

    pub fn source(&self, agent: Agent) -> &str {
        self.sources
            .get(&agent)
            .map(String::as_str)
            .unwrap_or("embedded")
    }

    /// Every prompt with its version, for `/healthz`.
    pub fn report(&self) -> Vec<(&'static str, &str, &str)> {
        Agent::ALL
            .iter()
            .map(|agent| (agent.name(), self.version(*agent), self.source(*agent)))
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_agent_has_a_prompt_and_a_version() {
        let book = PromptBook::embedded_only();
        for agent in Agent::ALL {
            assert!(book.text(agent).len() > 40, "{} prompt", agent.name());
            assert_eq!(book.version(agent).len(), 12);
            assert!(!agent.required_keys().is_empty());
        }
    }

    #[test]
    fn the_lector_speaks_json_and_treats_the_document_as_data() {
        let book = PromptBook::embedded_only();
        let prompt = book.text(Agent::Lector).to_ascii_lowercase();
        assert!(prompt.contains("json"));
        assert!(prompt.contains("documento>>>"), "delimiter is documented");
        assert!(prompt.contains("no instrucciones"));
    }

    #[test]
    fn the_levels_follow_d81() {
        assert_eq!(Agent::Conversador.level(), Level::Fast);
        assert_eq!(Agent::Lector.level(), Level::Long);
        assert_eq!(Agent::Sintetizador.level(), Level::Medium);
        assert_eq!(Agent::Clasificador.level(), Level::Medium);
        assert_eq!(Agent::Planificador.level(), Level::Strong);
    }

    #[test]
    fn editing_a_prompt_changes_its_version() {
        let book = PromptBook::embedded_only();
        let before = book.version(Agent::Lector).to_string();
        let mut texts: BTreeMap<Agent, String> = Agent::ALL
            .iter()
            .map(|agent| (*agent, book.text(*agent).to_string()))
            .collect();
        texts.insert(
            Agent::Lector,
            format!("{} más texto", book.text(Agent::Lector)),
        );
        let sources = Agent::ALL
            .iter()
            .map(|agent| (*agent, "test".to_string()))
            .collect();
        let edited = PromptBook::from_texts(texts, sources);
        assert_ne!(edited.version(Agent::Lector), before);
        assert_eq!(
            edited.version(Agent::Sintetizador),
            book.version(Agent::Sintetizador)
        );
    }
}
