//! In-process proactive delivery and work planning.
mod channel;
mod messages;
mod plan;
mod telegram;

pub use channel::{Delivery, InApp, NoticeChannel};
pub use telegram::{configured_channel, HermesCli, HermesConfig, Messenger, TelegramChannel};

use std::{collections::HashMap, sync::Arc, time::Duration};

use chrono::{DateTime, FixedOffset, NaiveDate, NaiveTime, Timelike, Utc};
use orbit_core::{
    Actor, ActorKind, Item, ItemKind, ItemStatus, Notice, NoticeAnswer, ProposedBlock,
};
use plan::{deadlines, Board, Planner};
use rules::Calendar;
use serde_json::Value;
use store::{
    busy_interval, ItemFilter, NoticeResponse, NoticeResponseDraft, ProjectFilter, Store,
    StoreError,
};

pub trait Clock: Send + Sync {
    fn now(&self) -> DateTime<Utc>;
}

pub struct SystemClock;

impl Clock for SystemClock {
    fn now(&self) -> DateTime<Utc> {
        Utc::now()
    }
}

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("ORBIT_DIGEST_TIME debe usar HH:MM (hora de Bogotá)")]
    InvalidDigestTime,
    #[error("No se pudo configurar la zona horaria de Bogotá")]
    InvalidTimeZone,
    #[error("ORBIT_TELEGRAM debe ser 1/true/on o 0/false/off")]
    InvalidTelegramFlag,
    #[error("ORBIT_HERMES_PROGRAM no puede estar vacío")]
    InvalidHermesProgram,
    #[error("ORBIT_HERMES_PROFILE debe ser un nombre de perfil válido")]
    InvalidHermesProfile,
    #[error("ORBIT_HERMES_TARGET debe ser «plataforma» o «plataforma:destino»")]
    InvalidHermesTarget,
}

#[derive(Clone)]
pub struct Engine {
    store: Store,
    calendar: Arc<Calendar>,
    zone: FixedOffset,
    digest_time: NaiveTime,
    clock: Arc<dyn Clock>,
    channel: Arc<dyn NoticeChannel>,
    client_names: bool,
}

impl Engine {
    pub fn configured(store: Store, calendar: Arc<Calendar>) -> Result<Self, ConfigError> {
        let configured = match std::env::var("ORBIT_DIGEST_TIME") {
            Ok(time) => time,
            Err(std::env::VarError::NotPresent) => "08:00".into(),
            Err(_) => return Err(ConfigError::InvalidDigestTime),
        };
        let time = NaiveTime::parse_from_str(&configured, "%H:%M")
            .ok()
            .filter(|time| time.format("%H:%M").to_string() == configured)
            .ok_or(ConfigError::InvalidDigestTime)?;
        Self::with_channel(
            store,
            calendar,
            time,
            Arc::new(SystemClock),
            configured_channel()?,
        )
    }
}

impl Engine {
    pub fn new<C: NoticeChannel + 'static>(
        store: Store,
        calendar: Arc<Calendar>,
        digest_time: NaiveTime,
        clock: Arc<dyn Clock>,
        channel: C,
    ) -> Result<Self, ConfigError> {
        Self::with_channel(store, calendar, digest_time, clock, Arc::new(channel))
    }

    pub fn with_channel(
        store: Store,
        calendar: Arc<Calendar>,
        digest_time: NaiveTime,
        clock: Arc<dyn Clock>,
        channel: Arc<dyn NoticeChannel>,
    ) -> Result<Self, ConfigError> {
        // Bogotá stays at UTC−05:00 throughout the supported holiday calendars.
        let zone = FixedOffset::west_opt(5 * 3_600).ok_or(ConfigError::InvalidTimeZone)?;
        Ok(Self {
            store,
            calendar,
            zone,
            digest_time,
            clock,
            channel,
            client_names: messages::client_names_from_env(),
        })
    }

    pub async fn day_plan(
        &self,
        date: Option<NaiveDate>,
    ) -> store::Result<(NaiveDate, Vec<ProposedBlock>)> {
        let now = self.clock.now().with_timezone(&self.zone);
        let date = date.unwrap_or(now.date_naive());
        let planner = self.planner();
        let earliest = if date == now.date_naive() {
            now
        } else if let Some(open) = planner.day_time(date, 8) {
            open.with_timezone(&self.zone)
        } else {
            return Ok((date, Vec::new()));
        };
        let board = self.board().await?;
        Ok((date, planner.day_plan(&board, date, earliest)))
    }

    pub async fn tick(&self) -> store::Result<Vec<Notice>> {
        self.deliver_at(self.clock.now(), false).await
    }

    pub async fn manual_tick(&self, now: DateTime<Utc>) -> store::Result<Vec<Notice>> {
        self.deliver_at(now, true).await
    }

    pub async fn run(&self) {
        let mut interval = tokio::time::interval(Duration::from_secs(30));
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            interval.tick().await;
            if self.tick().await.is_err() {
                tracing::warn!("Orbit could not evaluate proactive notices");
            }
        }
    }

    async fn deliver_at(&self, instant: DateTime<Utc>, manual: bool) -> store::Result<Vec<Notice>> {
        let local = instant.with_timezone(&self.zone);
        let day = local.date_naive();
        let time = local.time();
        let quiet = !(7..22).contains(&time.hour());
        let digest_now =
            time >= self.digest_time && (!quiet || minute(time) == minute(self.digest_time));
        if quiet && !digest_now {
            return Ok(Vec::new());
        }
        let mut board = self.board().await?;
        let upcoming: Vec<_> = deadlines(&board.items, day)
            .into_iter()
            .take_while(|(_, due)| due.signed_duration_since(day).num_days() <= 1)
            .collect();
        let mut sent = Vec::new();

        if digest_now {
            let digest = self.digest(&board, &upcoming, local);
            self.deliver(
                &mut sent,
                digest,
                day,
                &format!("daily_digest:{day}"),
                manual,
            )
            .await?;
        }
        if !quiet && !upcoming.is_empty() {
            let projects: HashMap<_, _> = self
                .store
                .projects(ProjectFilter::default())
                .await?
                .into_iter()
                .map(|project| (project.id, project.name))
                .collect();
            for (item, due) in upcoming {
                let notice = self.deadline_notice(item, due, local, &board, &projects);
                let lead_days = due.signed_duration_since(day).num_days();
                let key = format!("deadline_soon:{}:{due}:{lead_days}", item.id);
                let interval = notice.proposed_block.as_ref().and_then(proposed_interval);
                if self.deliver(&mut sent, notice, day, &key, manual).await? {
                    board.busy.extend(interval);
                }
            }
        }
        if !quiet {
            self.reminders(&mut sent, local, manual).await?;
        }
        Ok(sent)
    }

    /// Reminders are items of kind `reminder` with a `starts_at`; the engine delivers each one
    /// once when its time arrives (within a short grace window) and respects quiet hours.
    async fn reminders(
        &self,
        sent: &mut Vec<Notice>,
        local: DateTime<FixedOffset>,
        manual: bool,
    ) -> store::Result<()> {
        let items = self
            .store
            .items(ItemFilter {
                kind: Some(ItemKind::Reminder),
                ..ItemFilter::default()
            })
            .await?;
        for item in items {
            if matches!(item.status, ItemStatus::Done | ItemStatus::Cancelled) {
                continue;
            }
            let Some(at) = item
                .starts_at
                .as_deref()
                .and_then(|value| DateTime::parse_from_rfc3339(value).ok())
            else {
                continue;
            };
            let elapsed = local.signed_duration_since(at);
            if elapsed.num_seconds() < 0 || elapsed.num_seconds() > REMINDER_GRACE_SECONDS {
                continue;
            }
            let notice = messages::reminder(&item, at.with_timezone(&self.zone), local);
            let key = format!("reminder:{}", item.id);
            self.deliver(sent, notice, local.date_naive(), &key, manual)
                .await?;
        }
        Ok(())
    }

    async fn deliver(
        &self,
        sent: &mut Vec<Notice>,
        notice: Notice,
        day: NaiveDate,
        key: &str,
        manual: bool,
    ) -> store::Result<bool> {
        let actor = Actor {
            kind: ActorKind::System,
            id: "system:notices".into(),
            name: "Orbit".into(),
            simulated: false,
        };
        if self
            .channel
            .send(
                &self.store,
                Delivery {
                    notice: &notice,
                    day,
                    key,
                    manual,
                    actor: &actor,
                },
            )
            .await?
        {
            sent.push(notice);
            return Ok(true);
        }
        Ok(false)
    }

    fn deadline_notice(
        &self,
        item: &Item,
        due: NaiveDate,
        local: DateTime<FixedOffset>,
        board: &Board,
        projects: &HashMap<String, String>,
    ) -> Notice {
        let mut block = None;
        if !board.scheduled.contains(&item.id) {
            block = self
                .planner()
                .for_deadline(item, due, local, &board.busy, 1)
                .pop();
        }
        let project = item.project_id.as_ref().and_then(|id| projects.get(id));
        messages::deadline_with_names(
            item,
            due,
            local,
            block,
            project.map(String::as_str),
            self.client_names,
        )
    }

    fn digest(
        &self,
        board: &Board,
        upcoming: &[(&Item, NaiveDate)],
        local: DateTime<FixedOffset>,
    ) -> Notice {
        let day = local.date_naive();
        let planner = self.planner();
        let from = planner.day_time(day, 0);
        let until = day.succ_opt().and_then(|date| planner.day_time(date, 0));
        let events: Vec<_> = board
            .items
            .iter()
            .filter(|item| {
                item.kind == ItemKind::Event
                    && busy_interval(item).is_some_and(|(start, end)| {
                        from.is_some_and(|from| end > from)
                            && until.is_some_and(|until| start < until)
                    })
            })
            .collect();
        let due_soon: Vec<_> = upcoming.iter().map(|(item, _)| *item).collect();
        let suggested_blocks = planner.day_plan(board, day, local);
        messages::digest(local, &events, &due_soon, suggested_blocks)
    }

    pub async fn respond(
        &self,
        id: &str,
        answer: NoticeAnswer,
        block_id: Option<String>,
        actor: &Actor,
    ) -> store::Result<NoticeResponse> {
        let record = self.store.notice(id).await?;
        // A manual QA tick supplies the reference time for its own notices only.
        let local = if record.manual {
            DateTime::parse_from_rfc3339(&record.notice.sent_at)
                .map_err(|_| StoreError::Invalid("Fecha del aviso inválida".into()))?
                .with_timezone(&self.zone)
        } else {
            self.clock.now().with_timezone(&self.zone)
        };
        let mut alternatives = Vec::new();
        if answer == NoticeAnswer::Other && record.notice.answer.is_none() {
            let excluded = record.notice.proposed_block.as_ref();
            if let Some(source) = record.notice.payload.get("item_id").and_then(Value::as_str) {
                let mut board = self.board().await?;
                if let Some((item, due)) = deadlines(&board.items, local.date_naive())
                    .into_iter()
                    .find(|(item, _)| {
                        item.id == source
                            && record
                                .notice
                                .payload
                                .get("due_date")
                                .and_then(Value::as_str)
                                == item.due_date.as_deref()
                            && !board.scheduled.contains(&item.id)
                    })
                {
                    if let Some((start, end)) = excluded.and_then(proposed_interval) {
                        board.busy.push((start, end));
                    }
                    alternatives = self
                        .planner()
                        .for_deadline(item, due, local, &board.busy, 3);
                }
            }
        }
        self.store
            .respond_to_notice(
                id,
                NoticeResponseDraft {
                    answer,
                    block_id,
                    alternatives,
                    reference_time: local,
                },
                actor,
            )
            .await
    }

    fn planner(&self) -> Planner<'_> {
        Planner {
            calendar: &self.calendar,
            zone: self.zone,
        }
    }

    async fn board(&self) -> store::Result<Board> {
        let items = self.store.items(ItemFilter::default()).await?;
        let busy = items.iter().filter_map(busy_interval).collect();
        let scheduled = self
            .store
            .scheduled_notice_sources()
            .await?
            .into_iter()
            .collect();
        Ok(Board {
            items,
            scheduled,
            busy,
        })
    }
}

/// A reminder missed while the app was closed is still delivered within this window.
const REMINDER_GRACE_SECONDS: i64 = 10 * 60;

fn minute(time: NaiveTime) -> u32 {
    time.hour() * 60 + time.minute()
}

fn proposed_interval(block: &ProposedBlock) -> Option<plan::Interval> {
    let start = DateTime::parse_from_rfc3339(&block.start)
        .ok()?
        .with_timezone(&Utc);
    let end = DateTime::parse_from_rfc3339(&block.end)
        .ok()?
        .with_timezone(&Utc);
    Some((start, end))
}
