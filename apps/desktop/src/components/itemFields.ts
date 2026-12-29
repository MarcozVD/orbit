import type { Item, ItemKind } from "@orbit/shared";
import type { UpdateItem } from "../api/types.ts";

export const TIMED: ItemKind[] = ["event", "time_block"];
export const toLocalInput = (value: string | null) => value?.slice(0, 16) ?? "";

export type Draft<T> = { initial: T; values: T };

/** Keep the first snapshot only while the draft differs from it. */
export function editDraft<T extends object>(draft: Draft<T> | null, current: T, changes: Partial<T>): Draft<T> | null {
  const initial = draft?.initial ?? current;
  const values = { ...(draft?.values ?? current), ...changes };
  const dirty = (Object.keys(values) as (keyof T)[]).some(key => values[key] !== initial[key]);
  return dirty ? { initial, values } : null;
}

type Fields = Pick<Item, "title" | "description" | "kind" | "status" | "priority" | "space_id" | "project_id" | "due_date" | "starts_at" | "ends_at">;

/** Compare the visible values, preserving the original timestamp precision and offset when untouched. */
export function changedItemFields(initial: Fields, fields: Fields): UpdateItem {
  const timed = TIMED.includes(initial.kind);
  const baseline: Fields = {
    ...initial,
    title: initial.title.trim(),
    description: initial.description?.trim() || null,
    project_id: initial.project_id || null,
    due_date: initial.due_date || null,
    starts_at: timed ? initial.starts_at : null,
    ends_at: timed ? initial.ends_at : null,
  };
  return Object.fromEntries(Object.entries(fields).filter(([key, value]) => {
    if (key === "starts_at" || key === "ends_at") {
      return toLocalInput(baseline[key]) !== toLocalInput(fields[key]);
    }
    return baseline[key as keyof Fields] !== value;
  }));
}
