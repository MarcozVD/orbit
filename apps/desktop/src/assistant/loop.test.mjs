/**
 * The agent loop with a fake model and a fake local API: no network, no Tauri.
 *
 * Proves the step-3 chain (find → create → compute → block) runs in order, that a computed
 * deadline is attached to the item, and that invalid or unknown tool calls are rejected and
 * never executed (L4.2).
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { runAssistant } from "./loop.ts";

const TODAY = new Date("2026-12-10T08:00:00-05:00");

function toolCall(id, name, args) {
  return { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
}

function makeProvider(turns) {
  let index = 0;
  return {
    calls: [],
    async chat(input) {
      this.calls.push(input);
      const turn = turns[Math.min(index, turns.length - 1)];
      index += 1;
      return turn;
    },
  };
}

function deadlineResult() {
  return {
    due_date: "2026-12-10",
    explanation_es:
      "3 días hábiles (art. 318 CGP) desde el 2026-12-07; vence el 2026-12-10.",
    rule: { id: "co.cgp.318.reposicion", name: "Recurso de reposición", norm: "art. 318 CGP" },
    counted_days: ["2026-12-07", "2026-12-09", "2026-12-10"],
    excluded_days: [{ date: "2026-12-08", reason: "holiday", label: "Inmaculada Concepción" }],
  };
}

function makeApi() {
  const calls = {
    projects: 0,
    items: 0,
    createItem: [],
    updateItem: [],
    deadline: [],
    itemDeadline: [],
  };
  const api = {
    calls,
    async listProjects() {
      calls.projects += 1;
      return [{ id: "project:perez", name: "Proceso Pérez Demo", space_id: "space:procesos" }];
    },
    async createItem(payload) {
      calls.createItem.push(payload);
      const id = payload.kind === "time_block" ? "item:block-1" : "item:1";
      return { id, title: payload.title, due_date: payload.due_date, project_id: payload.project_id };
    },
    async updateItem(id, patch) {
      calls.updateItem.push({ id, patch });
      return { id, title: "x", due_date: patch.due_date ?? null, project_id: null };
    },
    async calculateDeadline(request) {
      calls.deadline.push(request);
      return deadlineResult();
    },
    async calculateItemDeadline(itemId, request) {
      calls.itemDeadline.push({ itemId, request });
      return { result: deadlineResult(), calculation: { id: "calc-1", item_id: itemId } };
    },
    async listItems() {
      calls.items += 1;
      return [];
    },
    async listSpaces() {
      return [{ id: "space:recordatorios", name: "Recordatorios" }];
    },
  };
  return api;
}

test("demo step 3 chain: item, calculation and block, in that order", async () => {
  const provider = makeProvider([
    { role: "assistant", content: null, tool_calls: [toolCall("c1", "find_project", { query: "perez" })] },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c2", "create_item", {
          title: "Recurso de reposición",
          space_id: "space:procesos",
          project_id: "project:perez",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c3", "compute_deadline", {
          start_date: "2026-12-07",
          rule_id: "co.cgp.318.reposicion",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c4", "schedule_block", {
          starts_at: "2026-12-10T09:00:00-05:00",
          ends_at: "2026-12-10T10:00:00-05:00",
          title: "Trabajar el recurso",
        }),
      ],
    },
    { role: "assistant", content: "Listo: dejé el recurso con su vencimiento y el bloque." },
  ]);
  const api = makeApi();

  const result = await runAssistant({
    prompt: "me notificaron un auto en el proceso Pérez, tengo tres días",
    provider,
    api,
    now: () => TODAY,
  });

  const toolOrder = result.steps.filter((step) => step.tool).map((step) => step.tool);
  assert.deepEqual(toolOrder, ["find_project", "create_item", "compute_deadline", "schedule_block"]);

  assert.equal(result.artifacts.projectId, "project:perez");
  assert.equal(result.artifacts.itemId, "item:1");
  assert.equal(result.artifacts.blockId, "item:block-1");
  assert.equal(result.artifacts.calculation.due_date, "2026-12-10");
  assert.match(result.answer, /Listo/);

  // The item existed before the calculation, so the per-item route persisted and linked it.
  assert.equal(api.calls.itemDeadline.length, 1);
  assert.equal(api.calls.itemDeadline[0].itemId, "item:1");
  assert.equal(result.artifacts.calculationId, "calc-1");
  assert.equal(api.calls.updateItem.length, 0);

  // The block inherited the space found by find_project and belongs to the same process.
  const block = api.calls.createItem.find((payload) => payload.kind === "time_block");
  assert.equal(block.space_id, "space:procesos");
  assert.equal(block.project_id, "project:perez");

  // Every tool result was fed back to the model before the next turn.
  assert.ok(provider.calls[1].messages.some((message) => message.role === "tool"));
});

test("a fallback model is announced once in the timeline", async () => {
  const provider = makeProvider([
    { role: "assistant", content: "Listo.", orbit_fallback: "openai/gpt-oss-20b" },
  ]);
  const result = await runAssistant({ prompt: "hola", provider, api: makeApi(), now: () => TODAY });

  const notices = result.steps.filter((step) => step.label === "Siguiendo con otro modelo");
  assert.equal(notices.length, 1);
  assert.match(String(notices[0].result), /gpt-oss-20b/);
});

test("invalid arguments are rejected and never executed", async () => {
  const provider = makeProvider([
    { role: "assistant", content: null, tool_calls: [toolCall("c1", "create_item", { title: "Sin espacio" })] },
    { role: "assistant", content: "No pude crearlo: falta el espacio." },
  ]);
  const api = makeApi();

  const result = await runAssistant({ prompt: "crea el recurso", provider, api, now: () => TODAY });

  assert.equal(api.calls.createItem.length, 0);
  const failed = result.steps.find((step) => step.status === "error");
  assert.ok(failed, "there is an error row in the timeline");
  assert.equal(failed.tool, "create_item");
  assert.match(result.answer, /No pude/);
});

test("an unknown tool is rejected and never executed", async () => {
  const provider = makeProvider([
    { role: "assistant", content: null, tool_calls: [toolCall("c1", "drop_database", {})] },
    { role: "assistant", content: "No puedo hacer eso." },
  ]);
  const api = makeApi();

  const result = await runAssistant({ prompt: "borra todo", provider, api, now: () => TODAY });

  assert.equal(api.calls.createItem.length, 0);
  assert.equal(api.calls.deadline.length, 0);
  const failed = result.steps.find((step) => step.status === "error");
  assert.equal(failed.tool, "drop_database");
});

test("malformed JSON arguments are rejected", async () => {
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [{ id: "c1", type: "function", function: { name: "find_project", arguments: "{" } }],
    },
    { role: "assistant", content: "No entendí los argumentos." },
  ]);
  const api = makeApi();

  const result = await runAssistant({ prompt: "busca", provider, api, now: () => TODAY });

  assert.equal(api.calls.projects, 0);
  assert.equal(result.steps.some((step) => step.status === "error"), true);
});

test("the loop stops at the step budget instead of spinning", async () => {
  const provider = makeProvider([
    { role: "assistant", content: null, tool_calls: [toolCall("c1", "list_today", {})] },
  ]);
  const api = makeApi();

  const result = await runAssistant({
    prompt: "qué tengo hoy",
    provider,
    api,
    maxSteps: 3,
    now: () => TODAY,
  });

  assert.equal(provider.calls.length, 3);
  assert.match(result.answer, /pasos/);
});

test("caps the number of tool calls in one turn", async () => {
  const many = Array.from({ length: 12 }, (_, index) => toolCall(`c${index}`, "list_today", {}));
  const provider = makeProvider([
    { role: "assistant", content: null, tool_calls: many },
    { role: "assistant", content: "Listo." },
  ]);
  const api = makeApi();

  const result = await runAssistant({
    prompt: "qué tengo hoy",
    provider,
    api,
    maxToolCallsPerTurn: 2,
    now: () => TODAY,
  });

  assert.equal(api.calls.items, 2);
  const limited = result.steps.filter((step) => step.label === "Límite de herramientas");
  assert.equal(limited.length, 10);
});

test("a computed deadline schedules the notice the model forgot, and the reply says when", async () => {
  const api = makeApi();
  const base = api.calculateDeadline;
  api.calculateDeadline = async (request) => ({ ...(await base(request)), due_date: "2026-12-15" });

  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "compute_deadline", {
          start_date: "2026-12-10",
          rule_id: "co.cgp.318.reposicion",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c2", "create_item", { title: "Recurso de reposición", space_id: "space:procesos" }),
      ],
    },
    {
      role: "assistant",
      content: "Creé el recurso, calculé el vencimiento y lo notifiqué.",
    },
  ]);

  const result = await runAssistant({
    prompt: "me notificaron un auto en el proceso Pérez",
    provider,
    api,
    now: () => TODAY,
  });

  const reminders = api.calls.createItem.filter((payload) => payload.kind === "reminder");
  assert.equal(reminders.length, 1, "the notice is really stored");
  const localTime = "2026-12-14T09:00:00";
  const zone = new Intl.DateTimeFormat("en-US", { timeZoneName: "longOffset" })
    .formatToParts(new Date(localTime))
    .find((part) => part.type === "timeZoneName").value;
  const offset = zone === "GMT" ? "+00:00" : zone.slice(3);
  assert.equal(reminders[0].starts_at, localTime + offset, "the day before at 09:00 local time");
  assert.equal(result.artifacts.reminderId, "item:1");
  assert.equal(result.steps.filter((step) => step.tool === "schedule_reminder").length, 1);
  assert.match(result.answer, /programé el aviso para el 14\/12/);
  assert.doesNotMatch(result.answer, /notifiqué/i);
});

test("without a reminder the assistant does not claim it notified", async () => {
  const api = makeApi();
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "create_item", { title: "Reunión con el cliente", space_id: "space:procesos" }),
      ],
    },
    {
      role: "assistant",
      content: "Creé «Reunión con el cliente» y lo notifiqué.",
    },
  ]);

  const result = await runAssistant({
    prompt: "crea la reunión con el cliente",
    provider,
    api,
    now: () => TODAY,
  });

  assert.equal(api.calls.createItem.filter((payload) => payload.kind === "reminder").length, 0);
  assert.doesNotMatch(result.answer, /notifiqué/i);
  assert.match(result.answer, /no programé ningún aviso/);
});

test("schedule_reminder creates a reminder item at the requested time", async () => {
  const api = makeApi();
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [toolCall("c1", "schedule_reminder", { title: "Llamar al juzgado", in_minutes: 2 })],
    },
    { role: "assistant", content: "Listo: te aviso en 2 minutos." },
  ]);

  const result = await runAssistant({
    prompt: "avísame en 2 minutos para llamar al juzgado",
    provider,
    api,
    now: () => TODAY,
  });

  const reminder = api.calls.createItem.find((payload) => payload.kind === "reminder");
  assert.ok(reminder, "the reminder is stored as an item");
  assert.equal(reminder.space_id, "space:recordatorios");
  assert.equal(reminder.source, "assistant");
  assert.equal(new Date(reminder.starts_at).getTime(), TODAY.getTime() + 2 * 60_000);
  assert.equal(result.artifacts.reminderId, "item:1");
  assert.equal(result.steps.find((step) => step.tool === "schedule_reminder").status, "ok");
});

test("schedule_reminder refuses a time in the past", async () => {
  const api = makeApi();
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "schedule_reminder", { title: "Ayer", at: "2026-12-09T09:00:00-05:00" }),
      ],
    },
    { role: "assistant", content: "Esa hora ya pasó." },
  ]);

  const result = await runAssistant({ prompt: "avísame ayer", provider, api, now: () => TODAY });

  assert.equal(api.calls.createItem.length, 0);
  assert.equal(result.steps.find((step) => step.tool === "schedule_reminder").status, "error");
});

test("compute_deadline with only a rule never invents amount or unit", async () => {
  const api = makeApi();
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "compute_deadline", {
          start_date: "2026-12-07",
          rule_id: "co.cgp.318.reposicion",
        }),
      ],
    },
    { role: "assistant", content: "Listo." },
  ]);

  await runAssistant({ prompt: "reposición notificada hoy", provider, api, now: () => TODAY });

  const request = api.calls.deadline[0];
  assert.equal("amount" in request, false, "a named rule supplies its own amount (D40)");
  assert.equal("unit" in request, false, "a named rule supplies its own unit (D40)");
  assert.equal(request.rule_id, "co.cgp.318.reposicion");
});

test("without the per-item route, a deadline computed first travels with create_item", async () => {
  const api = makeApi();
  delete api.calculateItemDeadline;

  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "compute_deadline", {
          start_date: "2026-12-07",
          rule_id: "co.cgp.318.reposicion",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c2", "create_item", {
          title: "Recurso de reposición",
          space_id: "space:procesos",
          project_id: "project:perez",
        }),
      ],
    },
    { role: "assistant", content: "Listo." },
  ]);

  const result = await runAssistant({
    prompt: "tengo tres días para el recurso",
    provider,
    api,
    now: () => TODAY,
  });

  assert.equal(api.calls.deadline.length, 1);
  const item = api.calls.createItem.find((payload) => payload.kind !== "time_block");
  assert.equal(item.due_date, "2026-12-10");
  assert.equal(result.artifacts.calculation.due_date, "2026-12-10");
});
