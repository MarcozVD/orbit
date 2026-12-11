import type { Item } from "@orbit/shared";
import { daysBetween, dayOf } from "./dates.ts";

/** The four figures at the top of "Hoy" (D59: label, big number). Derived from what the API already returns. */
export interface Stats {
  /** Open items with a due date in the next 7 days (overdue ones count: they are the urgent ones). */
  dueThisWeek: number;
  /** Time blocks planned for today that were not dismissed. */
  plannedToday: number;
  /** Open items in total (not done, not cancelled, not a time block). */
  open: number;
  /** Items done in the last 7 days (by their last update). */
  doneThisWeek: number;
}

const OPEN = new Set(["backlog", "todo", "in_progress", "blocked"]);

export function buildStats(items: Item[], today: string): Stats {
  const real = items.filter((i) => i.kind !== "time_block");
  return {
    dueThisWeek: real.filter((i) => i.due_date && OPEN.has(i.status) && daysBetween(today, i.due_date) <= 7).length,
    plannedToday: items.filter((i) => i.kind === "time_block" && i.status !== "cancelled" && i.starts_at && dayOf(i.starts_at) === today).length,
    open: real.filter((i) => OPEN.has(i.status)).length,
    doneThisWeek: real.filter((i) => i.status === "done" && daysBetween(dayOf(i.updated_at), today) <= 7 && daysBetween(dayOf(i.updated_at), today) >= 0).length,
  };
}

/** What a given day holds, for the agenda next to the calendar: events, blocks and due items. */
export interface DayEntry {
  item: Item;
  kind: "event" | "block" | "due";
  /** `HH:MM` or empty for all-day / due. */
  time: string;
}

export function entriesOn(items: Item[], day: string): DayEntry[] {
  const out: DayEntry[] = [];
  for (const item of items) {
    if (item.status === "cancelled") continue;
    if (item.starts_at && dayOf(item.starts_at) === day) {
      out.push({ item, kind: item.kind === "time_block" ? "block" : "event", time: item.starts_at.slice(11, 16) });
    } else if (item.due_date === day && item.kind !== "time_block") {
      out.push({ item, kind: "due", time: "" });
    }
  }
  return out.sort((a, b) => (a.time || "99").localeCompare(b.time || "99") || a.item.title.localeCompare(b.item.title));
}

/** Days (`YYYY-MM-DD`) of a month that hold something, for the dots in the calendar. */
export function busyDays(items: Item[]): Set<string> {
  const days = new Set<string>();
  for (const i of items) {
    if (i.status === "cancelled") continue;
    if (i.starts_at) days.add(dayOf(i.starts_at));
    else if (i.due_date && i.kind !== "time_block") days.add(i.due_date);
  }
  return days;
}
