import type { OrbitEvent } from "../api/types.ts";

/**
 * Per-profile notice scope (T58/H102).
 *
 * Notices are global bus events, but a person switching to Estudiante must not keep seeing the
 * lawyer's «Proceso Pérez» card or toast. The engine stamps the owning space on deadline notices
 * (`payload.notice.payload.space_id`); this module decides whether an event belongs to the active
 * profile's spaces. Events without a space (agent questions, run status) are never hidden here.
 *
 * Pure on purpose: the wiring that reads the active profile lives in the app shell (Opus list).
 */

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : null;

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** The space that owns the event, when the payload carries one. */
export function noticeSpaceId(event: OrbitEvent): string | null {
  const payload = record(event.payload);
  if (!payload) return null;
  const notice = record(payload.notice);
  const inner = record(notice?.payload);
  const item = record(payload.item);
  const block = record(payload.block);
  return (
    text(inner?.space_id) ??
    text(notice?.space_id) ??
    text(item?.space_id) ??
    text(block?.space_id) ??
    null
  );
}

/**
 * True when the event may be shown for the active profile. A `null` scope means the app has no
 * profile context (browser demo, first run) and everything is shown; an empty set is treated the
 * same way, so a profile without spaces never hides every notice.
 */
export function inActiveScope(
  event: OrbitEvent,
  activeSpaceIds: ReadonlySet<string> | null,
): boolean {
  if (!activeSpaceIds || activeSpaceIds.size === 0) return true;
  const space = noticeSpaceId(event);
  return space === null || activeSpaceIds.has(space);
}
