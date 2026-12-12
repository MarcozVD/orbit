import type { QuietHours } from "@orbit/shared";

/**
 * Quiet hours and the deferred desktop toasts (L4.10, T22/T31).
 *
 * The window is a setting (start, end, enabled), stored in the core and read by both the Rust
 * engine and this module. Outside the window the app can raise a Windows toast; inside it, the
 * app stays silent at the OS level, questions wait in the app and are notified when the window
 * closes. The in-app notice is unaffected: the person is at the machine and can see it.
 */

/** The documented default: 22:00–07:00, enabled. */
export const DEFAULT_QUIET_HOURS: QuietHours = { enabled: true, start_hour: 22, end_hour: 7 };

/**
 * True from `start_hour` up to (not including) `end_hour`, in the machine's local time.
 * Supports ranges that cross midnight (22 → 7) and ranges within one day (13 → 15).
 */
export function isQuietHour(date: Date, hours: QuietHours = DEFAULT_QUIET_HOURS): boolean {
  if (!hours.enabled) return false;
  const hour = date.getHours();
  return hours.start_hour < hours.end_hour
    ? hour >= hours.start_hour && hour < hours.end_hour
    : hour >= hours.start_hour || hour < hours.end_hour;
}

export interface DeferredDesktopNotice {
  /** Stable key (question id). */
  key: string;
  title: string;
  body: string;
  /** Notice target, opened when the person taps the catch-up toast. */
  target: string;
  spaceId?: string | null;
}

export interface DeferredNotices {
  defer(notice: DeferredDesktopNotice): void;
  /** The notices to deliver now; empty inside quiet hours. */
  due(now: Date, quiet?: boolean): DeferredDesktopNotice[];
  size(): number;
}

/** A tiny dedupe-by-key queue; a factory so tests do not share state. */
export function createDeferredNotices(): DeferredNotices {
  const pending = new Map<string, DeferredDesktopNotice>();
  return {
    defer(notice) {
      if (!pending.has(notice.key)) pending.set(notice.key, notice);
    },
    due(now, quiet = isQuietHour(now)) {
      if (quiet || pending.size === 0) return [];
      const items = [...pending.values()];
      pending.clear();
      return items;
    },
    size() {
      return pending.size;
    },
  };
}

/** App-wide queue: questions that arrived while the desktop was silent. */
export const deferredNotices = createDeferredNotices();

export type DesktopAction =
  | { action: "toast" }
  | { action: "defer"; notice: DeferredDesktopNotice }
  | { action: "skip" };

/**
 * The rule, in one place: inside quiet hours a question is deferred and a notice is dropped
 * (the engine already silences its own); outside, a toast only when the window is in front.
 */
export function desktopAction(input: {
  kind: "notice" | "question";
  quiet: boolean;
  inFront: boolean;
  notice: DeferredDesktopNotice;
}): DesktopAction {
  if (input.quiet) {
    return input.kind === "question" ? { action: "defer", notice: input.notice } : { action: "skip" };
  }
  return input.inFront ? { action: "skip" } : { action: "toast" };
}

/** The card already has buttons: drop the `Responde: SÍ …` line with the internal block id. */
export function cardMessage(message: string): string {
  const cut = message.search(/\n\s*Responde:/);
  return (cut >= 0 ? message.slice(0, cut) : message).trim();
}
