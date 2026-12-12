/**
 * Figures of Inicio (T42 Q11), from the store only: four counts, the weekly "done vs due" series,
 * the latest touched items and the progress of each project. Pure and deterministic (tested).
 */

import type { Item, Project } from "@orbit/shared";

const open = (i: Item) => i.status !== "done" && i.status !== "cancelled" && i.kind !== "time_block";

const DAY = 86_400_000;
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Monday 00:00 local of the week that contains `d`. */
export function weekStart(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - offset);
  return x;
}

export interface DashboardStats {
  dueToday: number;
  dueWeek: number;
  active: number;
  inbox: number;
}

export function dashboardStats(items: Item[], now: Date): DashboardStats {
  const today = dayKey(now);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  const endKey = dayKey(end);
  const live = items.filter(open);
  return {
    dueToday: live.filter((i) => i.due_date !== null && i.due_date <= today).length,
    dueWeek: live.filter((i) => i.due_date !== null && i.due_date > today && i.due_date <= endKey).length,
    active: live.filter((i) => i.status === "in_progress" || i.status === "todo").length,
    inbox: live.filter((i) => i.status === "backlog").length,
  };
}

/** The three figures of the profile header (T50 Q31): done this month, due in the next 7 days, open. */
export function profileFigures(items: Item[], now: Date): { doneMonth: number; dueSoon: number; open: number } {
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const today = dayKey(now);
  const endKey = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
  const live = items.filter(open);
  return {
    doneMonth: items.filter((i) => i.status === "done" && i.kind !== "time_block" && i.updated_at.slice(0, 7) === month).length,
    dueSoon: live.filter((i) => i.due_date !== null && i.due_date >= today && i.due_date <= endKey).length,
    open: live.length,
  };
}

export interface WeekPoint {
  /** Short label, e.g. "7 dic". */
  label: string;
  /** Items finished that week (by last update). */
  done: number;
  /** Items due that week (open or done). */
  due: number;
  /** True for the current week. */
  current: boolean;
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** `before` weeks back and `after` weeks ahead of the current one, Monday-based. */
export function weeklySeries(items: Item[], now: Date, before = 5, after = 2): WeekPoint[] {
  const first = weekStart(now);
  const points: WeekPoint[] = [];
  for (let w = -before; w <= after; w++) {
    const start = new Date(first.getTime());
    start.setDate(start.getDate() + w * 7);
    const stop = new Date(start.getTime());
    stop.setDate(stop.getDate() + 7);
    const from = dayKey(start);
    const to = dayKey(stop);
    const inWeek = (key: string) => key >= from && key < to;
    points.push({
      label: `${start.getDate()} ${MONTHS[start.getMonth()]}`,
      done: items.filter((i) => i.status === "done" && inWeek(dayKey(new Date(i.updated_at)))).length,
      due: items.filter((i) => i.due_date !== null && i.status !== "cancelled" && inWeek(i.due_date)).length,
      current: w === 0,
    });
  }
  return points;
}

/** The latest touched items (not time blocks), newest first. */
export function recentItems(items: Item[], limit = 6): Item[] {
  return items
    .filter((i) => i.kind !== "time_block")
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, limit);
}

export interface ProjectProgress {
  project: Project;
  done: number;
  total: number;
  /** Earliest open due date, if any. */
  next: string | null;
}

export function projectProgress(projects: Project[], items: Item[]): ProjectProgress[] {
  return projects.map((project) => {
    const own = items.filter((i) => i.project_id === project.id && i.kind !== "time_block" && i.status !== "cancelled");
    const next = own
      .filter((i) => i.status !== "done" && i.due_date)
      .map((i) => i.due_date as string)
      .sort()[0] ?? null;
    return { project, done: own.filter((i) => i.status === "done").length, total: own.length, next };
  });
}

/** Whole days between two `YYYY-MM-DD` keys. */
export const daysFrom = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
