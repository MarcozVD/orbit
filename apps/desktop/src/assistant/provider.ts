/**
 * `ChatProvider` backed by the local bridge (`POST /api/assistant/chat`).
 *
 * The bridge returns the provider's JSON unchanged; here we validate its shape (L4.2) before the
 * loop turns it into actions. A malformed answer becomes a clear Spanish error, never a crash.
 */

import { chatCompletionSchema } from "./schemas.ts";
import type { AssistantMessage } from "./schemas.ts";
import type { ChatMessage, ChatProvider, ToolDefinition } from "./types.ts";

/** The one method the provider needs from the API client. */
export interface ChatTransport {
  chat(input: { messages: ChatMessage[]; tools: ToolDefinition[] }, signal?: AbortSignal): Promise<unknown>;
}

/** Talks to the model through the core bridge, so the key never reaches the webview. */
export class OrbitChatProvider implements ChatProvider {
  private readonly transport: ChatTransport;

  constructor(transport: ChatTransport) {
    this.transport = transport;
  }

  async chat(input: {
    messages: ChatMessage[];
    tools: ToolDefinition[];
  }, signal?: AbortSignal): Promise<AssistantMessage> {
    const raw = await this.transport.chat(input, signal);
    const parsed = chatCompletionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error("El modelo devolvió una respuesta que no se pudo interpretar.");
    }
    const message = parsed.data.choices[0].message;
    // A fallback model answered: carry it to the loop, which tells the person (T41).
    const withFallback = parsed.data.orbit_fallback
      ? { ...message, orbit_fallback: parsed.data.orbit_fallback }
      : message;
    // Rate-limit headers tell the queue how much of the day is left (T47).
    return parsed.data.orbit_rate_limit
      ? { ...withFallback, orbit_rate_limit: parsed.data.orbit_rate_limit }
      : withFallback;
  }
}
