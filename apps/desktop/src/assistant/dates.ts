/**
 * Deterministic date resolution for the assistant (T58/H97).
 *
 * The model is allowed to choose tools and write Spanish, but not to do the arithmetic: on the
 * demo it turned «el viernes» from Thursday into Sunday and «el lunes» into Wednesday. Here the
 * weekday words are resolved in local time (today counts as the next occurrence, D-T47) and a
 * model date that sits within a few days of the resolved weekday is snapped to it.
 *
 * HUECO: this reads Spanish weekday words only; a request with a date in another language or an
 * idiom like «en quince días» keeps the model's date. The demo phrases are Spanish weekdays.
 */

const WEEKDAYS: Record<string, number> = {
  domingo: 0,
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
};

/** Words that carry no meaning when matching a commitment title to its phrase. */
const STOPWORDS = new Set([
  "el", "la", "los", "las", "un", "una", "de", "del", "y", "o", "que", "tengo", "hay", "para",
  "por", "en", "con", "mi", "mis", "me", "es", "son", "al", "a",
]);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** `YYYY-MM-DD` in local time (the model only sees dates, never UTC). */
export function isoDay(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface WeekdayDate {
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** `YYYY-MM-DD` of the next occurrence, today included. */
  date: string;
  /** The phrase around the weekday, used to match it to a commitment. */
  context: string;
}

/** Splits «… el viernes y … el lunes» on the conjunctions and punctuation people use. */
function segments(phrase: string): string[] {
  return phrase
    .split(/\s*(?:,|;|\.|\by\b|\btambien\b)\s*/iu)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

/**
 * Every weekday word in `phrase` with its next local date from `today`. Duplicates (the same
 * weekday twice) collapse to one entry so a repetition never creates two candidates.
 */
export function weekdayDates(phrase: string, today: Date): WeekdayDate[] {
  const found = new Map<number, WeekdayDate>();
  for (const context of segments(phrase)) {
    const words = normalize(context).split(/\s+/);
    for (const word of words) {
      const weekday = WEEKDAYS[word];
      if (weekday === undefined || found.has(weekday)) continue;
      const ahead = (weekday - today.getDay() + 7) % 7;
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead);
      found.set(weekday, { weekday, date: isoDay(date), context });
    }
  }
  return [...found.values()];
}

function words(value: string): string[] {
  return normalize(value)
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

function overlap(title: string, context: string): number {
  const titleWords = new Set(words(title));
  return words(context).filter((word) => titleWords.has(word)).length;
}

function parse(day: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Maximum drift (in days) that still counts as the model meaning the same weekday. */
const SNAP_DAYS = 3;
/** Same weekday is strong evidence: allow a whole week or two of drift. */
const SAME_WEEKDAY_DAYS = 14;

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** True when the phrase spells the given calendar date out, so it must not be snapped. */
function mentionsExplicitDate(phrase: string, dueDate: string): boolean {
  const normalized = normalize(phrase);
  if (normalized.includes(dueDate)) return true;
  const date = parse(dueDate);
  if (!date) return false;
  const day = date.getDate();
  const month = MONTHS[date.getMonth()];
  return new RegExp(`\\b${day}\\s+de\\s+${month}\\b`, "u").test(normalized);
}

/**
 * Returns the date the phrase really means for `title`, or the model's own `dueDate` when the
 * phrase names no weekday, shares no words with the title, or the model is far from it. Never
 * invents a date the person did not say.
 */
export function snapDueDate(title: string, dueDate: string, phrase: string, today: Date): string {
  const candidates = weekdayDates(phrase, today);
  if (candidates.length === 0) return dueDate;
  if (mentionsExplicitDate(phrase, dueDate)) return dueDate;

  const given = parse(dueDate);
  const scored = candidates.map((candidate) => ({
    candidate,
    score: overlap(title, candidate.context),
    drift: given
      ? Math.abs(
          (candidateDate(candidate.date).getTime() - given.getTime()) / (24 * 60 * 60 * 1000),
        )
      : Number.POSITIVE_INFINITY,
    sameWeekday: given ? candidateDate(candidate.date).getDay() === given.getDay() : false,
  }));
  // Prefer the phrase that shares words with the title; a lone weekday needs no match.
  const best = scored.reduce((left, right) => {
    if (right.score !== left.score) return right.score > left.score ? right : left;
    return right.drift < left.drift ? right : left;
  });
  const meaningful = best.score > 0 || candidates.length === 1;
  if (!meaningful) return dueDate;
  // The model is on the right weekday but a week (or two) off: «el lunes» means the next one.
  const limit = best.sameWeekday ? SAME_WEEKDAY_DAYS : SNAP_DAYS;
  if (best.drift > limit) return dueDate;
  return best.candidate.date;
}

function candidateDate(day: string): Date {
  // `parse` is only called with strings this module produced.
  return parse(day) as Date;
}

/** True when two dates are the same day or at most `days` apart (used to spot a duplicate). */
export function withinDays(left: string, right: string, days: number): boolean {
  const a = parse(left);
  const b = parse(right);
  if (!a || !b) return false;
  return Math.abs((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000)) <= days;
}
