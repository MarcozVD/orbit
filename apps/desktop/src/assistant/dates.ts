/**
 * Deterministic date resolution for the assistant (T58/H97, T66).
 *
 * The model is allowed to choose tools and write Spanish, but not to do the arithmetic: on the
 * demo it turned «el viernes» from Thursday into Sunday and «el lunes» into Wednesday, and on
 * Saturday 12 December it answered Saturday 19 for «el lunes». Here the weekday words and the
 * relative ones («hoy», «mañana», «pasado mañana», «la próxima semana») are resolved in local
 * time (today counts as the next occurrence, D-T47), and a model date that names the same day,
 * or that lands on a different day than the phrase says, is snapped to it.
 *
 * HUECO: this reads Spanish weekdays and the relative words below only; a date in another
 * language or an idiom like «en quince días» keeps the model's date. The demo phrases are
 * Spanish and covered by the tests.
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

const addDays = (date: Date, days: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** The Monday that starts the next calendar week; on a Monday it is the following one. */
function nextWeekMonday(today: Date): Date {
  const ahead = (1 - today.getDay() + 7) % 7 || 7;
  return addDays(today, ahead);
}

export type RelativeKind = "weekday" | "today" | "tomorrow" | "day_after" | "next_week";

export interface DateCandidate {
  /** `YYYY-MM-DD` in local time. */
  date: string;
  /** The phrase around the day, used to match it to a commitment. */
  context: string;
  kind: RelativeKind;
  /** 0 = Sunday … 6 = Saturday; only when the phrase says a weekday. */
  weekday?: number;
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

/** True when «mañana» is the next day and not «la mañana» (the morning). */
function namesTomorrow(normalized: string): boolean {
  const withoutAfter = normalized.replace(/\bpasado\s+manana\b/g, " ");
  const withoutMorning = withoutAfter.replace(
    /\b(?:la|esta|esa|una|de\s+la|por\s+la|en\s+la)\s+manana\b/g,
    " ",
  );
  return /\bmanana\b/.test(withoutMorning);
}

/**
 * Every day `phrase` names, with its next local date from `today`: weekdays (today included),
 * «hoy», «mañana», «pasado mañana» and «la próxima semana» (its Monday). Duplicates collapse to
 * the first phrase that named that date.
 */
export function relativeDates(phrase: string, today: Date): DateCandidate[] {
  const found = new Map<string, DateCandidate>();
  const add = (kind: RelativeKind, date: Date, context: string, weekday?: number) => {
    const day = isoDay(date);
    if (found.has(day)) return;
    found.set(day, { date: day, context, kind, ...(weekday === undefined ? {} : { weekday }) });
  };

  for (const context of segments(phrase)) {
    const normalized = normalize(context);
    for (const word of normalized.split(/\s+/)) {
      const weekday = WEEKDAYS[word];
      if (weekday === undefined) continue;
      const ahead = (weekday - today.getDay() + 7) % 7;
      add("weekday", addDays(today, ahead), context, weekday);
    }
    if (/\bpasado\s+manana\b/.test(normalized)) add("day_after", addDays(today, 2), context);
    if (namesTomorrow(normalized)) add("tomorrow", addDays(today, 1), context);
    if (/\bhoy\b/.test(normalized)) add("today", today, context);
    if (/\b(?:la\s+|esta\s+|la\s+proxima\s+)?(?:proxima|siguiente)\s+semana\b|\bsemana\s+que\s+viene\b/.test(normalized)) {
      add("next_week", nextWeekMonday(today), context);
    }
  }
  return [...found.values()];
}

/** Every weekday word in `phrase` with its next local date; kept for the callers that want only those. */
export function weekdayDates(phrase: string, today: Date): WeekdayDate[] {
  return relativeDates(phrase, today)
    .filter((candidate) => candidate.kind === "weekday")
    .map((candidate) => ({
      weekday: candidate.weekday as number,
      date: candidate.date,
      context: candidate.context,
    }));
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

/** How far a model date may sit from the day the phrase names and still be corrected. */
const NAMED_DAY_DAYS = 14;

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
  if (new RegExp(`\\b${day}\\s+de\\s+${month}\\b`, "u").test(normalized)) return true;
  // «el 19», «hasta el 19»: a written day wins over a weekday elsewhere in the phrase.
  return new RegExp(`\\b(?:el|del|para\\s+el|hasta\\s+el)\\s+${day}\\b`, "u").test(normalized);
}

/**
 * Returns the date the phrase really means for `title`, or the model's own `dueDate` when the
 * phrase names no day, shares no words with the title, spells an explicit date, or the model is
 * more than two weeks away. Never invents a day the person did not say.
 */
export function snapDueDate(title: string, dueDate: string, phrase: string, today: Date): string {
  const candidates = relativeDates(phrase, today);
  if (candidates.length === 0) return dueDate;
  if (mentionsExplicitDate(phrase, dueDate)) return dueDate;

  const given = parse(dueDate);
  if (!given) return dueDate;
  const scored = candidates.map((candidate) => ({
    candidate,
    score: overlap(title, candidate.context),
    drift: Math.abs((candidateDate(candidate.date).getTime() - given.getTime()) / (24 * 60 * 60 * 1000)),
  }));
  // Prefer the phrase that shares words with the title; a lone day needs no match.
  const best = scored.reduce((left, right) => {
    if (right.score !== left.score) return right.score > left.score ? right : left;
    return right.drift < left.drift ? right : left;
  });
  const meaningful = best.score > 0 || candidates.length === 1;
  if (!meaningful) return dueDate;
  // The model is on the right day (or two weeks off) or on the wrong one: the phrase wins.
  // A date beyond that horizon is left alone instead of guessing which week was meant.
  if (best.drift > NAMED_DAY_DAYS) return dueDate;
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
