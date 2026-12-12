import { z } from "zod";

import { insideTauri } from "../api/config.ts";

const agentIds = z.enum(["conversador", "lector", "sintetizador", "clasificador", "planificador"]);
const count = z.number().int().nonnegative();

export const agentActionSchema = z.object({
  herramienta: z.enum(["compute_deadline", "create_item", "schedule_block", "schedule_reminder"]),
  argumentos: z.record(z.string(), z.unknown()),
  titulo: z.string().max(300).optional(),
});

const agentEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("step"),
    step: count,
    agent: agentIds,
    status: z.enum(["running", "done", "error"]),
    summary: z.string(),
    model: z.string().optional(),
    provider: z.string().optional(),
    tokens_in: count,
    tokens_out: count,
    ms: count,
    cached: z.boolean(),
    error: z.string().optional(),
  }),
  z.object({
    type: z.literal("final"),
    request_id: z.string(),
    result: z.object({ respuesta: z.string() }).passthrough(),
    actions: agentActionSchema.array().max(4),
    tokens_in: count,
    tokens_out: count,
    cost_usd: z.number().nonnegative(),
    cached_steps: count,
    ms: count,
  }),
  z.object({ type: z.literal("error"), message: z.string(), status: count }),
]);

export type AgentAction = z.infer<typeof agentActionSchema>;
export type AgentEvent = z.infer<typeof agentEventSchema>;
export type AgentStep = Extract<AgentEvent, { type: "step" }>;
export type AgentResult = Extract<AgentEvent, { type: "final" }>;
export type AgentId = AgentStep["agent"];
export interface AgentInfo {
  id: AgentId | "redactor" | "verificador";
  label: string;
  description: string;
  enabled: boolean;
}

export type AgentRequest =
  | { kind: "document"; profile: string; document: string; instruction?: string }
  | { kind: "chat"; profile: string; message: string };

export class AgentRequestError extends Error {
  readonly status: number;
  /** True when a second attempt can plausibly work (network drop, 502, 504). See `agent-retry.ts`. */
  readonly transient: boolean;

  constructor(status: number, message: string, transient = false) {
    super(message);
    this.status = status;
    this.transient = transient;
  }
}

const UNAVAILABLE = "El servicio local de agentes no responde. Reinicia Orbit.";
export const AGENT_DATA_NOTICE = "Orbit procesa la cadena en tu equipo y envía el texto al proveedor del modelo que configuraste.";

export async function getAgentRegistry(): Promise<AgentInfo[]> {
  if (!insideTauri()) return [];
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<AgentInfo[]>("agent_registry");
}

async function localSession(): Promise<{ base_url: string; token: string }> {
  if (!insideTauri()) throw new AgentRequestError(503, "Abre Orbit de escritorio para usar los agentes locales.");
  const { invoke } = await import("@tauri-apps/api/core");
  try {
    return await invoke<{ base_url: string; token: string }>("agent_session");
  } catch (error) {
    throw new AgentRequestError(503, typeof error === "string" ? error : UNAVAILABLE);
  }
}

function errorMessage(status: number, message?: string): string {
  if (status === 503) return "Falta una clave de modelo para los agentes. Configura agentd.env o guarda la clave de Groq en Orbit y reinicia la app.";
  if (status === 429) return message || "Se agotó la cuota de agentes. Inténtalo cuando se renueve.";
  return message || "El servicio local de agentes no pudo completar la solicitud.";
}

/** Parse SSE frames across chunk boundaries, including UTF-8, comments and multiline data. */
export async function readAgentStream(
  body: ReadableStream<Uint8Array>,
  onStep: (step: AgentStep) => void,
  signal: AbortSignal,
): Promise<AgentResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const abort = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", abort, { once: true });
  let buffer = "";
  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) throw new AgentRequestError(502, "La cadena de agentes terminó sin respuesta.", true);
      buffer += decoder.decode(value, { stream: true });
      let boundary = /\r?\n\r?\n/.exec(buffer);
      while (boundary !== null) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = frame.split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        if (data.length > 1_048_576) throw new AgentRequestError(502, "El servicio envió un evento demasiado grande.");
        if (data.length > 0) {
          const event = decodeEvent(data);
          if (event.type === "final") return event;
          if (event.type === "error") {
            const transient = event.status === 502 || event.status === 504;
            throw new AgentRequestError(event.status, errorMessage(event.status, event.message), transient);
          }
          onStep(event);
        }
        signal.throwIfAborted();
        boundary = /\r?\n\r?\n/.exec(buffer);
      }
      if (buffer.length > 1_048_576) throw new AgentRequestError(502, "El servicio envió un evento demasiado grande.");
    }
  } finally {
    signal.removeEventListener("abort", abort);
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function decodeEvent(data: string): AgentEvent {
  try {
    return agentEventSchema.parse(JSON.parse(data));
  } catch {
    throw new AgentRequestError(502, "El servicio envió un evento de agentes inválido.");
  }
}

export async function requestAgentRun(
  request: AgentRequest,
  onStep: (step: AgentStep) => void,
  signal: AbortSignal,
): Promise<AgentResult> {
  signal.throwIfAborted();
  const { base_url, token } = await localSession();
  signal.throwIfAborted();
  const { kind, ...payload } = request;
  let response: Response;
  try {
    response = await fetch(`${base_url}/v1/${kind === "document" ? "run" : "chat"}`, {
      method: "POST",
      redirect: "error",
      headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
  } catch {
    signal.throwIfAborted();
    throw new AgentRequestError(503, UNAVAILABLE, true);
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(await response.json().catch(() => null));
    const transient = response.status === 502 || response.status === 504;
    throw new AgentRequestError(response.status, errorMessage(response.status, error.data?.error), transient);
  }
  if (!response.body || !response.headers.get("Content-Type")?.startsWith("text/event-stream")) {
    throw new AgentRequestError(502, "El servicio de agentes no abrió la cadena.", true);
  }
  return readAgentStream(response.body, onStep, signal);
}
