/** Local calendar day as `YYYY-MM-DD` (never UTC: "today" is the person's today). */
export function isoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const DAY_MS = 86_400_000;

/** Whole days from `from` to `to` (both `YYYY-MM-DD`), negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export type Urgency = "today" | "soon" | "later";

/** Human label for a due date relative to `today`. */
export function dueLabel(due: string, today: string): string {
  const n = daysBetween(today, due);
  if (n < 0) return n === -1 ? "Venció ayer" : `Venció hace ${-n} días`;
  if (n === 0) return "Vence hoy";
  if (n === 1) return "Vence mañana";
  return `Vence en ${n} días`;
}

/** Overdue and due-today are "today" urgency; up to 3 days out is "soon". */
export function urgencyOf(due: string, today: string): Urgency {
  const n = daysBetween(today, due);
  if (n <= 0) return "today";
  return n <= 3 ? "soon" : "later";
}

/** `HH:MM` of an RFC 3339 timestamp, in the offset the timestamp carries. */
export function clockOf(rfc3339: string): string {
  const match = /T(\d{2}:\d{2})/.exec(rfc3339);
  return match?.[1] ?? "";
}

/** `YYYY-MM-DD` part of an RFC 3339 timestamp. */
export function dayOf(rfc3339: string): string {
  return rfc3339.slice(0, 10);
}
