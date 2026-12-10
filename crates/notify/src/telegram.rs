//! Telegram delivery through the Hermes gateway.
//!
//! Orbit never polls its own bot: the gateway owns the bot token and a second poller would
//! collide (HTTP 409, D12). Outbound messages go through `hermes send`, invoked as a child
//! process with an argument vector — never through a shell with interpolated text (L4.5).
//!
//! Configuration is read from the environment (`ORBIT_TELEGRAM`, `ORBIT_HERMES_PROGRAM`,
//! `ORBIT_HERMES_PROFILE`, `ORBIT_HERMES_TARGET`). Inbound replies reach the API through the
//! gateway hook installed from `hermes-hook/`; see that directory.

use std::{
    ffi::OsString,
    future::Future,
    pin::Pin,
    process::{Command, Stdio},
    sync::Arc,
    thread,
    time::{Duration, Instant},
};

use store::Store;

use crate::channel::{Delivery, NoticeChannel};

/// Telegram rejects messages over 4096 characters; leave room for the wrapper Hermes adds.
const MAX_MESSAGE_CHARS: usize = 3_500;
const SEND_TIMEOUT: Duration = Duration::from_secs(45);
const POLL_INTERVAL: Duration = Duration::from_millis(100);

/// Validated `hermes send` invocation. Every field comes from the operator's environment, but it
/// is still checked so a typo cannot turn into an extra CLI flag.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HermesConfig {
    pub program: OsString,
    pub profile: Option<String>,
    pub target: String,
}

impl HermesConfig {
    /// Reads the demo defaults: the `hermes` binary on `PATH`, the default Hermes profile and the
    /// `telegram` home channel.
    pub fn from_env() -> Result<Self, crate::ConfigError> {
        let program = std::env::var_os("ORBIT_HERMES_PROGRAM").unwrap_or_else(|| "hermes".into());
        let profile = match std::env::var("ORBIT_HERMES_PROFILE") {
            Ok(value) if value.is_empty() => None,
            Ok(value) => Some(value),
            Err(std::env::VarError::NotPresent) => None,
            Err(_) => return Err(crate::ConfigError::InvalidHermesProfile),
        };
        let target = match std::env::var("ORBIT_HERMES_TARGET") {
            Ok(value) => value,
            Err(std::env::VarError::NotPresent) => "telegram".into(),
            Err(_) => return Err(crate::ConfigError::InvalidHermesTarget),
        };
        Self::new(program, profile, target)
    }

    pub fn new(
        program: impl Into<OsString>,
        profile: Option<String>,
        target: impl Into<String>,
    ) -> Result<Self, crate::ConfigError> {
        let program = program.into();
        let program_text = program.to_string_lossy();
        if program_text.trim().is_empty() || program_text.contains('\0') {
            return Err(crate::ConfigError::InvalidHermesProgram);
        }
        if let Some(profile) = profile.as_deref() {
            let valid = !profile.is_empty()
                && profile.len() <= 64
                && profile
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'-'))
                && profile
                    .bytes()
                    .next()
                    .is_some_and(|byte| byte.is_ascii_alphanumeric());
            if !valid {
                return Err(crate::ConfigError::InvalidHermesProfile);
            }
        }
        let target = target.into();
        if !valid_target(&target) {
            return Err(crate::ConfigError::InvalidHermesTarget);
        }
        Ok(Self {
            program,
            profile,
            target,
        })
    }

    /// The exact argv for `hermes send`. The message always travels as one argument after `--`,
    /// so it can never be parsed as a flag or split into commands.
    fn args(&self, message: &str) -> Vec<String> {
        let mut args = Vec::with_capacity(7);
        if let Some(profile) = &self.profile {
            args.push("-p".into());
            args.push(profile.clone());
        }
        args.push("send".into());
        args.push("--to".into());
        args.push(self.target.clone());
        args.push("--".into());
        args.push(truncate(message, MAX_MESSAGE_CHARS));
        args
    }
}

fn valid_target(target: &str) -> bool {
    let mut parts = target.splitn(2, ':');
    let Some(platform) = parts.next() else {
        return false;
    };
    let platform_ok = !platform.is_empty()
        && platform.len() <= 32
        && platform.bytes().next().is_some_and(|byte| byte.is_ascii_lowercase())
        && platform
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'_');
    if !platform_ok {
        return false;
    }
    match parts.next() {
        None => true,
        Some(channel) => {
            !channel.is_empty()
                && channel.len() <= 128
                && channel.bytes().all(|byte| {
                    byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'@' | b'#' | b':' | b'.' | b'+' | b'-')
                })
        }
    }
}

fn truncate(message: &str, limit: usize) -> String {
    let mut chars = message.chars();
    let head: String = chars.by_ref().take(limit).collect();
    if chars.next().is_some() {
        format!("{}…", head.trim_end())
    } else {
        head
    }
}

/// Transport seam so tests run without Hermes and without network access.
pub trait Messenger: Send + Sync {
    fn deliver<'a>(
        &'a self,
        message: &'a str,
    ) -> Pin<Box<dyn Future<Output = Result<(), String>> + Send + 'a>>;
}

/// The real transport: `hermes send` as a child process, no shell, stdout/stderr discarded.
#[derive(Clone)]
pub struct HermesCli {
    config: HermesConfig,
}

impl HermesCli {
    pub fn new(config: HermesConfig) -> Self {
        Self { config }
    }
}

impl Messenger for HermesCli {
    fn deliver<'a>(
        &'a self,
        message: &'a str,
    ) -> Pin<Box<dyn Future<Output = Result<(), String>> + Send + 'a>> {
        let config = self.config.clone();
        let message = message.to_owned();
        Box::pin(async move {
            tokio::task::spawn_blocking(move || run(&config, &message))
                .await
                .map_err(|error| format!("hermes task failed: {error}"))?
        })
    }
}

fn run(config: &HermesConfig, message: &str) -> Result<(), String> {
    let mut child = Command::new(&config.program)
        .args(config.args(message))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("could not start hermes: {}", error.kind()))?;
    let deadline = Instant::now() + SEND_TIMEOUT;
    loop {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => return Ok(()),
            Ok(Some(status)) => return Err(format!("hermes send exited with {status}")),
            Ok(None) if Instant::now() < deadline => thread::sleep(POLL_INTERVAL),
            Ok(None) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("hermes send timed out".into());
            }
            Err(error) => return Err(format!("could not wait for hermes: {}", error.kind())),
        }
    }
}

/// Publishes the notice in the app and mirrors it to Telegram. A transport failure is logged
/// without the message body (it may name a client, L4.10) and the notice stays in the in-app
/// history, so nothing is lost.
#[derive(Clone)]
pub struct TelegramChannel {
    config: HermesConfig,
    messenger: Arc<dyn Messenger>,
}

impl TelegramChannel {
    pub fn new(config: HermesConfig) -> Self {
        let messenger = Arc::new(HermesCli::new(config.clone()));
        Self { config, messenger }
    }

    #[cfg(test)]
    fn with_messenger(config: HermesConfig, messenger: Arc<dyn Messenger>) -> Self {
        Self { config, messenger }
    }
}

impl NoticeChannel for TelegramChannel {
    fn send<'a>(
        &'a self,
        store: &'a Store,
        delivery: Delivery<'a>,
    ) -> Pin<Box<dyn Future<Output = store::Result<bool>> + Send + 'a>> {
        Box::pin(async move {
            let published = store
                .publish_notice(
                    delivery.notice,
                    delivery.day,
                    delivery.key,
                    delivery.manual,
                    delivery.actor,
                )
                .await?;
            if !published {
                return Ok(false);
            }
            if let Err(reason) = self.messenger.deliver(&delivery.notice.message).await {
                tracing::warn!(
                    notice = %delivery.notice.id,
                    target = %self.config.target,
                    "Telegram delivery failed: {reason}"
                );
            }
            Ok(true)
        })
    }
}

/// Builds the channel selected by `ORBIT_TELEGRAM`: Telegram when enabled, in-app otherwise.
pub fn configured_channel() -> Result<Arc<dyn NoticeChannel>, crate::ConfigError> {
    if telegram_enabled()? {
        Ok(Arc::new(TelegramChannel::new(HermesConfig::from_env()?)))
    } else {
        Ok(Arc::new(crate::InApp))
    }
}

fn telegram_enabled() -> Result<bool, crate::ConfigError> {
    match std::env::var("ORBIT_TELEGRAM") {
        Ok(value) => match value.trim().to_ascii_lowercase().as_str() {
            "1" | "true" | "on" | "yes" => Ok(true),
            "0" | "false" | "off" | "no" | "" => Ok(false),
            _ => Err(crate::ConfigError::InvalidTelegramFlag),
        },
        Err(std::env::VarError::NotPresent) => Ok(false),
        Err(_) => Err(crate::ConfigError::InvalidTelegramFlag),
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use chrono::{NaiveDate, TimeZone};
    use orbit_core::{Actor, ActorKind, Notice, NoticeAnswer, NoticeKind};
    use store::Store;

    use super::*;
    use crate::channel::Delivery;

    struct FakeMessenger {
        messages: Mutex<Vec<String>>,
        fail: bool,
    }

    impl Messenger for FakeMessenger {
        fn deliver<'a>(
            &'a self,
            message: &'a str,
        ) -> Pin<Box<dyn Future<Output = Result<(), String>> + Send + 'a>> {
            Box::pin(async move {
                self.messages.lock().unwrap().push(message.to_owned());
                if self.fail {
                    Err("simulated transport failure".into())
                } else {
                    Ok(())
                }
            })
        }
    }

    fn notice(message: &str) -> Notice {
        Notice {
            id: "notice:1".into(),
            kind: NoticeKind::DeadlineSoon,
            sent_at: "2026-09-10T07:30:00-05:00".into(),
            message: message.into(),
            payload: serde_json::Map::new(),
            proposed_block: None,
            answer: None::<NoticeAnswer>,
        }
    }

    fn actor() -> Actor {
        Actor {
            kind: ActorKind::System,
            id: "system:notices".into(),
            name: "Orbit".into(),
            simulated: false,
        }
    }

    fn config() -> HermesConfig {
        HermesConfig::new("hermes", Some("equipo".into()), "telegram").unwrap()
    }

    #[test]
    fn argv_matches_the_cli_contract_and_never_interpolates_the_message() {
        let config = config();
        let message = "SÍ 0f0e; rm -rf / --to other\nsegunda línea \u{201c}con comillas\u{201d}";
        let args = config.args(message);
        assert_eq!(
            args,
            vec![
                "-p",
                "equipo",
                "send",
                "--to",
                "telegram",
                "--",
                message
            ]
        );
    }

    #[test]
    fn rejects_unsafe_profiles_and_targets() {
        assert!(HermesConfig::new("hermes", Some("-flag".into()), "telegram").is_err());
        assert!(HermesConfig::new("hermes", None, "-to").is_err());
        assert!(HermesConfig::new("hermes", None, "telegram\n--to other").is_err());
        assert!(HermesConfig::new("hermes", None, "telegram:-100123:55").is_ok());
        assert!(HermesConfig::new("hermes", Some("equipo".into()), "telegram").is_ok());
        assert!(HermesConfig::new("", None, "telegram").is_err());
    }

    #[tokio::test]
    async fn publishes_once_and_mirrors_only_new_deliveries() {
        let store = Store::memory().await.unwrap();
        let actor = actor();
        let messenger = Arc::new(FakeMessenger {
            messages: Mutex::new(Vec::new()),
            fail: false,
        });
        let channel = TelegramChannel::with_messenger(config(), messenger.clone());
        let notice = notice("[Orbit] Mañana vence el término (2026-09-11).");
        let day = NaiveDate::from_ymd_opt(2026, 9, 10).unwrap();

        let first = channel
            .send(
                &store,
                Delivery {
                    notice: &notice,
                    day,
                    key: "deadline_soon:item:1",
                    manual: false,
                    actor: &actor,
                },
            )
            .await
            .unwrap();
        let second = channel
            .send(
                &store,
                Delivery {
                    notice: &notice,
                    day,
                    key: "deadline_soon:item:1",
                    manual: false,
                    actor: &actor,
                },
            )
            .await
            .unwrap();

        assert!(first);
        assert!(!second);
        assert_eq!(messenger.messages.lock().unwrap().len(), 1);
        let stored = store.notices(None, None).await.unwrap();
        assert_eq!(stored.len(), 1);
        assert_eq!(
            stored[0].sent_at,
            chrono::FixedOffset::west_opt(5 * 3_600)
                .unwrap()
                .with_ymd_and_hms(2026, 9, 10, 7, 30, 0)
                .unwrap()
                .to_rfc3339()
        );
    }

    #[tokio::test]
    async fn keeps_the_notice_when_telegram_is_unreachable() {
        let store = Store::memory().await.unwrap();
        let actor = actor();
        let messenger = Arc::new(FakeMessenger {
            messages: Mutex::new(Vec::new()),
            fail: true,
        });
        let channel = TelegramChannel::with_messenger(config(), messenger);
        let delivered = channel
            .send(
                &store,
                Delivery {
                    notice: &notice("[Orbit] Recordatorio: llamar al juzgado"),
                    day: NaiveDate::from_ymd_opt(2026, 9, 10).unwrap(),
                    key: "reminder:item:1",
                    manual: false,
                    actor: &actor,
                },
            )
            .await
            .unwrap();
        assert!(delivered);
        assert_eq!(store.notices(None, None).await.unwrap().len(), 1);
    }

    #[test]
    fn truncates_long_messages_on_a_character_boundary() {
        let message = "ñ".repeat(MAX_MESSAGE_CHARS + 10);
        let args = config().args(&message);
        let sent = args.last().unwrap();
        assert_eq!(sent.chars().count(), MAX_MESSAGE_CHARS + 1);
        assert!(sent.ends_with('…'));
    }

    /// Manual check of the real transport (sends one message to the person's Telegram):
    ///
    /// ```text
    /// ORBIT_TELEGRAM=1 cargo test -p notify sends_a_real_message -- --ignored
    /// ```
    #[tokio::test]
    #[ignore = "sends a real Telegram message through the local Hermes gateway"]
    async fn sends_a_real_message_through_hermes() {
        if !telegram_enabled().unwrap_or(false) {
            return;
        }
        let cli = HermesCli::new(HermesConfig::from_env().unwrap());
        cli.deliver("[Orbit] Prueba de T9: el canal de Telegram está listo.")
            .await
            .expect("hermes send should succeed");
    }
}
