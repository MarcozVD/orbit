/**
 * "También lo puedes hacer con el asistente" (T50 Q29). After the person does something by hand, a
 * discreet notice offers the same thing through the assistant and its button glows for a moment.
 * It must not nag: at most once per kind of action in a session, never two within ten minutes, and
 * "No volver a mostrar" turns it off on this device.
 */

export type ManualAction = "create" | "edit" | "move" | "date";

export const NUDGE_EVENT = "orbit:assistant-nudge";
export const GLOW_EVENT = "orbit:assistant-glow";
export const PREFILL_EVENT = "orbit:assistant-prefill";
const NEVER_KEY = "orbit.nudge.never";
export const NUDGE_GAP_MS = 10 * 60_000;

/** What the assistant box gets when the person accepts the offer: a start they complete. */
export const NUDGE_PROMPT: Record<ManualAction, string> = {
  create: "Crea una tarea para ",
  edit: "Cambia la fecha de ",
  move: "Pasa a En curso ",
  date: "Ponle fecha a ",
};

export interface NudgeState {
  shown: Set<ManualAction>;
  last: number | null;
  never: boolean;
}

/** Pure rule, tested: may this action show the notice now? */
export function mayNudge(state: NudgeState, kind: ManualAction, now: number): boolean {
  if (state.never || state.shown.has(kind)) return false;
  return state.last === null || now - state.last >= NUDGE_GAP_MS;
}

const session: NudgeState = { shown: new Set(), last: null, never: false };

function readNever(): boolean {
  try {
    return globalThis.localStorage?.getItem(NEVER_KEY) === "1";
  } catch {
    return false;
  }
}

/** Call after a manual create / edit / move / date. Shows the notice when the rule allows it. */
export function nudgeManual(kind: ManualAction, now = Date.now()): boolean {
  session.never = session.never || readNever();
  if (!mayNudge(session, kind, now)) return false;
  session.shown.add(kind);
  session.last = now;
  globalThis.dispatchEvent?.(new CustomEvent(NUDGE_EVENT, { detail: { kind } }));
  return true;
}

export function neverNudge(): void {
  session.never = true;
  try {
    globalThis.localStorage?.setItem(NEVER_KEY, "1");
  } catch {
    /* off for this session anyway */
  }
}
