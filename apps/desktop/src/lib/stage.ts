/**
 * The assistant works where you can see it (T42 Q8/Q19). Pure planning of the "stage": which view
 * shows each thing the assistant just created or changed, and how the run is played back. The
 * first change plays in full (switch view → scroll → it arrives, marked); the rest follow in a
 * quick cascade. Something without a date stays in "Hoy", in its "Sin fecha" list, instead of
 * jumping to a calendar.
 */

import type { Item } from "@orbit/shared";

export interface StageStep {
  itemId: string;
  title: string;
  section: string;
  /** Milliseconds to wait before this step starts. */
  delay: number;
  /** Full play (view change + scroll + arrival) or a quick follow-up. */
  full: boolean;
  /** The item has no date: the view offers to set one. */
  undated: boolean;
}

/** Where an item is best seen right after the assistant touched it. */
export function sectionFor(item: Pick<Item, "kind" | "starts_at" | "due_date">): string {
  if (item.kind === "time_block" || (item.kind === "event" && item.starts_at)) return "calendar";
  return "today";
}

export const isUndated = (item: Pick<Item, "kind" | "starts_at" | "due_date">): boolean =>
  !item.due_date && !item.starts_at && item.kind !== "time_block";

/** Timing of a playback: the first step in full, the rest `gap` ms apart (a view change adds `switchGap`). */
export function planStage(items: Array<Pick<Item, "id" | "title" | "kind" | "starts_at" | "due_date">>, opts: { first?: number; gap?: number; switchGap?: number } = {}): StageStep[] {
  const first = opts.first ?? 900;
  const gap = opts.gap ?? 140;
  const switchGap = opts.switchGap ?? 520;
  const seen = new Set<string>();
  const steps: StageStep[] = [];
  let previous: string | null = null;
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const section = sectionFor(item);
    const full = steps.length === 0;
    const delay = full ? 0 : section === previous ? gap : switchGap;
    steps.push({ itemId: item.id, title: item.title, section, delay: full ? 0 : delay + (steps.length === 1 ? first : 0), full, undated: isUndated(item) });
    previous = section;
  }
  return steps;
}
