/** Reminders can be set from 30 s to 31 days ahead (the desktop notice window). Shared by the tool and the agents' proposal (T56). */
export const REMINDER_MIN_MS = 30_000;
export const REMINDER_MAX_MS = 31 * 24 * 60 * 60_000;

/** Why a reminder at `at` cannot be scheduled now, in plain Spanish; `null` when it can. */
export function reminderWindowProblem(at: Date, now: Date): string | null {
  const delay = at.getTime() - now.getTime();
  if (!Number.isFinite(delay) || delay < REMINDER_MIN_MS) return "Esa hora ya pasó o es demasiado pronto. Dime otra.";
  if (delay > REMINDER_MAX_MS) return "Puedo programar recordatorios hasta un mes adelante.";
  return null;
}
