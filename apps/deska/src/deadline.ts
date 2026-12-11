import type { DeadlineRequest, DeadlineResult, DeadlineUnit, ExcludedDay, RuleRef } from "@orbit/shared";
import { addDays, addMonths, dayLabel, isoDate, parseDate } from "./dates.ts";

export type DeadlineInput = Omit<DeadlineRequest, "rule_id"> & { rule_id?: string | null };
type DefaultRule = RuleRef & { unit: DeadlineUnit };
type Term = DefaultRule & { amount: number };
type Recess = { start: string; end: string; label: string };
export type RuleTable = { defaults: DefaultRule[]; terms: Term[] };
export type HolidayYear = { year: number; holidays: Record<string, string> };
export type RecessTable = Partial<Record<number, Recess[]>>;

export const judicialCalendar = "co-judicial";

export function createCalendar(rules: RuleTable, years: HolidayYear[], recess: RecessTable) {
  const holidays = new Map(years.map(({ year, holidays }) => [year, holidays]));

  function requireYear(date: Date) {
    const year = date.getUTCFullYear();
    const table = holidays.get(year);
    const periods = recess[year];
    if (!table || !periods) throw new Error(`El calendario no tiene datos para el año ${year}`);
    return { table, periods };
  }

  function exclusion(date: Date): ExcludedDay | undefined {
    const { table, periods } = requireYear(date);
    const day = isoDate(date);
    if (table[day]) return { date: day, reason: "holiday", label: table[day] };
    const period = periods.find(({ start, end }) => start <= day && day <= end);
    if (period) return { date: day, reason: "judicial_recess", label: period.label };
    switch (date.getUTCDay()) {
      case 0: return { date: day, reason: "weekend", label: "Domingo" };
      case 6: return { date: day, reason: "weekend", label: "Sábado" };
    }
  }

  function resolve(input: DeadlineInput): { rule: DefaultRule; amount: number } {
    const { rule_id, unit, calendar, amount } = input;
    if (rule_id != null) {
      const term = rules.terms.find(({ id }) => id === rule_id);
      const rule = term ?? rules.defaults.find(({ id }) => id === rule_id);
      if (!rule) throw new Error(`Regla desconocida: ${rule_id}`);
      if ((calendar != null && calendar !== judicialCalendar) || (unit != null && unit !== rule.unit)
        || (term && amount != null && amount !== term.amount)) {
        throw new Error(`La regla ${rule_id} no corresponde a la cantidad, unidad o calendario indicado`);
      }
      const count = term?.amount ?? amount;
      if (count == null) throw new Error("Falta el campo amount");
      return { rule, amount: count };
    }

    if (calendar == null) throw new Error("Falta el campo calendar");
    if (calendar !== judicialCalendar) throw new Error(`Calendario desconocido: ${calendar}`);
    if (amount == null) throw new Error("Falta el campo amount");
    if (unit == null) throw new Error("Falta el campo unit");
    const rule = rules.defaults.find((rule) => rule.unit === unit);
    if (!rule) throw new Error(`Unidad desconocida: ${unit}`);
    return { rule, amount };
  }

  function compute(input: DeadlineInput): DeadlineResult {
    const start = parseDate(input.start_date);
    const { rule, amount } = resolve(input);
    const { id, name, norm, unit } = rule;
    const maximum = unit === "months" ? 1_200 : 36_600;
    if (!Number.isInteger(amount) || amount < 1) throw new Error("La cantidad debe ser un entero positivo");
    if (amount > maximum) throw new Error(`La cantidad máxima admitida es ${maximum}`);

    let due = start;
    const countedDays: string[] = [];
    const excludedDays: ExcludedDay[] = [];
    if (unit === "business_days") {
      requireYear(start);
      while (countedDays.length < amount) {
        due = addDays(due, 1);
        const excluded = exclusion(due);
        if (excluded) excludedDays.push(excluded);
        else countedDays.push(isoDate(due));
      }
    } else {
      const end = unit === "months" ? addMonths(start, amount) : addDays(start, amount);
      due = end;
      if (unit === "months") {
        requireYear(start);
        for (let excluded = exclusion(due); excluded; excluded = exclusion(due)) {
          excludedDays.push(excluded);
          due = addDays(due, 1);
        }
      }
      for (let date = addDays(start, 1); date < end; date = addDays(date, 1)) {
        countedDays.push(isoDate(date));
      }
      countedDays.push(isoDate(due));
    }

    const dueDate = isoDate(due);
    const unitLabels = {
      business_days: ["día hábil", "días hábiles"],
      calendar_days: ["día calendario", "días calendario"],
      months: ["mes", "meses"],
    };
    const units = unitLabels[unit][amount === 1 ? 0 : 1];
    let explanation = `${name} (${norm}): el plazo de ${amount} ${units} desde el ${dayLabel(input.start_date)} vence el ${dayLabel(dueDate)}.`;
    const example = excludedDays.find(({ reason }) => reason === "holiday") ?? excludedDays[0];
    if (example) {
      const detail = `${dayLabel(example.date)} (${example.label})`;
      explanation += excludedDays.length === 1 ? ` Se excluyó el ${detail}.`
        : ` Se excluyeron ${excludedDays.length} días, entre ellos el ${detail}.`;
    }
    return { due_date: dueDate, rule: { id, name, norm }, counted_days: countedDays, excluded_days: excludedDays, explanation_es: explanation };
  }

  return { compute, terms: rules.terms };
}
