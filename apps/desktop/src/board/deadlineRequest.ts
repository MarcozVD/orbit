import type { DeadlineRequest, DeadlineUnit } from "@orbit/shared";

export function deadlineRequest(start: string, amount: string, unit: DeadlineUnit, ruleId: string): DeadlineRequest | null {
  if (!start) return null;
  const base = { start_date: start, calendar: "co-judicial" };
  if (ruleId) return { ...base, rule_id: ruleId };

  const n = Number(amount);
  if (!Number.isInteger(n) || n <= 0) return null;
  return { ...base, amount: n, unit, rule_id: null };
}
