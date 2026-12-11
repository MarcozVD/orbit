/**
 * The settings client (T43): the provider config is validated before it is trusted (L4.2), the
 * key travels on its own route and never comes back, and a malformed answer cannot break the
 * screen.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { createClient } from "./client.ts";

const injectedKey = "sk-test-DO-NOT-LEAK-9876";

/** A fetch that records calls and answers with JSON, with no network. */
function fakeFetch(respond) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ url, method: init.method ?? "GET", body });
    const payload = respond(url, init, body);
    return {
      ok: payload.status === undefined || payload.status < 400,
      status: payload.status ?? 200,
      json: async () => payload.body,
    };
  };
  return { calls, fetchImpl };
}

const savedConfig = {
  kind: "openai",
  base_url: "http://127.0.0.1:11434/v1",
  model: "qwen3",
  fallback_model: null,
  requests_per_minute: 60,
  tokens_per_minute: 20000,
  tool_calls: true,
  has_key: true,
  key_hint: "····9876",
  transcribes: true,
};

test("the saved config is parsed with its limits and key hint", async () => {
  const { fetchImpl, calls } = fakeFetch(() => ({ body: savedConfig }));
  const config = await createClient({ baseUrl: "http://127.0.0.1:9", token: "t" }, fetchImpl).getAssistantConfig();

  assert.equal(calls[0].url, "http://127.0.0.1:9/api/assistant/config");
  assert.equal(calls[0].method, "GET");
  assert.equal(config.kind, "openai");
  assert.equal(config.model, "qwen3");
  assert.equal(config.requests_per_minute, 60);
  assert.equal(config.tokens_per_minute, 20000);
  assert.equal(config.has_key, true);
  assert.equal(config.key_hint, "····9876");
});

test("saving sends the config and no key at all", async () => {
  const { fetchImpl, calls } = fakeFetch(() => ({ body: savedConfig }));
  const client = createClient({ baseUrl: "http://127.0.0.1:9", token: "t" }, fetchImpl);

  const config = await client.saveAssistantConfig({
    kind: "openai",
    base_url: "http://127.0.0.1:11434/v1",
    model: "qwen3",
    fallback_model: null,
    requests_per_minute: 60,
    tokens_per_minute: 20000,
  });

  assert.equal(calls[0].method, "PUT");
  assert.equal(calls[0].url, "http://127.0.0.1:9/api/assistant/config");
  assert.equal(calls[0].body.model, "qwen3");
  assert.equal("key" in calls[0].body, false, "the key has its own route");
  assert.equal(config.transcribes, true);
});

test("the key goes to the keychain route and the answer never echoes it", async () => {
  const { fetchImpl, calls } = fakeFetch(() => ({ body: savedConfig }));
  const client = createClient({ baseUrl: "http://127.0.0.1:9", token: "t" }, fetchImpl);

  const config = await client.saveAssistantKey(injectedKey);

  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].url, "http://127.0.0.1:9/api/assistant/key");
  assert.deepEqual(calls[0].body, { key: injectedKey });
  assert.equal(JSON.stringify(config).includes("DO-NOT-LEAK"), false, "the key never returns to the app");
});

test("forgetting the key uses DELETE and clears has_key", async () => {
  const { fetchImpl, calls } = fakeFetch(() => ({ body: { ...savedConfig, has_key: false, key_hint: null } }));
  const client = createClient({ baseUrl: "http://127.0.0.1:9", token: "t" }, fetchImpl);

  const config = await client.deleteAssistantKey();

  assert.equal(calls[0].method, "DELETE");
  assert.equal(config.has_key, false);
});

test("a malformed answer falls back to safe defaults instead of breaking the screen", async () => {
  const { fetchImpl } = fakeFetch(() => ({ body: { kind: 7, requests_per_minute: "many" } }));
  const config = await createClient({ baseUrl: "http://127.0.0.1:9", token: "t" }, fetchImpl).getAssistantConfig();

  assert.equal(config.kind, "groq");
  assert.equal(config.requests_per_minute, 1000);
  assert.equal(config.tokens_per_minute, 8000);
  assert.equal(config.has_key, false);
  assert.equal(config.tool_calls, true);
  assert.equal(config.transcribes, true);
});
