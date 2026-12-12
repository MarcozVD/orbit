/**
 * The agent loop: ask the model, run its tool calls against the local API, feed the results
 * back, and repeat until it answers or reaches the step budget (8 by default).
 *
 * Security (L4.2): every tool name and every argument set is validated before execution; an
 * invalid or unknown call is reported as a timeline error and is **not** executed. Nothing here
 * runs shell commands (L4.5) or touches the cloud directly — the provider goes through the core.
 */

import type { AssistantApi } from "./api.ts";
import { honestReply } from "./honesty.ts";
import { buildSystemPrompt } from "./prompts.ts";
import { ensureDeadlineReminder, formatLocalDate, formatLocalTime } from "./tools.ts";
import type { AssistantTool, ToolContext } from "./tools.ts";
import type { WorkflowStore } from "./workflows/store.ts";
import type {
  AssistantArtifacts,
  AssistantRunResult,
  AssistantStep,
  ChatMessage,
  ChatProvider,
} from "./types.ts";
import { ASSISTANT_TOOLS } from "./tools.ts";

export interface RunAssistantOptions {
  /** What the person asked, in natural language. */
  prompt: string;
  provider: ChatProvider;
  api: AssistantApi;
  /** Tool registry; defaults to the full assistant set. */
  tools?: AssistantTool[];
  /** Hard cap of model round-trips (the brief fixes it at 8). */
  maxSteps?: number;
  /** Cap of tool calls executed in a single model turn (L4.2). */
  maxToolCallsPerTurn?: number;
  /** Cap of tool calls executed in the whole run (L4.2). */
  maxToolCalls?: number;
  /** Injectable clock for deterministic tests. */
  now?: () => Date;
  /** Saved workflows of the profile, offered to the model through `run_workflow` (T24). */
  workflowStore?: WorkflowStore;
  /** Called when run_workflow proposes a flow; the app shows the confirmation card (T24b). */
  onWorkflowProposal?: (proposal: import("./workflows/model.ts").WorkflowProposal) => void;
  /** Spaces of the active profile (id + name) for `create_item` (T25). */
  spaces?: Array<{ id: string; name: string }>;
  /** How the person wants to be addressed (T60), so the assistant uses it in its replies. */
  address?: string;
  /** Called as each timeline row is completed, so the UI can paint it live. */
  onStep?: (step: AssistantStep) => void;
  signal?: AbortSignal;
}

/** Turns any value into a short, safe summary for the timeline. */
export function summarize(value: unknown, maxLength = 320): string {
  if (value === null || value === undefined) return "";
  const text = typeof value === "string" ? value : safeStringify(value);
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return String(value);
  }
}

/** Runs one conversation to completion. Never throws on a tool/model failure: it returns a
 * result with the error in the timeline so the UI always has something to show (L8.1). */
export async function runAssistant(options: RunAssistantOptions): Promise<AssistantRunResult> {
  const tools = options.tools ?? ASSISTANT_TOOLS;
  const maxSteps = options.maxSteps ?? 8;
  const maxToolCallsPerTurn = options.maxToolCallsPerTurn ?? 8;
  const maxToolCalls = options.maxToolCalls ?? 24;
  const now = options.now ?? (() => new Date());
  const artifacts: AssistantArtifacts = {};
  const steps: AssistantStep[] = [];
  let sequence = 0;
  let executedToolCalls = 0;
  let fallbackNoted = false;

  const emit = (step: Omit<AssistantStep, "id">): AssistantStep => {
    const complete: AssistantStep = { id: `step-${++sequence}`, ...step };
    steps.push(complete);
    options.onStep?.(complete);
    return complete;
  };

  const context: ToolContext = {
    api: options.api,
    artifacts,
    now,
    prompt: options.prompt,
    ...(options.workflowStore ? { workflows: options.workflowStore } : {}),
  };
  const startedAt = now();
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: buildSystemPrompt({
        today: formatLocalDate(startedAt),
        now: formatLocalTime(startedAt),
        workflows: options.workflowStore?.list().map((workflow) => ({
          id: workflow.id,
          name: workflow.name,
          trigger: workflow.trigger,
        })),
        spaces: options.spaces,
        address: options.address,
      }),
    },
    { role: "user", content: options.prompt },
  ];
  const definitions = tools.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));

  for (let turn = 0; turn < maxSteps; turn += 1) {
    if (options.signal?.aborted) {
      const answer = "Cancelado.";
      emit({ tool: null, label: "Cancelado", input: null, result: answer, status: "error" });
      return { answer, steps, artifacts };
    }

    let message;
    try {
      message = await options.provider.chat({ messages, tools: definitions }, options.signal);
    } catch (error) {
      const reason = errorMessage(error);
      emit({ tool: null, label: "Sin respuesta del modelo", input: null, result: reason, status: "error" });
      return { answer: reason, steps, artifacts };
    }

    // The local bridge tried the fallback model because the primary was limited: say so once.
    if (message.orbit_fallback && !fallbackNoted) {
      fallbackNoted = true;
      emit({
        tool: null,
        label: "Siguiendo con otro modelo",
        input: null,
        result: `El modelo principal estaba ocupado; seguí con ${message.orbit_fallback}.`,
        status: "ok",
      });
    }

    messages.push({
      role: "assistant",
      content: message.content ?? null,
      tool_calls: message.tool_calls,
    });

    const calls = message.tool_calls ?? [];
    if (calls.length === 0) {
      // T66: the legal notice is scheduled even when the model forgot schedule_reminder, and the
      // answer may only confirm what the tools did («lo notifiqué» becomes the real reminder day).
      const reminder = await ensureDeadlineReminder(context);
      if (reminder) {
        emit({
          tool: "schedule_reminder",
          label: "Programando el recordatorio",
          input: null,
          result: reminder.spoken,
          status: "ok",
        });
      }
      const answer = honestReply((message.content ?? "").trim(), artifacts);
      emit({ tool: null, label: "Listo", input: null, result: answer, status: "ok" });
      return { answer, steps, artifacts };
    }

    for (const [index, call] of calls.entries()) {
      if (options.signal?.aborted) break;
      if (index >= maxToolCallsPerTurn || executedToolCalls >= maxToolCalls) {
        const reason = "Se alcanzó el límite de herramientas de este turno.";
        emit({
          tool: call.function.name,
          label: "Límite de herramientas",
          input: null,
          result: reason,
          status: "error",
        });
        messages.push(toolMessage(call.id, call.function.name, { error: reason }));
        continue;
      }
      executedToolCalls += 1;
      await runCall({ call, tools, context, messages, emit, onWorkflowProposal: options.onWorkflowProposal });
    }
  }

  const answer = "No pude terminar el pedido dentro del número de pasos permitido.";
  emit({ tool: null, label: "Sin terminar", input: null, result: answer, status: "error" });
  return { answer, steps, artifacts };
}

interface RunCallInput {
  call: { id: string; function: { name: string; arguments: string } };
  tools: AssistantTool[];
  context: ToolContext;
  messages: ChatMessage[];
  emit: (step: Omit<AssistantStep, "id">) => AssistantStep;
  onWorkflowProposal?: (proposal: import("./workflows/model.ts").WorkflowProposal) => void;
}

/** Validates and executes one tool call, always answering the model with a tool message. */
async function runCall(input: RunCallInput): Promise<void> {
  const { call, tools, context, messages, emit } = input;
  const name = call.function.name;
  const tool = tools.find((candidate) => candidate.name === name);

  if (!tool) {
    const reason = `Herramienta desconocida: ${name}`;
    emit({ tool: name, label: "Acción rechazada", input: null, result: reason, status: "error" });
    messages.push(toolMessage(call.id, name, { error: reason }));
    return;
  }

  let rawArgs: unknown;
  try {
    rawArgs = call.function.arguments.trim() === "" ? {} : JSON.parse(call.function.arguments);
  } catch {
    const reason = `Argumentos inválidos para ${name}: no es JSON válido.`;
    emit({ tool: name, label: tool.label, input: null, result: reason, status: "error" });
    messages.push(toolMessage(call.id, name, { error: reason }));
    return;
  }

  const validation = tool.schema.safeParse(rawArgs);
  if (!validation.success) {
    const reason = validation.error.issues.map((issue) => issue.message).join("; ");
    emit({
      tool: name,
      label: tool.label,
      input: summarize(rawArgs),
      result: `Rechazado: ${reason}`,
      status: "error",
    });
    messages.push(toolMessage(call.id, name, { error: `Argumentos inválidos: ${reason}` }));
    return;
  }

  try {
    const result = await tool.run(validation.data, context);
    messages.push(toolMessage(call.id, name, result));
    // run_workflow only proposes; the app shows the card and the person decides (T24b).
    if (name === "run_workflow" && result && typeof result === "object" && (result as { requires_confirmation?: unknown }).requires_confirmation === true) {
      input.onWorkflowProposal?.(result as import("./workflows/model.ts").WorkflowProposal);
    }
    emit({
      tool: name,
      label: spokenLabel(tool, result),
      input: summarize(rawArgs),
      result: summarize(result),
      status: "ok",
    });
  } catch (error) {
    const reason = errorMessage(error);
    emit({
      tool: name,
      label: tool.label,
      input: summarize(rawArgs),
      result: reason,
      status: "error",
    });
    messages.push(toolMessage(call.id, name, { error: reason }));
  }
}

function toolMessage(callId: string, name: string, content: unknown): ChatMessage {
  return {
    role: "tool",
    tool_call_id: callId,
    name,
    content: typeof content === "string" ? content : safeStringify(content),
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Algo falló al ejecutar la acción.";
}

/** A tool may answer with the short phrase the person reads in the timeline (T34). */
function spokenLabel(tool: AssistantTool, result: unknown): string {
  if (result && typeof result === "object") {
    const spoken = (result as { spoken?: unknown }).spoken;
    if (typeof spoken === "string" && spoken.trim().length > 0) return spoken;
  }
  return tool.label;
}

