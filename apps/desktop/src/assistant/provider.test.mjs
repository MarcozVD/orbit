/**
 * The provider validates what the local bridge forwards (T5, L4.2) and carries the fallback model
 * the bridge used when the primary was limited (T41).
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { OrbitChatProvider } from "./provider.ts";

test("a fallback model reported by the bridge reaches the loop", async () => {
  const transport = {
    async chat() {
      return {
        choices: [{ message: { role: "assistant", content: "listo" } }],
        orbit_fallback: "openai/gpt-oss-20b",
      };
    },
  };
  const provider = new OrbitChatProvider(transport);
  const message = await provider.chat({ messages: [{ role: "user", content: "hola" }], tools: [] });

  assert.equal(message.content, "listo");
  assert.equal(message.orbit_fallback, "openai/gpt-oss-20b");
});

test("a malformed provider answer becomes a clear Spanish error", async () => {
  const provider = new OrbitChatProvider({ async chat() { return { nope: true }; } });
  await assert.rejects(
    () => provider.chat({ messages: [{ role: "user", content: "hola" }], tools: [] }),
    /no se pudo interpretar/,
  );
});
