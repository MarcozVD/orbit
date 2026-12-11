/**
 * The work planner behind `plan_blocks` (T36).
 *
 * Pure arithmetic over local dates, so it is tested without a browser or an API: given the
 * commitments (exam, delivery, hearing) and what is already on the calendar, it places blocks of
 * 60–120 minutes before each date, never on top of an event or another block, outside quiet hours
 * and under a daily cap. It never invents room: whatever does not fit comes back as unscheduled.
 */

export interface PlanCommitment {
  title: string;
  /** `YYYY-MM-DD`: the day the work has to be ready (blocks end before it). */
  due_date: string;
  hours: number;
  space_id?: string;
  project_id?: string | null;
}

export interface BusyInterval {
  /** RFC 3339. */
  start: string;
  /** RFC 3339. */
  end: string;
  /** Time blocks count toward the daily cap; meetings and classes only block time. */
  focused?: boolean;
}

export interface QuietHours {
  enabled: boolean;
  start_hour: number;
  end_hour: number;
}

export interface PlanInput {
  commitments: PlanCommitment[];
  busy: BusyInterval[];
  now: Date;
  dailyMaxMinutes?: number;
  workStartHour?: number;
  workEndHour?: number;
  quiet?: QuietHours;
  /** Maximum blocks for one call; 24 by default. */
  maxBlocks?: number;
}

export interface PlannedBlock {
  /** Index in `commitments`. */
  commitment: number;
  title: string;
  start: Date;
  end: Date;
  minutes: number;
}

export interface UnscheduledCommitment {
  title: string;
  minutes: number;
  reason: string;
}

export interface PlanResult {
  blocks: PlannedBlock[];
  unscheduled: UnscheduledCommitment[];
}

const MINUTES = 60_000;
const SLOT_MINUTES = 30;
const MIN_BLOCK = 60;
const MAX_BLOCK = 120;
/** Safety caps: a plan is a plan, not a calendar dump. */
export const MAX_HORIZON_DAYS = 366;
export const MAX_BLOCKS = 24;

const DEFAULT_QUIET: QuietHours = { enabled: true, start_hour: 22, end_hour: 7 };

export const dayKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Local midnight of a `YYYY-MM-DD`. */
export function localDay(isoDay: string): Date {
  const [year, month, day] = isoDay.split("-").map(Number);
  return new Date(year, month - 1, day);
}

const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const atHour = (day: Date, hour: number): Date => {
  const at = new Date(day);
  at.setHours(hour, 0, 0, 0);
  return at;
};

const alignUp = (date: Date, minutes: number): Date => {
  const step = minutes * MINUTES;
  return new Date(Math.ceil(date.getTime() / step) * step);
};

/** Next block size: 60–120 minutes, leaving at least 60 for the tail. */
export function nextChunk(remaining: number): number {
  if (remaining <= MAX_BLOCK) return Math.max(MIN_BLOCK, remaining);
  let size = MAX_BLOCK;
  const tail = remaining - size;
  if (tail > 0 && tail < MIN_BLOCK) size = remaining - MIN_BLOCK;
  return Math.max(MIN_BLOCK, Math.min(MAX_BLOCK, size));
}

/** The allowed hour windows of a day, removing the quiet range (possibly crossing midnight). */
export function allowedWindows(startHour: number, endHour: number, quiet: QuietHours): Array<[number, number]> {
  if (!quiet.enabled) return [[startHour, endHour]];
  if (quiet.start_hour < quiet.end_hour) {
    const windows: Array<[number, number]> = [];
    const beforeEnd = Math.min(endHour, quiet.start_hour);
    if (beforeEnd > startHour) windows.push([startHour, beforeEnd]);
    const afterStart = Math.max(startHour, quiet.end_hour);
    if (endHour > afterStart) windows.push([afterStart, endHour]);
    return windows;
  }
  // Crossing midnight: only [end_hour, start_hour) is allowed within the same day.
  const from = Math.max(startHour, quiet.end_hour);
  const to = Math.min(endHour, quiet.start_hour);
  return to > from ? [[from, to]] : [];
}

function intervalsForDay(busy: BusyInterval[], day: Date): Array<{ start: number; end: number; focused: boolean }> {
  const start = day.getTime();
  const end = addDays(day, 1).getTime();
  return busy
    .map((interval) => ({
      start: Date.parse(interval.start),
      end: Date.parse(interval.end),
      focused: interval.focused === true,
    }))
    .filter((interval) => Number.isFinite(interval.start) && Number.isFinite(interval.end) && interval.end > interval.start && interval.end > start && interval.start < end);
}

function freeSegments(windowStart: Date, windowEnd: Date, occupied: Array<{ start: number; end: number }>): Array<{ start: number; end: number }> {
  const sorted = [...occupied].sort((left, right) => left.start - right.start);
  const segments: Array<{ start: number; end: number }> = [];
  let cursor = windowStart.getTime();
  for (const interval of sorted) {
    if (interval.end <= cursor) continue;
    if (interval.start > cursor) segments.push({ start: cursor, end: Math.min(interval.start, windowEnd.getTime()) });
    cursor = Math.max(cursor, interval.end);
    if (cursor >= windowEnd.getTime()) break;
  }
  if (cursor < windowEnd.getTime()) segments.push({ start: cursor, end: windowEnd.getTime() });
  return segments.filter((segment) => segment.end - segment.start >= MIN_BLOCK * MINUTES);
}

/** Plans all commitments; blocks are placed as close to each deadline as the calendar allows. */
export function planWork(input: PlanInput): PlanResult {
  const quiet = input.quiet ?? DEFAULT_QUIET;
  const workStart = input.workStartHour ?? 8;
  const workEnd = input.workEndHour ?? 22;
  // The code enforces the daily cap, not the model: 4 h is the ceiling whatever it asks for.
  const cap = Math.min(input.dailyMaxMinutes ?? 4 * 60, 4 * 60);
  const maxBlocks = input.maxBlocks ?? MAX_BLOCKS;
  const now = input.now;
  const blocks: PlannedBlock[] = [];
  const unscheduled: UnscheduledCommitment[] = [];

  const order = input.commitments
    .map((commitment, index) => ({ commitment, index, due: localDay(commitment.due_date) }))
    .sort((left, right) => left.due.getTime() - right.due.getTime());

  for (const { commitment, index, due } of order) {
    let remaining = Math.round(commitment.hours * 60);
    if (remaining < MIN_BLOCK) {
      unscheduled.push({ title: commitment.title, minutes: remaining, reason: "Menos de una hora: no hace falta un bloque." });
      continue;
    }
    if (blocks.length >= maxBlocks) {
      unscheduled.push({
        title: commitment.title,
        minutes: remaining,
        reason: `Límite de ${maxBlocks} bloques por plan.`,
      });
      continue;
    }
    let limitHit = false;

    // Only days strictly before the deadline; today counts from "now", with a safety horizon.
    const horizonStart = localDay(dayKey(now));
    const days: Date[] = [];
    for (
      let day = addDays(due, -1), checked = 0;
      day.getTime() >= horizonStart.getTime() && checked < MAX_HORIZON_DAYS;
      day = addDays(day, -1), checked += 1
    ) {
      days.push(day);
    }

    for (const day of days) {
      if (remaining <= 0) break;
      const dayStart = dayKey(day) === dayKey(now) ? new Date(Math.max(now.getTime(), atHour(day, 0).getTime())) : day;
      const existing = intervalsForDay(input.busy, day);
      const focusedExisting = existing.filter((interval) => interval.focused).reduce((sum, interval) => sum + interval.end - interval.start, 0) / MINUTES;
      let plannedToday = blocks
        .filter((block) => dayKey(block.start) === dayKey(day))
        .reduce((sum, block) => sum + block.minutes, 0);
      if (focusedExisting + plannedToday >= cap) continue;

      for (const [fromHour, toHour] of allowedWindows(workStart, workEnd, quiet)) {
        if (remaining <= 0) break;
        const windowStart = new Date(Math.max(dayStart.getTime(), atHour(day, fromHour).getTime()));
        const windowEnd = atHour(day, toHour);
        if (windowEnd.getTime() - windowStart.getTime() < MIN_BLOCK * MINUTES) continue;
        const occupied = [
          ...existing.map((interval) => ({ start: interval.start, end: interval.end })),
          ...blocks
            .filter((block) => dayKey(block.start) === dayKey(day))
            .map((block) => ({ start: block.start.getTime(), end: block.end.getTime() })),
        ];
        for (const segment of freeSegments(windowStart, windowEnd, occupied)) {
          if (remaining <= 0) break;
          let cursor = alignUp(new Date(segment.start), SLOT_MINUTES).getTime();
          while (remaining > 0) {
            if (blocks.length >= maxBlocks) {
              limitHit = true;
              break;
            }
            const roomToday = cap - focusedExisting - plannedToday;
            if (roomToday < MIN_BLOCK) break;
            const size = Math.min(nextChunk(remaining), Math.floor((segment.end - cursor) / MINUTES), roomToday);
            if (size < MIN_BLOCK) break;
            const start = new Date(cursor);
            const end = new Date(cursor + size * MINUTES);
            // Keep the block inside the allowed window even after aligning to the half hour.
            if (end.getTime() > segment.end) break;
            blocks.push({ commitment: index, title: commitment.title, start, end, minutes: size });
            remaining -= size;
            plannedToday += size;
            cursor = end.getTime() + SLOT_MINUTES * MINUTES;
          }
        }
      }
    }

    if (remaining > 0) {
      const reason = limitHit
        ? `Límite de ${maxBlocks} bloques por plan.`
        : days.length === 0
          ? `La fecha ${commitment.due_date} es hoy o ya pasó: no queda tiempo antes.`
          : `No cabe todo antes del ${commitment.due_date}: faltan ${Math.round((remaining / 60) * 10) / 10} h.`;
      unscheduled.push({ title: commitment.title, minutes: remaining, reason });
    }
  }

  blocks.sort((left, right) => left.start.getTime() - right.start.getTime());
  return { blocks, unscheduled };
}
