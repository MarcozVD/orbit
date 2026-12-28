import type { DeadlineResult, DeadlineUnit, ExcludedDay } from "@orbit/shared";

const dateFmt = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** "2026-12-08" → "martes 8 de diciembre" (sin desfase de zona horaria). */
export function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return dateFmt.format(d).replace(", ", " ");
}

function consecutive(first: string, next: string): boolean {
  return Date.parse(next) - Date.parse(first) === 86_400_000;
}

export function countedRange(result: DeadlineResult, unit?: DeadlineUnit): string | null {
  const { counted_days: days, excluded_days: exceptions } = result;
  if (!days.length) return null;
  if (days.length === 1) return longDate(days[0]);
  if (unit === "months" && days.some((day, i) => i > 0 && !consecutive(days[i - 1], day))) return null;

  const first = days[0];
  const last = days[days.length - 1];
  const count = exceptions.filter(({ date }) => date >= first && date <= last).length;
  const range = `Del ${longDate(first)} al ${longDate(last)}`;
  return count ? `${range}, exceptuando ${count} ${count === 1 ? "día" : "días"}` : range;
}

export function groupExceptions(days: ExcludedDay[]) {
  const groups: (ExcludedDay & { end: string })[] = [];
  for (const day of days) {
    const last = groups[groups.length - 1];
    if (last && last.reason === day.reason && (day.reason === "weekend" || last.label === day.label) && consecutive(last.end, day.date)) {
      last.end = day.date;
    } else {
      groups.push({ ...day, end: day.date });
    }
  }
  return groups;
}
