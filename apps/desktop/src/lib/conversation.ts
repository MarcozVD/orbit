import type { ChatMessage } from "../assistant/types.ts";

export type TurnSource = "text" | "talk";
export type TurnOutcome = "answered" | "failed" | "interrupted";

export interface ConversationTurn {
  id: string;
  profileId: string;
  source: TurnSource;
  prompt: string;
  answer: string;
  outcome: TurnOutcome;
  /** Document summaries stay visible locally and are not reused by the regular chat model. */
  document?: true;
}

const CONVERSATION_KEY = "orbit.assistant.conversation.v1";
const MAX_TURNS = 40;
const MAX_TEXT = 8_000;
const MAX_CONTEXT_TURNS = 4;
const MAX_CONTEXT_TEXT = 800;
type ConversationStorage = Pick<Storage, "getItem" | "setItem">;

function isTurn(value: unknown): value is ConversationTurn {
  if (typeof value !== "object" || value === null) return false;
  const turn = value as Record<string, unknown>;
  return typeof turn.id === "string" && typeof turn.profileId === "string"
    && typeof turn.prompt === "string" && typeof turn.answer === "string"
    && (turn.source === "text" || turn.source === "talk")
    && (turn.outcome === "answered" || turn.outcome === "failed" || turn.outcome === "interrupted");
}

function bounded(turns: readonly ConversationTurn[]): ConversationTurn[] {
  return turns.slice(-MAX_TURNS).map((turn) => ({
    id: turn.id,
    profileId: turn.profileId,
    source: turn.source,
    prompt: turn.prompt.slice(0, MAX_TEXT),
    answer: turn.answer.slice(0, MAX_TEXT),
    outcome: turn.outcome,
    ...(turn.document === true ? { document: true } : {}),
  }));
}

function key(profileId: string): string {
  return `${CONVERSATION_KEY}.${encodeURIComponent(profileId)}`;
}

export function readConversation(storage: ConversationStorage, profileId: string): ConversationTurn[] {
  if (!profileId) return [];
  try {
    const saved: unknown = JSON.parse(storage.getItem(key(profileId)) ?? "[]");
    return Array.isArray(saved)
      ? bounded(saved.filter(isTurn).filter((turn) => turn.profileId === profileId))
      : [];
  } catch {
    return [];
  }
}

export function mergeConversation(earlier: readonly ConversationTurn[], current: readonly ConversationTurn[]): ConversationTurn[] {
  const ids = new Set(current.map((turn) => turn.id));
  return bounded([...earlier.filter((turn) => !ids.has(turn.id)), ...current]);
}

export function clearConversation(storage: Pick<Storage, "removeItem">, profileId: string): void {
  storage.removeItem(key(profileId));
}

/** Store only the visible transcript. Tool inputs, results and audio stay outside the history. */
export function appendTurn(
  storage: ConversationStorage,
  previous: readonly ConversationTurn[],
  turn: ConversationTurn,
): { turns: ConversationTurn[]; saved: boolean } {
  const turns = mergeConversation(previous, [turn]);
  try {
    const sameProfile = turns.filter((entry) => entry.profileId === turn.profileId);
    const stored = mergeConversation(readConversation(storage, turn.profileId), sameProfile);
    storage.setItem(key(turn.profileId), JSON.stringify(stored));
    return { turns, saved: true };
  } catch {
    return { turns, saved: false };
  }
}

/** The full transcript stays visible. Only the active profile's successful turns go to its model. */
export function conversationContext(turns: readonly ConversationTurn[], profileId: string): ChatMessage[] {
  return turns
    .filter((turn) => turn.profileId === profileId && turn.outcome === "answered" && !turn.document && turn.answer.trim())
    .slice(-MAX_CONTEXT_TURNS)
    .flatMap((turn) => [
      { role: "user", content: turn.prompt.slice(0, MAX_CONTEXT_TEXT) },
      { role: "assistant", content: turn.answer.slice(0, MAX_CONTEXT_TEXT) },
    ]);
}
