import type { Calculation, DeadlineRequest, DeadlineResult, Item, ItemStatus, Profile, Project, Question, QuietHours, Run, Space } from "@orbit/shared";
import type { ApiConfig, CreateItem, CreateProject, OrbitEvent, UpdateItem } from "./types.ts";

/** Error from the local API. `status === 0` means the server could not be reached at all. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Event the settings screen fires after saving, so the assistant refetches its capabilities. */
export const ASSISTANT_CONFIG_EVENT = "orbit:assistant-config";

/** Provider the person connected (T43). Never carries the key, only the last four digits. */
export interface AssistantConfig {
  kind: "groq" | "openai" | "anthropic" | string;
  base_url: string;
  model: string;
  fallback_model: string | null;
  requests_per_minute: number;
  tokens_per_minute: number;
  tool_calls: boolean;
  has_key: boolean;
  /** `····1234`; never the whole key. */
  key_hint: string | null;
  /** Anthropic cannot transcribe audio; the settings card says so instead of failing. */
  transcribes: boolean;
}

/** What the settings screen sends (T43). The key travels on its own route. */
export interface AssistantConfigInput {
  kind: string;
  base_url: string;
  model: string;
  fallback_model?: string | null;
  requests_per_minute?: number;
  tokens_per_minute?: number;
}

export interface AssistantStatus extends AssistantConfig {
  connected: boolean;
}

/** Validated view of `/api/assistant/config` and `/status` (L4.2): unknown fields get safe defaults. */
function parseAssistantConfig(data: unknown): AssistantConfig {
  const value = (data ?? {}) as Record<string, unknown>;
  const text = (key: string, fallback = "") =>
    typeof value[key] === "string" ? (value[key] as string) : fallback;
  const count = (key: string, fallback: number) =>
    typeof value[key] === "number" && Number.isFinite(value[key]) ? (value[key] as number) : fallback;
  const hint = text("key_hint");
  return {
    kind: text("kind", "groq"),
    base_url: text("base_url"),
    model: text("model"),
    fallback_model: typeof value.fallback_model === "string" ? value.fallback_model : null,
    requests_per_minute: count("requests_per_minute", 1_000),
    tokens_per_minute: count("tokens_per_minute", 8_000),
    tool_calls: value.tool_calls !== false,
    has_key: value.has_key === true || value.connected === true,
    key_hint: hint === "" ? null : hint,
    transcribes: value.transcribes !== false,
  };
}

export interface ItemFilter {
  space_id?: string;
  project_id?: string;
  status?: ItemStatus;
  kind?: string;
  due_before?: string;
}

type Fetch = typeof fetch;

/** Typed client for the local API of `CONTRATOS.md` §3. Types come from `@orbit/shared`. */
export function createClient(config: ApiConfig, fetchImpl: Fetch = (...args) => fetch(...args)) {
  const base = config.baseUrl.replace(/\/+$/, "");

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method,
        headers: {
          "X-Orbit-Token": config.token,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "No se pudo conectar con Orbit");
    }
    if (!response.ok) {
      throw new ApiError(response.status, await errorMessage(response));
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  const query = (params: Record<string, string | undefined>) => {
    const entries = Object.entries(params).filter((e): e is [string, string] => e[1] !== undefined && e[1] !== "");
    return entries.length === 0 ? "" : `?${new URLSearchParams(entries).toString()}`;
  };

  return {
    listEvents: async (since?: string) => (await request<{ events: OrbitEvent[] }>("GET", `/api/events${query({ since })}`)).events,
    calculateDeadline: async (body: DeadlineRequest) =>
      (await request<{ result: DeadlineResult }>("POST", "/api/deadlines/calculate", body)).result,
    listRuns: async (filter: { project_id?: string; status?: string } = {}) =>
      (await request<{ runs: Run[] }>("GET", `/api/runs${query(filter)}`)).runs,
    listQuestions: async (state?: string) => (await request<{ questions: Question[] }>("GET", `/api/questions${query({ state })}`)).questions,
    answerQuestion: async (id: string, answer: string) =>
      (await request<{ question: Question }>("POST", `/api/questions/${encodeURIComponent(id)}/answer`, { answer })).question,
    /** Connection indicator plus the saved provider and its limits (T41/T43). */
    assistantStatus: async () => {
      const data = await request<unknown>("GET", "/api/assistant/status");
      const status = parseAssistantConfig(data);
      return { ...status, connected: (data as { connected?: unknown })?.connected === true || status.has_key };
    },
    /** Proves the key and connection and detects whether the model accepts tools (T43). */
    assistantTest: async () => {
      const data = await request<{ connected?: unknown; model?: unknown; tool_calls?: unknown }>(
        "POST",
        "/api/assistant/test",
      );
      return {
        connected: data.connected === true,
        model: typeof data.model === "string" ? data.model : "",
        toolCalls: data.tool_calls !== false,
      };
    },
    getAssistantConfig: async () => parseAssistantConfig(await request<unknown>("GET", "/api/assistant/config")),
    saveAssistantConfig: async (input: AssistantConfigInput) =>
      parseAssistantConfig(await request<unknown>("PUT", "/api/assistant/config", input)),
    /** Stores the key in the OS keychain through the local core; it never returns here. */
    saveAssistantKey: async (key: string) => parseAssistantConfig(await request<unknown>("POST", "/api/assistant/key", { key })),
    deleteAssistantKey: async () => parseAssistantConfig(await request<unknown>("DELETE", "/api/assistant/key")),
    health: () => request<{ status: string; version: string; db: string }>("GET", "/api/health"),
    listItems: async (filter: ItemFilter = {}) => (await request<{ items: Item[] }>("GET", `/api/items${query({ ...filter })}`)).items,
    getItem: (id: string) =>
      request<{ item: Item; calculation: Calculation | null }>("GET", `/api/items/${encodeURIComponent(id)}`),
    createItem: async (input: CreateItem) => (await request<{ item: Item }>("POST", "/api/items", input)).item,
    updateItem: async (id: string, patch: UpdateItem) =>
      (await request<{ item: Item }>("PATCH", `/api/items/${encodeURIComponent(id)}`, patch)).item,
    deleteItem: (id: string) => request<void>("DELETE", `/api/items/${encodeURIComponent(id)}`),
    moveItem: async (id: string, status: ItemStatus, order?: number) =>
      (await request<{ item: Item }>("POST", `/api/items/${encodeURIComponent(id)}/move`, { status, order })).item,
    listSpaces: async (profileId?: string) =>
      (await request<{ spaces: Space[] }>("GET", `/api/spaces${query({ profile_id: profileId })}`)).spaces,
    listProfiles: async () => (await request<{ profiles: Profile[] }>("GET", "/api/profiles")).profiles,
    applyProfile: (id: string) =>
      request<{ profile: Profile; spaces: Space[] }>("POST", `/api/profiles/${encodeURIComponent(id)}/apply`),
    listProjects: async (filter: { space_id?: string; status?: string } = {}) =>
      (await request<{ projects: Project[] }>("GET", `/api/projects${query(filter)}`)).projects,
    createProject: async (input: CreateProject) => (await request<{ project: Project }>("POST", "/api/projects", input)).project,
    getCalculation: async (id: string) =>
      (await request<{ calculation: Calculation }>("GET", `/api/calculations/${encodeURIComponent(id)}`)).calculation,
    /** Answers a proactive notice (§11): `yes` reserves the proposed block, `no` dismisses it. */
    respondNotice: (id: string, input: { answer: "yes" | "no" | "other"; block_id?: string }) =>
      request<{ notice: unknown; item?: Item; suggested_blocks?: unknown[] }>(
        "POST",
        `/api/notices/${encodeURIComponent(id)}/respond`,
        input,
      ),
    /** The one notification setting (T31): quiet hours shared with the Rust engine. */
    quietHours: async () =>
      (await request<{ quiet_hours: QuietHours }>("GET", "/api/settings/quiet-hours")).quiet_hours,
    saveQuietHours: async (hours: QuietHours) =>
      (await request<{ quiet_hours: QuietHours }>("PUT", "/api/settings/quiet-hours", hours)).quiet_hours,
  };
}

export type OrbitClient = ReturnType<typeof createClient>;

async function errorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      for (const key of ["message", "error", "reason"]) {
        if (typeof record[key] === "string") return record[key];
      }
    }
  } catch {
    // The body was not JSON; the status is enough.
  }
  return `Error ${response.status}`;
}
