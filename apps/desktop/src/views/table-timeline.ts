/**
 * The two new ways to look at a space (T50 Q28, R3 §1): Tabla (many columns, sort and filter) and
 * Cronograma (bars in time). Pure helpers, tested; the views only paint them. Both read the same
 * items as Tablero and Lista: the view is presentation, never a new schema.
 */
import type { Item } from "@orbit/shared";

export type SortKey = "title" | "status" | "priority" | "due_date" | "updated_at";
export type SortDir = "asc" | "desc";

const STATUS_ORDER = ["in_progress", "todo", "blocked", "backlog", "done", "cancelled"];
const PRIORITY_ORDER = ["urgent", "high", "medium", "low"];

function rank(list: string[], value: string): number {
  const at = list.indexOf(value);
  return at === -1 ? list.length : at;
}

/** Sorted copy. Empty dates go last in both directions, ties by title. */
export function sortItems(items: Item[], key: SortKey, dir: SortDir): Item[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    let diff = 0;
    if (key === "status") diff = rank(STATUS_ORDER, a.status) - rank(STATUS_ORDER, b.status);
    else if (key === "priority") diff = rank(PRIORITY_ORDER, a.priority) - rank(PRIORITY_ORDER, b.priority);
    else if (key === "title") diff = a.title.localeCompare(b.title, "es");
    else {
      const x = a[key];
      const y = b[key];
      if (!x && !y) diff = 0;
      else if (!x) return 1;
      else if (!y) return -1;
      else diff = x.localeCompare(y);
    }
    return diff * sign || a.title.localeCompare(b.title, "es");
  });
}

/** Rows whose title, description or tags contain every word typed (accent-insensitive). */
export function filterItems(items: Item[], query: string): Item[] {
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((item) => {
    const hay = fold([item.title, item.description ?? "", ...item.tags].join(" "));
    return words.every((w) => hay.includes(w));
  });
}

const DAY = 86_400_000;
const day = (iso: string) => iso.slice(0, 10);
const toDate = (iso: string) => {
  const [y, m, d] = day(iso).split("-").map(Number);
  return new Date(y, m - 1, d);
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export interface Bar {
  item: Item;
  start: string;
  end: string;
  /** Left edge and width as fractions of the window (0–1), clipped to it. */
  left: number;
  width: number;
  /** The bar has a real start (event or block); otherwise it runs from when it was created. */
  dated: boolean;
}

/**
 * Bars for the window `[from, from + days)`. A bar runs from `starts_at` (or the creation day) to
 * `ends_at` / `due_date`. Items with no end date are left out: the timeline only shows what has a date.
 */
export function timelineBars(items: Item[], from: string, days: number): Bar[] {
  const origin = toDate(from).getTime();
  const span = days * DAY;
  const bars: Bar[] = [];
  for (const item of items) {
    const endIso = item.ends_at ?? item.due_date;
    if (!endIso) continue;
    const startIso = item.starts_at ?? item.created_at;
    let start = toDate(startIso).getTime();
    const end = toDate(endIso).getTime() + DAY;
    if (start >= end) start = end - DAY;
    const a = Math.max(start, origin);
    const b = Math.min(end, origin + span);
    if (b <= a) continue;
    bars.push({ item, start: day(startIso), end: day(endIso), left: (a - origin) / span, width: (b - a) / span, dated: Boolean(item.starts_at) });
  }
  return bars.sort((x, y) => x.end.localeCompare(y.end) || x.item.title.localeCompare(y.item.title, "es"));
}

/** Monday of the week before `today`, so the window opens with a little of the past. */
export function timelineStart(today: string): string {
  const d = toDate(today);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7);
  return iso(d);
}

/** The Mondays of the window, as `YYYY-MM-DD`. */
export function weekTicks(from: string, days: number): string[] {
  const out: string[] = [];
  const d = toDate(from);
  for (let i = 0; i < days; i += 7) {
    out.push(iso(d));
    d.setDate(d.getDate() + 7);
  }
  return out;
}
