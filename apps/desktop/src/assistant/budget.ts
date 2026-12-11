/**
 * Token budget of one assistant round-trip (T37).
 *
 * The demo runs step 3 (a five-tool deadline chain) and step 5 (a study plan) back to back in
 * under a minute. Groq's free tier for `gpt-oss-120b` allows 8 000 tokens per minute, and every
 * model round-trip re-sends the system prompt, the tool schemas and the whole conversation, so a
 * chain that looks small still busts the limit. This module measures a request before it leaves
 * the app and gives the tests a fixed cap to guard (H1, L9.3: we wait under 429, we do not evade).
 *
 * HUECO: the provider tokenizer (o200k/harmony, as used by gpt-oss) is not available offline and
 * adding a tokenizer dependency was not approved, so `estimateTokens` is a conservative
 * approximation: ~3 characters per token. It overestimates Spanish prose (~3.8 chars/token) and
 * JSON, so a request that passes the cap is safely below the real count.
 */

import type { ChatMessage, ToolDefinition } from "./types.ts";

/** Conservative characters-per-token ratio used by the offline estimator. */
const CHARS_PER_TOKEN = 3;

/** Fixed per-message overhead of the chat format (role, separators). */
const MESSAGE_OVERHEAD = 4;

/** Estimated tokens of a piece of text. Empty text costs nothing. */
export function estimateTokens(text: string): number {
  if (text.length === 0) return 0;
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

/** Estimated tokens of the conversation (system + history + tool results). */
export function messagesTokens(messages: ChatMessage[]): number {
  let total = 0;
  for (const message of messages) {
    total += MESSAGE_OVERHEAD + estimateTokens(String(message.content ?? ""));
    if (message.tool_calls && message.tool_calls.length > 0) {
      total += estimateTokens(JSON.stringify(message.tool_calls));
    }
    if (message.name) total += estimateTokens(message.name);
  }
  return total;
}

/** Estimated tokens of the tool schemas sent with the request. */
export function toolsTokens(tools: ToolDefinition[]): number {
  return estimateTokens(JSON.stringify(tools));
}

/** Estimated total tokens a request will bill (prompt side) before the model answers. */
export function requestTokens(input: {
  messages: ChatMessage[];
  tools: ToolDefinition[];
}): number {
  return messagesTokens(input.messages) + toolsTokens(input.tools);
}

/**
 * Cap of the **first turn** of the step-3 chain (system prompt + the tools of the lawyer context +
 * the person's request). Measured at ~1 270 estimated tokens after T37; the cap leaves room for a
 * small prompt tweak and stops a regression that would make the floor of the run too big.
 */
export const MAX_STEP3_TURN_TOKENS = 1_600;

/**
 * Cap of the **whole** step-3 run, nominal estimated tokens (all round-trips added). Measured at
 * ~9 600. It is not the number billed: Groq's prompt cache reuses the unchanged prefix between
 * round-trips and cached tokens do not count towards the per-minute limit. The cap guards the
 * nominal size so the cache has something worth reusing (see T37 handoff).
 */
export const MAX_STEP3_RUN_TOKENS = 10_500;
