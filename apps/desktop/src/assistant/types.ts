/**
 * Public types of the assistant module.
 *
 * The app renders the timeline from `AssistantStep[]` and reads `artifacts` to refresh Hoy.
 * The loop talks to the model through `ChatProvider`, so tests can inject a fake without a
 * network (the brief: "bucle con modelo falso").
 */

import type { DeadlineResult } from "@orbit/shared";

import type { AssistantMessage, ToolCall } from "./schemas.ts";

/** State of one timeline row. */
export type StepStatus = "running" | "ok" | "error";

/** One row of the timeline: which tool ran, with what, and what came back (summarized). */
export interface AssistantStep {
  id: string;
  /** `null` for the "thinking" and final rows. */
  tool: string | null;
  /** Short Spanish label for the UI. */
  label: string;
  input: unknown;
  result: unknown;
  status: StepStatus;
}

/** What the run produced, so the views refresh exactly what changed. */
export interface AssistantArtifacts {
  projectId?: string;
  spaceId?: string;
  itemId?: string;
  /** Title of the item the run wrote, so its notice can name it (T66). */
  itemTitle?: string;
  blockId?: string;
  reminderId?: string;
  /** When the reminder of the run fires (`YYYY-MM-DDTHH:MM:SS±HH:MM`), to say it honestly (T66). */
  reminderAt?: string;
  calculation?: DeadlineResult;
  calculationId?: string;
  /** Items written in this run, so a repeated tool call does not duplicate them (H97). */
  createdItems?: Array<{ id: string; title: string; space_id: string; due_date: string | null }>;
}

/** Final result of a run. */
export interface AssistantRunResult {
  answer: string;
  steps: AssistantStep[];
  artifacts: AssistantArtifacts;
}

/** Tool definition as the provider expects it (OpenAI/Groq function schema). */
export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** One message of the OpenAI-style conversation. */
export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

/** What the loop needs from the model. The backend proxies `/api/assistant/chat`. */
export interface ChatProvider {
  chat(input: { messages: ChatMessage[]; tools: ToolDefinition[] }, signal?: AbortSignal): Promise<AssistantMessage>;
}
