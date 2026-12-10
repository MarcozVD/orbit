use std::collections::HashSet;

use chrono::{DateTime, FixedOffset, NaiveDate, TimeDelta, Utc};
use orbit_core::{Item, ItemKind, ItemStatus, ProposedBlock};
use rules::Calendar;

pub(crate) type Interval = (DateTime<Utc>, DateTime<Utc>);

pub(crate) struct Board {
    pub items: Vec<Item>,
    pub scheduled: HashSet<String>,
    pub busy: Vec<Interval>,
}

pub(crate) struct Planner<'a> {
    pub calendar: &'a Calendar,
    pub zone: FixedOffset,
}

impl Planner<'_> {
    pub(crate) fn day_plan(
        &self,
        board: &Board,
        date: NaiveDate,
        earliest: DateTime<FixedOffset>,
    ) -> Vec<ProposedBlock> {
        let mut taken = board.busy.clone();
        let mut blocks = Vec::new();
        for (item, _due) in deadlines(&board.items, date) {
            if board.scheduled.contains(&item.id) {
                continue;
            }
            let mut slots = self.slots(date, date, earliest, &taken, 1);
            if let Some((start, end)) = slots.pop() {
                taken.push((start, end));
                blocks.push(self.block(item, start, end));
            } else {
                break;
            }
        }
        blocks
    }

    pub(crate) fn for_deadline(
        &self,
        item: &Item,
        due: NaiveDate,
        now: DateTime<FixedOffset>,
        busy: &[Interval],
        limit: usize,
    ) -> Vec<ProposedBlock> {
        self.slots(now.date_naive(), due, now, busy, limit)
            .into_iter()
            .map(|(start, end)| self.block(item, start, end))
            .collect()
    }

    fn slots(
        &self,
        first: NaiveDate,
        last: NaiveDate,
        earliest: DateTime<FixedOffset>,
        busy: &[Interval],
        limit: usize,
    ) -> Vec<Interval> {
        let mut result = Vec::new();
        // A deadline notice applies to today or tomorrow. Longer-range work appears in the day plan.
        let mut date = first;
        let earliest = earliest.with_timezone(&Utc);
        while date <= last && result.len() < limit {
            if self.calendar.is_workday(date) {
                let (Some(open), Some(close)) = (self.day_time(date, 8), self.day_time(date, 18))
                else {
                    break;
                };
                if let Some(mut start) = round_up(open.max(earliest)) {
                    while let Some(end) = start.checked_add_signed(TimeDelta::hours(1)) {
                        if end > close || result.len() >= limit {
                            break;
                        }
                        let collision = busy
                            .iter()
                            .filter(|(from, to)| start < *to && end > *from)
                            .map(|(_, to)| *to)
                            .max();
                        if let Some(next_free) = collision {
                            let Some(next) = round_up(next_free) else {
                                break;
                            };
                            start = next;
                        } else {
                            result.push((start, end));
                            start = end;
                        }
                    }
                }
            }
            let Some(next) = date.succ_opt() else {
                break;
            };
            date = next;
        }
        result
    }

    pub(crate) fn day_time(&self, date: NaiveDate, hour: u32) -> Option<DateTime<Utc>> {
        date.and_hms_opt(hour, 0, 0)?
            .and_local_timezone(self.zone)
            .single()
            .map(|time| time.with_timezone(&Utc))
    }

    fn block(&self, item: &Item, start: DateTime<Utc>, end: DateTime<Utc>) -> ProposedBlock {
        ProposedBlock {
            id: format!("block:{}:{}", item.id, start.timestamp()),
            item_id: item.id.clone(),
            start: start.with_timezone(&self.zone).to_rfc3339(),
            end: end.with_timezone(&self.zone).to_rfc3339(),
            reason: format!("Preparar «{}» antes del vencimiento", item.title),
        }
    }
}

pub(crate) fn deadlines(items: &[Item], since: NaiveDate) -> Vec<(&Item, NaiveDate)> {
    let mut due: Vec<_> = items
        .iter()
        .filter_map(|item| {
            if item.kind != ItemKind::Deadline
                || matches!(item.status, ItemStatus::Done | ItemStatus::Cancelled)
            {
                return None;
            }
            let date = item.due_date.as_deref()?.parse::<NaiveDate>().ok()?;
            (date >= since).then_some((item, date))
        })
        .collect();
    due.sort_by(|(left, left_date), (right, right_date)| {
        left_date
            .cmp(right_date)
            .then_with(|| left.id.cmp(&right.id))
    });
    due
}

fn round_up(time: DateTime<Utc>) -> Option<DateTime<Utc>> {
    let remainder = time.timestamp().rem_euclid(900);
    if remainder == 0 && time.timestamp_subsec_nanos() == 0 {
        Some(time)
    } else {
        DateTime::from_timestamp(time.timestamp().checked_add(900 - remainder)?, 0)
    }
}
