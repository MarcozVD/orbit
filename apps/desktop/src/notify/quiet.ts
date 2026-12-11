/**
 * Quiet hours and the deferred desktop toasts (L4.10, T22).
 *
 * Between 22:00 and 07:00 local the app stays silent at the OS level: proactive notices never
 * become a Windows toast, and agent questions are kept in the app and only notified when the
 * window closes. The in-app notice (Sileo / the answer card) is unaffected: the person is at
 * the machine and can see it.
 */

export const QUIET_START_HOUR = 22;
export const QUIET_END_HOUR = 7;

/** True from 22:00 up to (not including) 07:00, in the machine's local time. */
export function isQuietHour(date: Date): boolean {
  const hour = date.getHours();
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
}

export interface DeferredDesktopNotice {
  /** Stable key (question id). */
  key: string;
  title: string;
  body: string;
  /** Notice target, opened when the person taps the catch-up toast. */
  target: string;
}

export interface DeferredNotices {
  defer(notice: DeferredDesktopNotice): void;
  /** The notices to deliver now; empty inside quiet hours. */
  due(now: Date): DeferredDesktopNotice[];
  size(): number;
}

/** A tiny dedupe-by-key queue; a factory so tests do not share state. */
export function createDeferredNotices(): DeferredNotices {
  const pending = new Map<string, DeferredDesktopNotice>();
  return {
    defer(notice) {
      if (!pending.has(notice.key)) pending.set(notice.key, notice);
    },
    due(now) {
      if (isQuietHour(now) || pending.size === 0) return [];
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
