import type { Item, Project } from "@orbit/shared";
import { dayOf, daysBetween } from "./dates.ts";
import { addDays, isOpen, mondayOf } from "./trade-modules.ts";

export function judicialTerms(items: Item[], today: string) {
  return items
    .flatMap((item) => item.kind === "deadline" && item.due_date && item.status !== "cancelled"
      ? [{ item, date: item.due_date, days: daysBetween(today, item.due_date) }]
      : [])
    .sort((a, b) => a.date.localeCompare(b.date) || a.item.id.localeCompare(b.item.id));
}

export function caseFile(items: Item[], project: Project, today: string) {
  const own = items.filter((item) => item.project_id === project.id && item.status !== "cancelled");
  return {
    next: judicialTerms(own, today).find(({ item }) => isOpen(item)) ?? null,
    activity: [...own].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
  };
}

export function scheduledEvents(items: Item[], today: string, spaceId: string) {
  return items
    .filter((item) => item.kind === "event" && item.space_id === spaceId && isOpen(item)
      && item.starts_at && dayOf(item.starts_at) >= today)
    .sort((a, b) => Date.parse(a.starts_at ?? "") - Date.parse(b.starts_at ?? ""));
}

export function hearingPreparation(hearing: Item, items: Item[]) {
  const byId = new Map(items.map((item) => [item.id, item]));
  return hearing.depends_on.flatMap((id) => {
    const task = byId.get(id);
    return task?.kind === "task" && task.status !== "cancelled" ? [task] : [];
  });
}

interface Grade {
  grade: number;
  weight: number;
}

/** Weights are percentages of the final grade. Teaching scale and rounding come from the course. */
export function weightedGrades(grades: Grade[], remaining: number, target: number, maximum: number) {
  if (!Number.isFinite(maximum) || maximum <= 0 || !Number.isFinite(target) || target < 0 || target > maximum) return null;
  if (!Number.isFinite(remaining) || remaining < 0 || remaining > 100 || grades.length === 0) return null;
  if (grades.some(({ grade, weight }) => !Number.isFinite(grade) || grade < 0 || grade > maximum
    || !Number.isFinite(weight) || weight <= 0 || weight > 100)) return null;

  const gradedWeight = grades.reduce((sum, entry) => sum + entry.weight, 0);
  if (Math.abs(gradedWeight + remaining - 100) > 1e-8) return null;

  const points = grades.reduce((sum, { grade, weight }) => sum + grade * (weight / 100), 0);
  const gap = target - points;
  const fraction = remaining / 100;
  const tolerance = Number.EPSILON * maximum * Math.max(8, grades.length);
  const average = points / (gradedWeight / 100);
  if (gap <= tolerance) return { average, points, required: 0, possible: true };
  const possible = fraction > 0 && gap <= maximum * fraction + tolerance;
  return { average, points, required: fraction === 0 ? null : possible ? Math.min(gap / fraction, maximum) : gap / fraction, possible };
}

function slot(item: Item) {
  if (item.status === "cancelled" || (item.kind !== "event" && item.kind !== "time_block")
    || !item.starts_at || !item.ends_at) return [];
  const start = Date.parse(item.starts_at);
  const end = Date.parse(item.ends_at);
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? [{ item, start, end }] : [];
}

export function studyLoad(items: Item[], today: string, offset = 0) {
  const monday = addDays(mondayOf(today), 7 * offset);
  const slots = items.flatMap(slot).sort((a, b) => a.start - b.start);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    // Use the local calendar day across midnight, including daylight-saving transitions.
    const startOfDay = new Date(`${date}T00:00:00`).getTime();
    const endOfDay = new Date(`${addDays(date, 1)}T00:00:00`).getTime();
    const scheduled = slots.filter(({ start, end }) => start < endOfDay && end > startOfDay);
    const conflicts = new Set<Item>();
    let busy = 0;
    let coveredUntil = startOfDay;
    for (const [i, event] of scheduled.entries()) {
      const start = Math.max(event.start, startOfDay);
      const end = Math.min(event.end, endOfDay);
      busy += Math.max(0, end - Math.max(start, coveredUntil));
      coveredUntil = Math.max(coveredUntil, end);
      for (const other of scheduled.slice(i + 1)) {
        if (other.start >= event.end) break;
        conflicts.add(event.item);
        conflicts.add(other.item);
      }
    }
    const due = items.filter((item) => item.due_date === date && isOpen(item)
      && (item.kind === "task" || item.kind === "deadline" || item.kind === "milestone"));
    const estimatedMinutes = due.reduce((sum, item) => sum + (item.estimated_minutes ?? 0), 0);
    return {
      date, due, estimatedMinutes, missingEstimate: due.filter((item) => item.estimated_minutes == null).length,
      scheduledMinutes: Math.round(busy / 60_000), conflicts: [...conflicts],
    };
  });
}

export function upcomingStudyBlocks(items: Item[], now: number) {
  return items.flatMap(slot)
    .filter(({ item, end }) => item.kind === "time_block" && isOpen(item) && end > now)
    .map(({ item, start, end }) => ({ item, start, end, minutes: Math.round((end - start) / 60_000) }))
    .sort((a, b) => a.start - b.start);
}

export const controlReminderTag = (eventId: string) => `control-reminder:${eventId}`;

export function controlReminder(event: Item, items: Item[], now: number) {
  const scheduled = items.find((item) => item.kind === "reminder" && item.status !== "cancelled"
    && item.tags.includes(controlReminderTag(event.id)));
  const start = event.starts_at ? Date.parse(event.starts_at) : Number.NaN;
  const at = start - 15 * 60_000;
  return {
    scheduled: scheduled ?? null,
    at: !scheduled && Number.isFinite(at) && at > now ? new Date(at).toISOString() : null,
  };
}

export function patientFollowup(items: Item[], patients: Project[]) {
  return patients.map((patient) => {
    const own = items.filter((item) => item.project_id === patient.id && item.kind === "task"
      && item.space_id === "space:controles" && item.status !== "cancelled");
    return {
      patient, completed: own.filter((item) => item.status === "done").length,
      pending: own.filter(isOpen).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")),
    };
  });
}
