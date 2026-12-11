/**
 * Coordination between the surfaces that show the one conversation with the assistant (T42 Q20/Q21,
 * T50 Q23/Q25). The turns themselves live in the assistant host (T49 `useAssistantConversation`);
 * this module only decides who takes a dictation transcript, whether the side panel may open on its
 * own, and where Inicio shows the answer while the person compares the two shapes.
 */
import { useSyncExternalStore } from "react";

let voiceOwner: string | null = null;
let inline = 0;

export const claimVoice = (surface: string) => {
  voiceOwner = surface;
};
export const ownsVoice = (surface: string) => voiceOwner === surface;
/** The surface that started the recording takes the transcript; with nobody (or a surface gone), the panel. */
export const takesTranscript = (surface: string) => voiceOwner === surface || (voiceOwner === null && surface === "panel");

/** While an inline answer (Inicio's card) is on screen, the side panel does not open by itself. */
export function registerInline(surface: string): () => void {
  inline += 1;
  return () => {
    inline -= 1;
    if (voiceOwner === surface) voiceOwner = null;
  };
}
export const hasInlineSurface = () => inline > 0;

/**
 * T50 Q23: the person asked to see both shapes before choosing. `panel` opens the side panel with the
 * answer; `card` shows it in a floating card under the box. Neither pushes the page down.
 */
export type AnswerPlace = "panel" | "card";
const PLACE_KEY = "orbit.home.answer-place";
const placeListeners = new Set<() => void>();

function readPlace(): AnswerPlace {
  try {
    return globalThis.localStorage?.getItem(PLACE_KEY) === "card" ? "card" : "panel";
  } catch {
    return "panel";
  }
}
let place: AnswerPlace | null = null;
export const answerPlace = (): AnswerPlace => (place ??= readPlace());
export function setAnswerPlace(next: AnswerPlace): void {
  place = next;
  try {
    globalThis.localStorage?.setItem(PLACE_KEY, next);
  } catch {
    /* the choice still applies for this session */
  }
  placeListeners.forEach((l) => l());
}
export const useAnswerPlace = (): AnswerPlace =>
  useSyncExternalStore(
    (l) => {
      placeListeners.add(l);
      return () => placeListeners.delete(l);
    },
    answerPlace,
    () => "panel",
  );
