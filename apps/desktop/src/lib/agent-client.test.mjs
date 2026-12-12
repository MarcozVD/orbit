import assert from "node:assert/strict";
import test from "node:test";

import { readAgentStream } from "./agent-client.ts";
import { applyAgentActions, documentIntent, prepareAgentActions } from "./agent-proposals.ts";
import { spokenReply } from "./speech.ts";

const step = {
  type: "step", step: 1, agent: "conversador", status: "done", summary: "Delegó la lectura",
  tokens_in: 20, tokens_out: 10, ms: 80, cached: false,
};
const final = {
  type: "final", request_id: "test", result: { respuesta: "Léelo." },
  actions: [], tokens_in: 20, tokens_out: 10, cost_usd: 0, cached_steps: 0, ms: 90,
};

function stream(chunks) {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

const encode = (text) => new TextEncoder().encode(text);

test("SSE accepts CRLF, keepalive, multiline data and split UTF-8 bytes", async () => {
  const events = [];
  const payload = encode(`: keepalive\r\n\r\ndata: \r\ndata: ${JSON.stringify(step)}\r\n\r\ndata: ${JSON.stringify(final)}\n\n`);
  const result = await readAgentStream(stream([...payload].map((byte) => Uint8Array.of(byte))), (value) => events.push(value), new AbortController().signal);
  assert.deepEqual(events, [step]);
  assert.deepEqual(result, final);
});

test("SSE reports missing keys, quota and disconnected runs honestly", async () => {
  for (const [status, message, expected] of [[503, "Unavailable", /agentd.env/], [429, "Cuota agotada", /Cuota agotada/]]) {
    const data = encode(`data: ${JSON.stringify({ type: "error", status, message })}\n\n`);
    await assert.rejects(readAgentStream(stream([data]), () => {}, new AbortController().signal), expected);
  }
  await assert.rejects(readAgentStream(stream([]), () => {}, new AbortController().signal), /sin respuesta/);
});

test("aborting a pending SSE reader cancels the underlying stream", async () => {
  let released = false;
  const body = new ReadableStream({ cancel() { released = true; } });
  const abort = new AbortController();
  const reading = readAgentStream(body, () => assert.fail("a cancelled stream emitted a step"), abort.signal);
  abort.abort();
  await assert.rejects(reading, { name: "AbortError" });
  assert.equal(released, true);
});

test("an explicit document request separates its instruction from the pasted text", () => {
  assert.equal(documentIntent("Planifica mi semana"), null);
  assert.deepEqual(documentIntent("Lee esto y propón tareas:\nEntrega el 15 de diciembre."), {
    instruction: "Lee esto y propón tareas", document: "Entrega el 15 de diciembre.",
  });
  assert.deepEqual(documentIntent("Lee este documento"), { instruction: "Lee este documento", document: "" });
});

test("proposals keep writes behind confirmation and refuse cross-profile destinations", async () => {
  const actions = [
    { herramienta: "create_item", argumentos: { title: "Preparar revisión", space_id: "perfil-activo" } },
    { herramienta: "create_item", argumentos: { title: "Entregar", space_id: "perfil-activo" } },
    { herramienta: "create_item", argumentos: { title: "Archivar", space_id: "perfil-activo" } },
  ];
  const scope = { spaces: [{ id: "only-this-profile" }], projects: [], ruleIds: [] };
  const writes = [];
  const api = { async createItem(payload) {
    writes.push(payload);
    if (writes.length === 2) throw new Error("Escritura interrumpida.");
    return { id: "item", title: payload.title };
  } };
  assert.throws(() => prepareAgentActions(actions, [{ index: 0, argumentos: { title: "Otro perfil", space_id: "other" } }], scope), /perfil activo/);
  const prepared = prepareAgentActions(actions, [{ index: 0 }, { index: 1 }, { index: 2 }], scope);
  assert.equal(writes.length, 0);
  const outcomes = await applyAgentActions(prepared, api, () => new Date(), new AbortController().signal);
  assert.deepEqual(outcomes.map((entry) => entry.status), ["applied", "failed", "skipped"]);
  assert.deepEqual(writes.map((entry) => [entry.title, entry.space_id]), [
    ["Preparar revisión", "only-this-profile"], ["Entregar", "only-this-profile"],
  ]);
});

test("speech summarizes proposals without reading any model text", () => {
  assert.match(spokenReply("answered", {}, 2, "Incluye el caso de María Pérez."), /Preparé 2 propuestas\. ¿Quieres agregarlas\?/);
  assert.match(spokenReply("failed", {}, 2), /No pude/);
});
