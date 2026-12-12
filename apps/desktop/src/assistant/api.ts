/**
 * Client for the local Orbit API (`127.0.0.1`, contract §3) and for the assistant bridge.
 *
 * Every response that becomes an action is validated with zod before it is trusted (L4.2). The
 * token comes from the app bootstrap; in the browser dev mode the routes answer 401 until the
 * host wires it, which is expected. Nothing here logs or echoes the token.
 */

import type { CreateItem, DeadlineRequest, DeadlineResult } from "@orbit/shared";

import {
  deadlineResponseSchema,
  itemDeadlineResponseSchema,
  itemEnvelopeSchema,
  itemsResponseSchema,
  projectsResponseSchema,
  spacesResponseSchema,
} from "./schemas.ts";
import type { ChatMessage, ToolDefinition } from "./types.ts";

/** One project, reduced to what the assistant needs. */
export interface ProjectSummary {
  id: string;
  name: string;
  space_id: string;
}

/** One item, reduced to what the assistant needs. */
export interface ItemSummary {
  id: string;
  title: string;
  kind?: string;
  status?: string;
  starts_at?: string | null;
  ends_at?: string | null;
  due_date?: string | null;
  project_id?: string | null;
  /** Present on real API answers; used to avoid duplicating an item in another space (H97). */
  space_id?: string;
}

/** One space, reduced to what the assistant needs to place a reminder. */
export interface SpaceSummary {
  id: string;
  name: string;
}

/** Body of `POST /api/items` (`CreateItem`, generated from Rust in `@orbit/shared`, §3). */
export type CreateItemPayload = CreateItem;

/** Body of `PATCH /api/items/:id`: a partial `CreateItem` (§3). */
export type UpdateItemPayload = Partial<CreateItem>;

/** Query of `GET /api/items`. */
export interface ListItemsParams {
  space_id?: string;
  project_id?: string;
  status?: string;
  kind?: string;
  due_before?: string;
}

/** A persisted calculation linked to an item (`POST /api/items/:id/deadlines/calculate`, §3). */
export interface PersistedCalculation {
  result: DeadlineResult;
  calculation: { id: string; item_id: string };
}

/** The surface the tools need. A fake implements it in tests. */
export interface AssistantApi {
  listProjects(): Promise<ProjectSummary[]>;
  createItem(input: CreateItemPayload): Promise<ItemSummary>;
  updateItem(id: string, patch: UpdateItemPayload): Promise<ItemSummary>;
  calculateDeadline(request: DeadlineRequest): Promise<DeadlineResult>;
  /** Persists the calculation on an existing item; optional so a fake can omit it. */
  calculateItemDeadline?(itemId: string, request: DeadlineRequest): Promise<PersistedCalculation>;
  listItems(params: ListItemsParams): Promise<ItemSummary[]>;
  /** Spaces, to place a reminder when no project was found first. */
  listSpaces?(): Promise<SpaceSummary[]>;
}

/** Thrown when the local API answers with a non-success status. */
export class AssistantApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AssistantApiError";
  }
}

export interface OrbitApiClientOptions {
  /** e.g. `http://127.0.0.1:8765`. */
  baseUrl: string;
  /** Local token (L4.4); never logged. */
  token: string;
  /** Injectable for tests and for environments without a global `fetch`. */
  fetchImpl?: typeof fetch;
}

/** The real client. Also implements `AssistantApi`. */
export class OrbitApiClient implements AssistantApi {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OrbitApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.token = options.token;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      "X-Orbit-Token": this.token,
      ...extra,
    };
  }

  private async requestJson<T>(path: string, init: RequestInit, parse: (data: unknown) => T): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: this.headers({
        "Content-Type": "application/json",
        ...(init.headers as Record<string, string> | undefined),
      }),
    });

    if (!response.ok) {
      throw new AssistantApiError(response.status, await readError(response));
    }

    return parse(await response.json());
  }

  async listProjects(): Promise<ProjectSummary[]> {
    return this.requestJson("/api/projects", { method: "GET" }, (data) =>
      projectsResponseSchema.parse(data).projects,
    );
  }

  async createItem(input: CreateItemPayload): Promise<ItemSummary> {
    return this.requestJson("/api/items", { method: "POST", body: JSON.stringify(input) }, (data) =>
      itemEnvelopeSchema.parse(data).item,
    );
  }

  async updateItem(id: string, patch: UpdateItemPayload): Promise<ItemSummary> {
    return this.requestJson(
      `/api/items/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(patch) },
      (data) => itemEnvelopeSchema.parse(data).item,
    );
  }

  async calculateDeadline(request: DeadlineRequest): Promise<DeadlineResult> {
    return this.requestJson(
      "/api/deadlines/calculate",
      { method: "POST", body: JSON.stringify(request) },
      (data) => deadlineResponseSchema.parse(data).result,
    );
  }

  async calculateItemDeadline(
    itemId: string,
    request: DeadlineRequest,
  ): Promise<PersistedCalculation> {
    return this.requestJson(
      `/api/items/${encodeURIComponent(itemId)}/deadlines/calculate`,
      { method: "POST", body: JSON.stringify(request) },
      (data) => {
        const parsed = itemDeadlineResponseSchema.parse(data);
        return { result: parsed.result, calculation: parsed.calculation };
      },
    );
  }

  async listItems(params: ListItemsParams): Promise<ItemSummary[]> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") query.set(key, value);
    }
    const suffix = query.size > 0 ? `?${query.toString()}` : "";
    return this.requestJson(`/api/items${suffix}`, { method: "GET" }, (data) =>
      itemsResponseSchema.parse(data).items,
    );
  }

  async listSpaces(): Promise<SpaceSummary[]> {
    return this.requestJson("/api/spaces", { method: "GET" }, (data) =>
      spacesResponseSchema.parse(data).spaces,
    );
  }

  /** `POST /api/assistant/chat` — proxy to the provider; shape is validated by the provider. */
  async chat(input: { messages: ChatMessage[]; tools: ToolDefinition[] }, signal?: AbortSignal): Promise<unknown> {
    return this.requestJson(
      "/api/assistant/chat",
      {
        method: "POST",
        body: JSON.stringify({ messages: input.messages, tools: input.tools, temperature: 0.2 }),
        ...(signal ? { signal } : {}),
      },
      (data) => data,
    );
  }

  /** `POST /api/assistant/transcribe` — raw audio body → text. */
  async transcribe(audio: Blob, signal?: AbortSignal): Promise<string> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/api/assistant/transcribe?language=es`, {
        method: "POST",
        headers: this.headers({ "Content-Type": audio.type || "audio/webm" }),
        body: audio,
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new AssistantApiError(0, "No se pudo conectar con Orbit para transcribir el audio.");
    }

    if (!response.ok) {
      throw new AssistantApiError(response.status, await readError(response));
    }

    const data = (await response.json()) as { text?: unknown };
    if (typeof data.text !== "string") {
      throw new AssistantApiError(response.status, "No se pudo interpretar el audio.");
    }
    return data.text;
  }

  /** `GET /api/assistant/status` — `{ connected, model }` for the top bar. */
  async status(): Promise<{ connected: boolean; model: string }> {
    return this.requestJson("/api/assistant/status", { method: "GET" }, (data) => {
      const value = data as { connected?: unknown; model?: unknown };
      return {
        connected: value.connected === true,
        model: typeof value.model === "string" ? value.model : "",
      };
    });
  }

  /** `POST /api/assistant/test` — proves the key works, without showing it. */
  async test(): Promise<{ connected: boolean; model: string }> {
    return this.requestJson("/api/assistant/test", { method: "POST" }, (data) => {
      const value = data as { connected?: unknown; model?: unknown };
      return {
        connected: value.connected === true,
        model: typeof value.model === "string" ? value.model : "",
      };
    });
  }
}

/** Reads the Spanish `error` field of a failed response, falling back to the status text. */
async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === "string" && data.error.length > 0) return data.error;
  } catch {
    // Body may not be JSON; fall through.
  }
  return `La API respondió con estado ${response.status}.`;
}
