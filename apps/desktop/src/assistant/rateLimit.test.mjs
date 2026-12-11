/**
 * The provider limiter (T41): a continuous 429 must not loop or duplicate a write, a burst must
 * respect the minute window, and a retry resumes the same call (the loop never re-runs a tool).
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createRateLimitedProvider,
  dailyUsageIn,
  freshTokens,
  isRetryable,
  remainingTokensDay,
  retryDelayMs,
} from "./rateLimit.ts";
import { runAssistant } from "./loop.ts";
import { selectTools } from "./tools.ts";

const TODAY = new Date("2026-12-10T08:00:00-05:00");

function toolCall(id, name, args) {
  return { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
}

/** A clock and a sleeper that only move virtual time, so tests never wait. */
function fakeTime() {
  let clock = 1_000_000;
  const sleeps = [];
  return {
    sleeps,
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
    advance: (ms) => {
      clock += ms;
    },
  };
}

function message(content) {
  return { role: "assistant", content, tool_calls: undefined };
}

test("a 429 is retried with a wait and the answer comes through", async () => {
  const time = fakeTime();
  let calls = 0;
  const inner = {
    async chat() {
      calls += 1;
      if (calls < 3) throw Object.assign(new Error("El proveedor limita las solicitudes"), { status: 429 });
      return message("listo");
    },
  };
  const waits = [];
  const scheduled = createRateLimitedProvider({
    provider: inner,
    now: time.now,
    sleep: time.sleep,
    retryDelaysMs: [10, 20, 30],
    onWaiting: (info) => waits.push(info),
  });

  const result = await scheduled.chat({ messages: [{ role: "user", content: "hola" }], tools: [] });

  assert.equal(result.content, "listo");
  assert.equal(calls, 3);
  assert.equal(waits.filter((info) => info.reason === "rate").length, 2);
});

test("a continuous 429 ends with an error after the attempts, without spinning", async () => {
  const time = fakeTime();
  let calls = 0;
  const inner = {
    async chat() {
      calls += 1;
      throw Object.assign(new Error("429"), { status: 429 });
    },
  };
  const scheduled = createRateLimitedProvider({
    provider: inner,
    now: time.now,
    sleep: time.sleep,
    maxAttempts: 3,
    retryDelaysMs: [10, 10, 10],
  });

  await assert.rejects(() => scheduled.chat({ messages: [{ role: "user", content: "hola" }], tools: [] }), /429/);
  assert.equal(calls, 3);
});

test("a 429 in the middle of the chain resumes it and never repeats the write", async () => {
  const time = fakeTime();
  const api = {
    created: 0,
    async listProjects() {
      return [{ id: "perez", name: "Proceso Pérez Demo", space_id: "procesos" }];
    },
    async createItem(payload) {
      this.created += 1;
      return { id: "item:1", title: payload.title, due_date: payload.due_date ?? null, project_id: payload.project_id };
    },
    async updateItem(id, patch) {
      return { id, title: "x", due_date: patch.due_date ?? null, project_id: null };
    },
    async calculateDeadline() {
      return {
        due_date: "2026-12-10",
        explanation_es: "3 días hábiles.",
        rule: { id: "co.cgp.318.reposicion", name: "Reposición", norm: "art. 318 CGP" },
        counted_days: [],
        excluded_days: [],
      };
    },
    async listItems() {
      return [];
    },
    async listSpaces() {
      return [{ id: "procesos", name: "Procesos" }];
    },
  };

  const turns = [
    { role: "assistant", content: null, tool_calls: [toolCall("c1", "find_project", { query: "perez" })] },
    {
      role: "assistant",
      content: null,
      tool_calls: [toolCall("c2", "create_item", { title: "Recurso", space_id: "procesos", project_id: "perez" })],
    },
    { role: "assistant", content: "Listo: creé el recurso una sola vez." },
  ];

  const pendingTurns = [...turns];
  let innerCalls = 0;
  const inner = {
    async chat() {
      innerCalls += 1;
      // The second model call (after find_project) is rate limited once, then resumes.
      if (innerCalls === 2) throw Object.assign(new Error("429"), { status: 429 });
      return pendingTurns.shift() ?? turns[turns.length - 1];
    },
  };

  const scheduled = createRateLimitedProvider({
    provider: inner,
    now: time.now,
    sleep: time.sleep,
    retryDelaysMs: [10, 20],
    onWaiting: () => undefined,
  });

  const tools = selectTools({ profileKind: "lawyer", ruleIds: ["x"], hasSpaces: true, prompt: "tengo tres días para el recurso" });
  const result = await runAssistant({ prompt: "tengo tres días para el recurso", provider: scheduled, api, tools, now: () => TODAY });

  assert.equal(api.created, 1, "the write happened once, not once per retry");
  assert.match(result.answer, /una sola vez/);
  assert.equal(result.steps.filter((step) => step.tool === "create_item").length, 1);
});

test("pacing waits when a burst would exceed the minute window", async () => {
  const time = fakeTime();
  const inner = { async chat() { return message("ok"); } };
  const scheduled = createRateLimitedProvider({
    provider: inner,
    now: time.now,
    sleep: time.sleep,
    // A tiny window makes the test fast while exercising the same code path.
    limits: { tokensPerMinute: 50, requestsPerMinute: 1000 },
  });

  await scheduled.chat({ messages: [{ role: "user", content: "primera" }], tools: [] });
  await scheduled.chat({ messages: [{ role: "user", content: "segunda" }], tools: [] });

  assert.ok(time.sleeps.some((ms) => ms >= 20_000), "the second call waited for the window");
});

test("fresh tokens count only what is new after the cached prefix", () => {
  const tools = [{ type: "function", function: { name: "navigate", description: "x", parameters: { type: "object" } } }];
  const first = { messages: [{ role: "user", content: "enséñame el calendario" }], tools };
  const second = {
    messages: [
      ...first.messages,
      { role: "assistant", content: null, tool_calls: [toolCall("c1", "navigate", { view: "calendar" })] },
      { role: "tool", content: "{\"section\":\"calendar\"}" },
    ],
    tools,
  };

  const full = freshTokens(second, null);
  const resumed = freshTokens(second, {
    toolsKey: JSON.stringify(tools),
    messages: first.messages.map((entry) => JSON.stringify(entry)),
  });
  assert.ok(resumed < full, `${resumed} fresh < ${full} with no cache`);
  assert.ok(resumed > 0);
  assert.ok(freshTokens(first, null) > 0);
});

test("only rate limits and temporary failures are retried", () => {
  assert.equal(isRetryable({ status: 429 }), true);
  assert.equal(isRetryable({ status: 503 }), true);
  assert.equal(isRetryable({ status: 400 }), false);
  assert.equal(isRetryable({ status: 401 }), false);
  assert.equal(isRetryable(new Error("Failed to fetch")), true);
  assert.equal(isRetryable(new Error("argumentos inválidos")), false);
  assert.equal(retryDelayMs(0, [10, 20]), 10);
  assert.equal(retryDelayMs(9, [10, 20]), 20);
});

test("a used-up daily quota is never retried, even though it answers 429", () => {
  // The local bridge maps its DailyQuota error to 429 with this sentence (T47).
  assert.equal(isRetryable({ status: 429, message: "Se acabó el cupo de hoy del modelo." }), false);
  assert.equal(
    isRetryable(
      Object.assign(new Error("Rate limit reached for openai/gpt-oss-120b on tokens per day (TPD): Limit 200000"), {
        status: 429,
      }),
    ),
    false,
  );
  // A per-minute limit still slows the queue down and retries.
  assert.equal(isRetryable({ status: 429, message: "Rate limit reached on tokens per minute (TPM)" }), true);
});

test("the provider's remaining-tokens-of-the-day header is read, the per-minute one is not", () => {
  assert.equal(remainingTokensDay({ "x-ratelimit-remaining-tokens-day": "1200" }), 1200);
  assert.equal(remainingTokensDay({ "x-ratelimit-remaining-tokens-minute": "5" }), undefined);
  assert.equal(remainingTokensDay(undefined), undefined);
});

test("the queue stops before the call when the day has no tokens left", async () => {
  const time = fakeTime();
  let calls = 0;
  const inner = {
    async chat() {
      calls += 1;
      return message("ok");
    },
  };
  const scheduled = createRateLimitedProvider({
    provider: inner,
    now: time.now,
    sleep: time.sleep,
    limits: { tokensPerDay: 10 },
  });

  await assert.rejects(
    () => scheduled.chat({ messages: [{ role: "user", content: "hola" }], tools: [] }),
    /cupo de hoy/,
  );
  assert.equal(calls, 0, "no request is made once the day is spent");
});

test("the daily balance the provider reports stops the next call of the chain", async () => {
  const time = fakeTime();
  let calls = 0;
  const inner = {
    async chat() {
      calls += 1;
      return { ...message("ok"), orbit_rate_limit: { "x-ratelimit-remaining-tokens-day": "0" } };
    },
  };
  const scheduled = createRateLimitedProvider({ provider: inner, now: time.now, sleep: time.sleep });
  const call = () => scheduled.chat({ messages: [{ role: "user", content: "hola" }], tools: [] });

  await call();
  await assert.rejects(call, /cupo de hoy/);
  assert.equal(calls, 1);
});

test("the day's count survives runs and starts at zero on a new day", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const day = dailyUsageIn(storage, "2026-12-10");
  day.write(1234.6);
  assert.equal(day.read(), 1235);
  assert.equal(dailyUsageIn(storage, "2026-12-11").read(), 0);
});
