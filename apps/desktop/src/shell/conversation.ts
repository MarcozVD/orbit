/**
 * One conversation with the assistant, shown in several places (T42 Q20/Q21): the side panel, the
 * box on Inicio and the Chat block of Hoy. The turns live here so every surface shows the same thing.
 * Voice transcripts go to the surface that started the recording, never to all of them.
 */
import { useSyncExternalStore } from "react";

export type Step = { id: string; label: string; status: "running" | "ok" | "error" };
export interface Turn {
  id: number;
  prompt: string;
  /** Filled when the turn is over (the live turn reads the assistant state instead). */
  steps?: Step[];
  answer?: string;
  error?: string | null;
}

let turns: Turn[] = [];
let nextId = 1;
let voiceOwner: string | null = null;
let inline = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const currentTurns = (): Turn[] => turns;
export const useTurns = (): Turn[] => useSyncExternalStore(subscribe, currentTurns, currentTurns);

/** Closes the live turn with what the assistant left, then opens a new one. */
export function pushTurn(prompt: string, last: { steps: Step[]; answer: string; error: string | null }): void {
  turns = [
    ...turns.map((turn, i) => (i === turns.length - 1 && turn.steps === undefined ? { ...turn, ...last } : turn)),
    { id: nextId++, prompt },
  ];
  emit();
}

export function clearTurns(): void {
  turns = [];
  emit();
}

export const claimVoice = (surface: string) => {
  voiceOwner = surface;
};
export const ownsVoice = (surface: string) => voiceOwner === surface;
/** The surface that started the recording takes the transcript; with nobody (or a surface gone), the panel. */
export const takesTranscript = (surface: string) => voiceOwner === surface || (voiceOwner === null && surface === "panel");

/** While an inline surface (Inicio, Hoy) is on screen, the side panel does not open by itself. */
export function registerInline(surface: string): () => void {
  inline += 1;
  return () => {
    inline -= 1;
    if (voiceOwner === surface) voiceOwner = null;
  };
}
export const hasInlineSurface = () => inline > 0;
