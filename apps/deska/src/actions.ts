import type { DeadlineResult } from "@orbit/shared";
import { today } from "./dates.ts";
import { judicialCalendar, type DeadlineInput } from "./deadline.ts";

export interface PanelStorage {
  keys(): Promise<string[]>;
  set(key: string, value: true): Promise<boolean>;
}

export interface TodayItem {
  id: string;
  title: string;
}

export const maxTitleLength = 160;
// Keep the response below Deska's 65,536-character limit after JSON escaping.
const maxResultItems = 80;

class InputError extends Error {}

function objectWithKeys(input: unknown, keys: string[]): Record<string, unknown> {
  if (input === null || typeof input !== "object" || Array.isArray(input)
    || Object.keys(input).some((key) => !keys.includes(key))) {
    throw new InputError("Entrada no válida");
  }
  return input as Record<string, unknown>;
}

function text(value: unknown, max: number, field: string): string {
  if (typeof value !== "string" || !value.trim() || value.length > max || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value)) {
    throw new InputError(`Revisa el campo ${field}`);
  }
  return value;
}

function deadlineInput(input: unknown): DeadlineInput {
  const { start_date, rule_id, amount, unit, calendar } = objectWithKeys(input, [
    "start_date", "rule_id", "amount", "unit", "calendar",
  ]);
  const request: DeadlineInput = { start_date: text(start_date, 10, "start_date") };
  if (rule_id !== undefined) request.rule_id = text(rule_id, 80, "rule_id");
  if (amount !== undefined) {
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 1 || amount > 36_600) {
      throw new Error("Revisa el campo amount");
    }
    request.amount = amount;
  }
  if (unit !== undefined) {
    if (unit !== "business_days" && unit !== "calendar_days" && unit !== "months") throw new Error("Revisa el campo unit");
    request.unit = unit;
  }
  if (calendar !== undefined) {
    if (calendar !== judicialCalendar) throw new Error("Revisa el campo calendar");
    request.calendar = calendar;
  }
  return request;
}

export function message(error: unknown): string {
  return (error instanceof Error ? error.message : "No se pudo completar la operación").slice(0, 200);
}

export function createActions(
  compute: (request: DeadlineInput) => DeadlineResult,
  storage: PanelStorage,
  now = () => new Date(),
) {
  async function listToday() {
    const date = today(now());
    const prefix = `today:${date}:`;
    const items: TodayItem[] = [];
    for (const key of (await storage.keys()).sort()) {
      if (!key.startsWith(prefix)) continue;
      const entry = /^[0-9a-z]{9}:([0-9a-f]{32}):(.+)$/u.exec(key.slice(prefix.length));
      if (entry) items.push({ id: entry[1], title: entry[2] });
    }
    return { date, items };
  }

  async function addItem(input: unknown) {
    const { title } = objectWithKeys(input, ["title"]);
    const itemTitle = text(title, maxTitleLength, "title").trim();
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const instant = now();
    const order = instant.getTime().toString(36).padStart(9, "0");
    // An independent key per item avoids lost writes across frames. Listing takes one SDK call.
    const key = `today:${today(instant)}:${order}:${id}:${itemTitle}`;
    if (!await storage.set(key, true)) throw new Error("Deska no guardó el pendiente");
    return id;
  }

  async function run(action: string, input: unknown) {
    try {
      switch (action) {
        case "compute_deadline": {
          const { due_date, rule, explanation_es, excluded_days } = compute(deadlineInput(input));
          return { ok: true, due_date, rule, explanation_es, excluded_count: excluded_days.length };
        }
        case "list_today": {
          objectWithKeys(input === undefined ? {} : input, []);
          const { date, items } = await listToday();
          return { ok: true, date, total: items.length, items: items.slice(-maxResultItems) };
        }
        case "add_item":
          return { ok: true, revision: await addItem(input) };
        default:
          return { ok: false, error: "Acción desconocida" };
      }
    } catch (error) {
      if (action === "add_item") return { ok: false, error: error instanceof InputError ? "invalid" : "failed" };
      return { ok: false, error: message(error) };
    }
  }

  return { run, listToday, addItem };
}
