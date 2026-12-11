import type { Item, Project } from "@orbit/shared";
import calendar from "../../../../crates/store/data/dian-calendar-2026.json" with { type: "json" };
import { daysBetween } from "./dates.ts";
import { isOpen } from "./trade-modules.ts";

export const dianCalendar = calendar;

export function dianDueDate(obligationId: string, year: number, periodId: string, nitDigit: string) {
  if (year !== calendar.year || !/^[0-9]$/.test(nitDigit)) return null;
  const obligation = calendar.obligations.find(({ id }) => id === obligationId);
  const period = obligation?.periods.find(({ id }) => id === periodId);
  const day = period?.days[calendar.digit_order.indexOf(nitDigit)];
  return day && period ? `${period.month}-${String(day).padStart(2, "0")}` : null;
}

export const dianTag = (id: string, year: number, period: string, digit: string) => `dian:${year}:${id}:${period}:${digit}`;

function obligationRecord(item: Item) {
  const tag = item.tags.find((tag) => tag.startsWith("dian:"));
  if (!tag || item.status === "cancelled" || item.kind !== "task") return null;
  const [, year, id, period, digit] = tag.split(":");
  if (!id || !period || !digit) return null;
  const date = dianDueDate(id, Number(year), period, digit);
  return date ? { date, id, period, digit, item } : null;
}

export function clientObligations(projects: Project[], items: Item[], today: string) {
  const byClient = new Map<string | null, NonNullable<ReturnType<typeof obligationRecord>>[]>();
  for (const item of items) {
    const record = obligationRecord(item);
    if (!record) continue;
    const records = byClient.get(item.project_id) ?? [];
    records.push(record);
    byClient.set(item.project_id, records);
  }
  return projects.map((project) => {
    const obligations = (byClient.get(project.id) ?? []).sort((a, b) => a.date.localeCompare(b.date));
    const firstOpen = obligations.find(({ item }) => isOpen(item));
    return {
      project, obligations, firstOpen: firstOpen ?? null,
      days: firstOpen ? daysBetween(today, firstOpen.date) : null,
    };
  });
}
