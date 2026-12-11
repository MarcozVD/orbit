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
    assistantStatus: () => request<{ connected: boolean; model: string | null }>("GET", "/api/assistant/status"),
    health: () => request<{ status: string; version: string; db: string }>("GET", "/api/health"),
    listItems: async (filter: ItemFilter = {}) => (await request<{ items: Item[] }>("GET", `/api/items${query({ ...filter })}`)).items,
    getItem: (id: string) =>
      request<{ item: Item; calculation: Calculation | null }>("GET", `/api/items/${encodeURIComponent(id)}`),
    createItem: async (input: CreateItem) => (await request<{ item: Item }>("POST", "/api/items", input)).item,
    updateItem: async (id: string, patch: UpdateItem) =>
      (await request<{ item: Item }>("PATCH", `/api/items/${encodeURIComponent(id)}`, patch)).item,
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
