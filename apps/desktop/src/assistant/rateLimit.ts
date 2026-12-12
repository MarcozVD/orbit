/**
 * Keeps one assistant run moving when the provider rate limits it (T41).
 *
 * Groq's free plan allows 1000 requests and 8000 tokens per minute for `gpt-oss-120b`. The loop
 * makes several round-trips per request; if the window fills, the provider answers 429 and the old
 * code stopped the whole chain. This wrapper:
 *
 * - serialises model calls (one at a time) with a small gap, so a chain never bursts;
 * - counts **fresh** tokens in a sliding minute: the unchanged system prompt + tool schemas +
 *   conversation prefix is what Groq caches and does not charge, so pacing on nominal tokens
 *   would make the demo wait for nothing;
 * - retries a 429/5xx with a growing wait and returns the answer, so the loop resumes exactly
 *   where it was. Tools already executed are **not** run again: the retry is the same chat call;
 * - reports `onWaiting` / `onResumed` so the orb can say "un momento…" instead of going silent.
 *
 * Nothing here writes to the store or repeats a tool; the loop owns that and is untouched.
 */

import { estimateTokens, messagesTokens, requestTokens, toolsTokens } from "./budget.ts";
import { assistantText } from "./messages.ts";
import type { AssistantMessage } from "./schemas.ts";
import type { ChatMessage, ChatProvider, ToolDefinition } from "./types.ts";

/** Requests and tokens allowed per minute by the connected provider (T43 keeps these configurable). */
export interface RateLimits {
  requestsPerMinute: number;
  tokensPerMinute: number;
  /** Tokens allowed per day; omitted when the provider has no daily cap the app knows (T47). */
  tokensPerDay?: number;
}

/** Where the day's token count lives; in memory when omitted (T47). */
export interface DailyUsage {
  read(): number;
  write(tokens: number): void;
}

/** A daily counter backed by `storage`, reset by the local date in the key (T47). */
export function dailyUsageIn(storage: Storage, day: string): DailyUsage {
  const key = `orbit.assistant.tokens.${day}`;
  return {
    read() {
      const value = Number(storage.getItem(key) ?? 0);
      return Number.isFinite(value) && value > 0 ? value : 0;
    },
    write(tokens) {
      storage.setItem(key, String(Math.max(0, Math.round(tokens))));
    },
  };
}

/** Verified limits of the free plan (`console.groq.com/docs/rate-limits`, 2026-12-11). */
export const GROQ_FREE_LIMITS = {
  requestsPerMinute: 1_000,
  tokensPerMinute: 8_000,
} as const satisfies RateLimits;

const WINDOW_MS = 60_000;
/** Minimum gap between two model calls; a chain is sequential by design. */
const MIN_INTERVAL_MS = 250;
/** Waits between retries after a 429/5xx; the last value repeats. */
const RETRY_DELAYS_MS = [800, 1_800, 4_000, 8_000, 12_000];
/** Reserve for the answer, so a request does not land exactly on the limit. */
const RESERVED_OUTPUT_TOKENS = 400;
/** Never sleep longer than this in one go; the caller can always see progress. */
const MAX_SINGLE_WAIT_MS = 20_000;

export type WaitReason = "pace" | "rate" | "server";

export interface RateLimitInfo {
  /** How long this wait will last, in milliseconds. */
  waitMs: number;
  reason: WaitReason;
  /** 1-based retry number; 0 when the wait is only to respect the pace. */
  attempt: number;
}

export interface RateLimitOptions {
  provider: ChatProvider;
  /** Aborting cancels the waits; the run is then reported as cancelled. */
  signal?: AbortSignal;
  /** Injectable clock (epoch ms) and sleeper, so tests do not wait. */
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** Overridable for tests and for a paid plan with higher limits. */
  limits?: Partial<RateLimits>;
  /** Where the day's token count lives; in memory when omitted (T47). */
  dailyUsage?: DailyUsage;
  retryDelaysMs?: number[];
  maxAttempts?: number;
  onWaiting?: (info: RateLimitInfo) => void;
  onResumed?: () => void;
}

interface WindowEntry {
  at: number;
  tokens: number;
}

interface Snapshot {
  toolsKey: string;
  messages: string[];
}

const defaultSleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

/** HTTP status of a failed call, when the error carries one (the local API maps 429 to 429). */
function statusOf(error: unknown): number | undefined {
  if (error && typeof error === "object") {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return undefined;
}

/** The message of an error, whether it is an `Error` or the plain object the API client throws. */
function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return String(error ?? "");
}

/** Whether retrying the same call can help: rate limits and temporary provider failures. */
export function isRetryable(error: unknown): boolean {
  const text = messageOf(error);
  // A used-up daily quota never recovers by waiting a few seconds (T47). This is checked before
  // the status: the local bridge answers 429 for it too, with its own honest message.
  if (/cupo de hoy|per day|\(tpd\)/i.test(text)) return false;
  const status = statusOf(error);
  if (status !== undefined) return status === 429 || (status >= 500 && status <= 504);
  return /429|rate limit|l[ií]mite|too many requests|failed to fetch|network|conexi[oó]n/i.test(text);
}

/** Remaining tokens of the day, when the provider sent a `*remaining*day*` header (T47). */
export function remainingTokensDay(headers?: Record<string, string>): number | undefined {
  if (!headers) return undefined;
  for (const [name, value] of Object.entries(headers)) {
    const key = name.toLowerCase();
    if (key.includes("day") && key.includes("remaining")) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return undefined;
}

/** How long to wait before retry `attempt` (0-based); aborting the run stops it. */
export function retryDelayMs(attempt: number, delays: number[] = RETRY_DELAYS_MS): number {
  return delays[Math.min(attempt, delays.length - 1)] ?? delays[delays.length - 1] ?? 0;
}

/**
 * Fresh tokens of `input` given the previous request: the longest unchanged prefix is what the
 * provider caches, so only what comes after it (plus a reserved answer) costs the minute budget.
 */
export function freshTokens(input: { messages: ChatMessage[]; tools: ToolDefinition[] }, previous: Snapshot | null): number {
  const total = requestTokens(input) + RESERVED_OUTPUT_TOKENS;
  if (!previous) return total;
  const toolsKey = JSON.stringify(input.tools);
  let cached = toolsKey === previous.toolsKey ? toolsTokens(input.tools) : 0;
  const serialized = input.messages.map((message) => JSON.stringify(message));
  let common = 0;
  while (common < previous.messages.length && common < serialized.length && previous.messages[common] === serialized[common]) {
    common += 1;
  }
  if (common > 0) cached += messagesTokens(input.messages.slice(0, common));
  return Math.max(0, total - cached);
}

function snapshotOf(input: { messages: ChatMessage[]; tools: ToolDefinition[] }): Snapshot {
  return {
    toolsKey: JSON.stringify(input.tools),
    messages: input.messages.map((message) => JSON.stringify(message)),
  };
}

/** Wraps a provider with the queue, pacing and retry described in the file header. */
export function createRateLimitedProvider(options: RateLimitOptions): ChatProvider {
  const { provider, signal } = options;
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const limits = { ...GROQ_FREE_LIMITS, ...options.limits };
  const delays = options.retryDelaysMs ?? RETRY_DELAYS_MS;
  const maxAttempts = Math.max(1, options.maxAttempts ?? delays.length + 1);

  const window: WindowEntry[] = [];
  let lastSendAt = Number.NEGATIVE_INFINITY;
  let previous: Snapshot | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  /** Tokens of the day when there is no shared store (tests, a single run). */
  let dayTokens = 0;
  /** Last daily balance the provider reported, if any. */
  let dayRemaining: number | undefined;

  const prune = (at: number) => {
    while (window.length > 0 && (window[0]?.at ?? 0) <= at - WINDOW_MS) window.shift();
  };

  const used = () => window.reduce((sum, entry) => sum + entry.tokens, 0);

  const pace = async (fresh: number) => {
    let waited = false;
    for (let guard = 0; guard < 8; guard += 1) {
      const at = now();
      prune(at);
      let wait = Math.max(0, MIN_INTERVAL_MS - (at - lastSendAt));
      if (window.length >= limits.requestsPerMinute) {
        const oldest = window[0];
        if (oldest) wait = Math.max(wait, oldest.at + WINDOW_MS - at);
      }
      const projected = used() + fresh;
      if (projected > limits.tokensPerMinute && window.length > 0) {
        let excess = projected - limits.tokensPerMinute;
        for (const entry of window) {
          excess -= entry.tokens;
          if (excess <= 0) {
            wait = Math.max(wait, entry.at + WINDOW_MS - at);
            break;
          }
        }
        if (excess > 0) wait = Math.max(wait, WINDOW_MS);
      }
      if (wait <= 0) {
        if (waited) options.onResumed?.();
        return;
      }
      waited = true;
      const capped = Math.min(wait, MAX_SINGLE_WAIT_MS);
      options.onWaiting?.({ waitMs: capped, reason: "pace", attempt: 0 });
      await sleep(capped, signal);
    }
  };

  const recordOutput = (message: AssistantMessage, at: number) => {
    const tokens =
      estimateTokens(message.content ?? "") +
      (message.tool_calls ? estimateTokens(JSON.stringify(message.tool_calls)) : 0);
    if (tokens > 0) window.push({ at, tokens });
  };

  const attempt = async (input: { messages: ChatMessage[]; tools: ToolDefinition[] }): Promise<AssistantMessage> => {
    const fresh = freshTokens(input, previous);
    // Daily allowance: the provider header wins, then the count of the day.
    if (limits.tokensPerDay !== undefined || dayRemaining !== undefined) {
      const spentToday = options.dailyUsage?.read() ?? dayTokens;
      const remaining = dayRemaining ?? Math.max(0, (limits.tokensPerDay ?? 0) - spentToday);
      if (fresh > remaining) throw new Error(assistantText.dailyLimit);
    }
    await pace(fresh);
    window.push({ at: now(), tokens: fresh });
    lastSendAt = now();

    let lastError: unknown;
    for (let tryIndex = 0; tryIndex < maxAttempts; tryIndex += 1) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      try {
        const message = await provider.chat(input, signal);
        recordOutput(message, now());
        if (limits.tokensPerDay !== undefined) {
          const spentToday = options.dailyUsage?.read() ?? dayTokens;
          const consumed = spentToday + fresh + estimateTokens(message.content ?? "");
          if (options.dailyUsage) options.dailyUsage.write(consumed);
          else dayTokens = consumed;
        }
        const reported = remainingTokensDay(message.orbit_rate_limit);
        if (reported !== undefined) dayRemaining = reported;
        else if (dayRemaining !== undefined) {
          // No header this time: keep the local balance honest for the next call of the chain.
          dayRemaining = Math.max(0, dayRemaining - fresh - estimateTokens(message.content ?? ""));
        }
        previous = snapshotOf(input);
        options.onResumed?.();
        return message;
      } catch (error) {
        lastError = error;
        if (!isRetryable(error) || tryIndex === maxAttempts - 1) throw error;
        const wait = Math.min(retryDelayMs(tryIndex, delays), MAX_SINGLE_WAIT_MS);
        const status = statusOf(error);
        options.onWaiting?.({
          waitMs: wait,
          reason: status === 429 ? "rate" : "server",
          attempt: tryIndex + 1,
        });
        await sleep(wait, signal);
        options.onResumed?.();
      }
    }
    throw lastError instanceof Error ? lastError : new Error("El proveedor no respondió.");
  };

  return {
    chat(input) {
      // One model call at a time: the next waits for this one (and for its retries) to finish.
      const task = queue.then(() => attempt(input));
      queue = task.then(
        () => undefined,
        () => undefined,
      );
      return task;
    },
  };
}
