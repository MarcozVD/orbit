import type { Item, ItemKind } from "@orbit/shared";
import type { UpdateItem } from "../api/types.ts";

export const TIMED: ItemKind[] = ["event", "time_block"];
export const toLocalInput = (value: string | null) => value?.slice(0, 16) ?? "";

type Fields = Pick<Item, "title" | "description" | "kind" | "status" | "priority" | "space_id" | "project_id" | "due_date" | "starts_at" | "ends_at">;

/** Compare the visible values, preserving the original timestamp precision and offset when untouched. */
export function changedItemFields(initial: Fields, fields: Fields): UpdateItem {
  const timed = TIMED.includes(initial.kind);
  const baseline: Fields = {
    ...initial,
    title: initial.title.trim(),
    description: initial.description?.trim() || null,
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
