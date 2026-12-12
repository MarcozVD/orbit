/**
 * Workflows (T24): schema and tool validation, variable templates, per-profile storage, the
 * planner (with a fake model), learning from a chain and running it against a fake API.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";

import { ASSISTANT_TOOLS, findTool } from "../tools.ts";
import { runWorkflowArgs } from "../schemas.ts";
import { runAssistant } from "../loop.ts";
import { executeWorkflow } from "./execute.ts";
import {
  chainSignature,
  clearChainAttempt,
  draftFromChain,
  recordChainAttempt,
  successfulChain,
} from "./learn.ts";
import {
  fillVariables,
  missingVariables,
  parseDraft,
  savedSteps,
  toWorkflow,
  variablesIn,
} from "./model.ts";
import { createIntent, parseJsonObject, planWorkflow } from "./plan.ts";
import { createWorkflowStore, workflowsKey } from "./store.ts";

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
}

const draft = () => ({
  name: "Auto notificado",
  trigger: "cuando me notifiquen un auto",
  steps: [
    { tool: "find_project", args: { query: "{{proceso}}" } },
    {
      tool: "create_item",
      args: { title: "{{titulo}}", space_id: "space:procesos", kind: "deadline", due_date: "{{fecha}}" },
    },
    { tool: "compute_deadline", args: { start_date: "{{fecha}}", rule_id: "co.cgp.318.reposicion" } },
    {
      tool: "schedule_block",
      args: { starts_at: "{{fecha}}T09:00:00-05:00", ends_at: "{{fecha}}T10:00:00-05:00" },
    },
    { tool: "schedule_reminder", args: { title: "{{titulo}}", in_minutes: 60 } },
  ],
});

function makeApi() {
  const calls = { createItem: [], deadline: [], block: [], reminder: [], projects: 0 };
  return {
    calls,
    async listProjects() {
      calls.projects += 1;
      return [{ id: "project:perez", name: "Proceso Pérez", space_id: "space:procesos" }];
    },
    async createItem(payload) {
      calls.createItem.push(payload);
      if (payload.kind === "time_block") calls.block.push(payload);
      if (payload.kind === "reminder") calls.reminder.push(payload);
      return { id: `item:${calls.createItem.length}`, title: payload.title, due_date: payload.due_date };
    },
    async updateItem(id, patch) {
      return { id, title: "x", due_date: patch.due_date ?? null };
    },
    async calculateDeadline(request) {
      calls.deadline.push(request);
      return {
        due_date: "2026-12-10",
        explanation_es: "3 días hábiles",
        rule: { id: "r", name: "n", norm: "art. 318 CGP" },
        counted_days: [],
        excluded_days: [],
      };
    },
    async listItems() {
      return [];
    },
  };
}

test("the draft schema rejects unknown tools and wrong arguments", () => {
  assert.throws(() => parseDraft({ ...draft(), steps: [{ tool: "drop_database", args: {} }] }, ASSISTANT_TOOLS));
  assert.throws(() =>
    parseDraft({ ...draft(), steps: [{ tool: "create_item", args: { title: "x" } }] }, ASSISTANT_TOOLS),
  );
  assert.throws(() => parseDraft({ ...draft(), steps: [] }, ASSISTANT_TOOLS));
  assert.ok(parseDraft(draft(), ASSISTANT_TOOLS));
});

test("variables only stand for text: numbers cannot be templated", () => {
  const steps = [{ tool: "schedule_reminder", args: { title: "{{titulo}}", in_minutes: "{{minutos}}" } }];
  assert.throws(() => parseDraft({ ...draft(), steps }, ASSISTANT_TOOLS));
});

test("variables are found, filled recursively and reported when missing", () => {
  const steps = draft().steps;
  assert.deepEqual(variablesIn(steps), ["proceso", "titulo", "fecha"]);
  const filled = fillVariables(steps[3].args, { fecha: "2026-12-10" });
  assert.equal(filled.starts_at, "2026-12-10T09:00:00-05:00");
  assert.deepEqual(missingVariables(steps, { fecha: "2026-12-10" }), ["proceso", "titulo"]);
});

test("workflows persist per profile and count runs and savings", () => {
  const storage = new MemoryStorage();
  const store = createWorkflowStore(storage, "profile:lawyer");
  const workflow = toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1");
  store.save(workflow);
  assert.equal(store.list().length, 1);
  assert.equal(workflowsKey("profile:lawyer"), "orbit.workflows.profile:lawyer");
  assert.equal(store.incrementRuns("w1")?.runs, 1);
  assert.equal(savedSteps(store.find("w1")), workflow.steps.length);
  store.remove("w1");
  assert.deepEqual(store.list(), []);

  // Invalid entries are dropped instead of breaking the module.
  storage.setItem("orbit.workflows.other", JSON.stringify([{ id: "bad" }]));
  assert.deepEqual(createWorkflowStore(storage, "other").list(), []);
});

test("the create command is recognised in its usual forms", () => {
  assert.equal(createIntent("crea un flujo: cuando me notifiquen un auto"), "cuando me notifiquen un auto");
  assert.equal(createIntent("/flujo cierra el día"), "cierra el día");
  assert.equal(createIntent("hola"), null);
  assert.equal(createIntent("me notificaron un auto"), null);
});

test("the planner validates the model's JSON against the tool registry", async () => {
  const provider = {
    async chat() {
      return { role: "assistant", content: "```json\n" + JSON.stringify(draft()) + "\n```" };
    },
  };
  const planned = await planWorkflow(provider, "cuando me notifiquen un auto", ASSISTANT_TOOLS);
  assert.equal(planned.steps.length, 5);
  assert.deepEqual(parseJsonObject('{"a":1}'), { a: 1 });
  assert.throws(() => parseJsonObject("sin json"));
});

test("learning turns dates and titles into variables and keeps the chain signature", () => {
  const steps = [
    { id: "s1", tool: "create_item", label: "Crear", input: { title: "Recurso de reposición", space_id: "space:procesos" }, result: {}, status: "ok" },
    { id: "s2", tool: "compute_deadline", label: "Calcular", input: { start_date: "2026-12-07", rule_id: "co.cgp.318.reposicion" }, result: {}, status: "ok" },
    { id: "s3", tool: "schedule_block", label: "Bloque", input: { starts_at: "2026-12-10T09:00:00-05:00", ends_at: "2026-12-10T10:00:00-05:00" }, result: {}, status: "ok" },
  ];
  assert.deepEqual(successfulChain(steps), ["create_item", "compute_deadline", "schedule_block"]);
  assert.equal(chainSignature(steps), "create_item>compute_deadline>schedule_block");
  const learned = draftFromChain(steps, "me notificaron un auto", ASSISTANT_TOOLS);
  assert.equal(learned.name, "Recurso de reposición");
  assert.equal(learned.steps[0].args.title, "{{titulo}}");
  assert.equal(learned.steps[0].args.space_id, "{{space_id}}");
  assert.equal(learned.steps[1].args.start_date, "{{fecha}}");
  assert.equal(learned.steps[2].args.starts_at, "{{fecha}}T09:00:00-05:00");

  const storage = new MemoryStorage();
  const signature = chainSignature(steps);
  assert.equal(recordChainAttempt(storage, "p", signature), 1);
  assert.equal(recordChainAttempt(storage, "p", signature), 2);
  clearChainAttempt(storage, "p", signature);
  assert.equal(recordChainAttempt(storage, "p", signature), 1);
});

test("learning never keeps sensitive literals in the steps", () => {
  const steps = [
    {
      id: "s1",
      tool: "create_item",
      label: "Crear",
      input: {
        title: "Recurso de reposición",
        space_id: "space:procesos",
        description: "Cliente Pérez: diagnóstico reservado",
        tags: ["Pérez"],
      },
      result: {},
      status: "ok",
    },
    { id: "s2", tool: "list_today", label: "Listo", input: {}, result: {}, status: "ok" },
  ];
  const learned = draftFromChain(steps, "auto", ASSISTANT_TOOLS);
  const create = learned.steps.find((step) => step.tool === "create_item");
  assert.equal(create.args.description, "{{description}}");
  assert.equal(create.args.space_id, "{{space_id}}");
  assert.ok(!JSON.stringify(learned).includes("Pérez"), "no client names are stored");
});

test("executing a workflow validates and runs each step in order", async () => {
  const api = makeApi();
  const workflow = toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1");
  const missing = await executeWorkflow(workflow, { fecha: "2026-12-10" }, { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00"), confirmed: true }, ASSISTANT_TOOLS);
  assert.equal(missing.ok, false);
  assert.match(missing.error, /Faltan datos: \{\{proceso\}\}/);

  const started = [];
  const run = await executeWorkflow(
    workflow,
    { proceso: "perez", titulo: "Recurso de reposición", fecha: "2026-12-10" },
    { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00"), confirmed: true },
    ASSISTANT_TOOLS,
    (index) => started.push(index),
  );
  assert.equal(run.ok, true);
  assert.deepEqual(started, [0, 1, 2, 3, 4]);
  assert.deepEqual(run.steps.map((step) => step.tool), [
    "find_project",
    "create_item",
    "compute_deadline",
    "schedule_block",
    "schedule_reminder",
  ]);
  assert.equal(api.calls.createItem[0].title, "Recurso de reposición");
  assert.equal(api.calls.deadline[0].start_date, "2026-12-10");
  assert.equal(api.calls.deadline[0].rule_id, "co.cgp.318.reposicion");
  assert.equal("amount" in api.calls.deadline[0], false, "D40/H70: the rule supplies amount/unit");
  assert.equal("unit" in api.calls.deadline[0], false);
});

test("invented variable names are normalized and ids come from the earlier steps", async () => {
  const raw = {
    name: "Auto",
    trigger: "cuando me notifiquen un auto",
    steps: [
      { tool: "find_project", args: { query: "{{proceso}}" } },
      {
        tool: "create_item",
        args: { title: "{{title}}", space_id: "{{space_id}}", project_id: "{{project_id}}", due_date: "{{deadline}}" },
      },
    ],
  };
  const parsed = parseDraft(raw, ASSISTANT_TOOLS);
  assert.equal(parsed.steps[1].args.title, "{{titulo}}");
  assert.equal(parsed.steps[1].args.due_date, "{{fecha}}");
  assert.deepEqual(variablesIn(parsed.steps), ["proceso", "titulo", "space_id", "project_id", "fecha"]);

  const api = makeApi();
  const run = await executeWorkflow(
    toWorkflow(parsed, "escrito", "w2"),
    { proceso: "perez", titulo: "Recurso", fecha: "2026-12-10" },
    { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00"), confirmed: true },
    ASSISTANT_TOOLS,
  );
  assert.equal(run.ok, true);
  assert.equal(api.calls.createItem[0].space_id, "space:procesos");
  assert.equal(api.calls.createItem[0].project_id, "project:perez");
});

test("a new mutating tool is blocked without the click, even if no list knows it", async () => {
  let runs = 0;
  const writer = {
    name: "write_magic",
    label: "Escribe algo",
    description: "Herramienta de prueba que escribe.",
    parameters: {},
    schema: z.object({}),
    mutates: true,
    async run() {
      runs += 1;
      return { written: true };
    },
  };
  const workflow = {
    id: "w-magic",
    name: "Magia",
    trigger: "escribe magia",
    steps: [{ tool: "write_magic", args: {} }],
    createdFrom: "escrito",
    runs: 0,
  };
  const api = makeApi();
  const context = { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00") };
  const tools = [...ASSISTANT_TOOLS, writer];

  const blocked = await executeWorkflow(workflow, {}, context, tools);
  assert.equal(blocked.ok, false);
  assert.match(blocked.error, /Ejecutar/);
  assert.equal(runs, 0, "a mutating tool declared by itself is still blocked");

  const allowed = await executeWorkflow(workflow, {}, { ...context, confirmed: true }, tools);
  assert.equal(allowed.ok, true);
  assert.equal(runs, 1);
});

test("a tool that forgets to declare mutates is blocked (fail closed)", async () => {
  let runs = 0;
  const unmarked = {
    name: "write_unmarked",
    label: "Escribe sin marca",
    description: "Herramienta de prueba sin la bandera mutates, como la vería un llamador en JS.",
    parameters: {},
    schema: z.object({}),
    async run() {
      runs += 1;
      return { written: true };
    },
  };
  const workflow = {
    id: "w-unmarked",
    name: "Sin marca",
    trigger: "escribe sin marca",
    steps: [{ tool: "write_unmarked", args: {} }],
    createdFrom: "escrito",
    runs: 0,
  };
  const api = makeApi();
  const context = { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00") };
  const tools = [...ASSISTANT_TOOLS, unmarked];

  const blocked = await executeWorkflow(workflow, {}, context, tools);
  assert.equal(blocked.ok, false);
  assert.match(blocked.error, /Ejecutar/);
  assert.equal(runs, 0, "an undeclared tool must not run without the click");

  const allowed = await executeWorkflow(workflow, {}, { ...context, confirmed: true }, tools);
  assert.equal(allowed.ok, true);
  assert.equal(runs, 1);
});

test("saving a workflow reports storage failures without replacing the previous version", () => {
  const storage = new MemoryStorage();
  const store = createWorkflowStore(storage, "p");
  const workflow = toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1");
  store.save(workflow);
  storage.setItem = () => { throw new Error("QuotaExceededError"); };
  assert.throws(() => store.save({ ...workflow, name: "Otro nombre" }), /No se pudo guardar/);
  assert.equal(store.find(workflow.id).name, workflow.name);
  assert.equal(store.remove(workflow.id), false);
});

test("run_workflow only proposes and never executes", async () => {
  const storage = new MemoryStorage();
  const store = createWorkflowStore(storage, "p");
  const workflow = toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1");
  store.save(workflow);
  const tool = findTool("run_workflow");
  const api = makeApi();
  const context = { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00"), workflows: store };

  const preview = await tool.run(
    { workflow_id: "w1", variables: { proceso: "perez", titulo: "Recurso", fecha: "2026-12-10" } },
    context,
  );
  assert.equal(preview.requires_confirmation, true);
  const byName = await tool.run(
    { workflow_id: "Auto notificado", variables: { proceso: "perez", titulo: "Recurso", fecha: "2026-12-10" } },
    context,
  );
  assert.equal(byName.requires_confirmation, true, "the model may send the name instead of the id");
  assert.equal(api.calls.createItem.length, 0, "the tool never executes");
  assert.equal(store.find("w1").runs, 0);

  // The model cannot even ask for execution: there is no confirm field in the schema.
  assert.equal(runWorkflowArgs.safeParse({ workflow_id: "w1", confirm: true }).success, false);
});

test("executeWorkflow refuses to mutate without the app's confirmation", async () => {
  const api = makeApi();
  const workflow = toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1");
  const variables = { proceso: "perez", titulo: "Recurso", fecha: "2026-12-10" };
  const context = { api, artifacts: {}, now: () => new Date("2026-12-10T08:00:00-05:00") };

  const blocked = await executeWorkflow(workflow, variables, context, ASSISTANT_TOOLS);
  assert.equal(blocked.ok, false);
  assert.match(blocked.error, /Ejecutar/);
  assert.equal(api.calls.createItem.length, 0, "nothing is created without the click");

  const allowed = await executeWorkflow(workflow, variables, { ...context, confirmed: true }, ASSISTANT_TOOLS);
  assert.equal(allowed.ok, true);
  assert.ok(api.calls.createItem.length > 0);
});

test("the loop turns run_workflow into a proposal without touching data", async () => {
  const storage = new MemoryStorage();
  const store = createWorkflowStore(storage, "p");
  store.save(toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1"));
  const api = makeApi();
  const proposals = [];
  const provider = {
    turns: [
      { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "run_workflow", arguments: JSON.stringify({ workflow_id: "w1", variables: { proceso: "perez", titulo: "Recurso", fecha: "2026-12-10" } }) } }] },
      { role: "assistant", content: "Preparé el flujo." },
    ],
    async chat() {
      return this.turns.shift();
    },
  };
  const result = await runAssistant({
    prompt: "ejecuta el flujo",
    provider,
    api,
    workflowStore: store,
    now: () => new Date("2026-12-10T08:00:00-05:00"),
    onWorkflowProposal: (proposal) => proposals.push(proposal),
  });
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].workflow.id, "w1");
  assert.equal(api.calls.createItem.length, 0, "the proposal does not run steps");
  assert.ok(!result.steps.some((step) => step.tool === "create_item"));
});

test("a model that sends confirm:true is rejected before the tool runs", async () => {
  const storage = new MemoryStorage();
  const store = createWorkflowStore(storage, "p");
  store.save(toWorkflow(parseDraft(draft(), ASSISTANT_TOOLS), "escrito", "w1"));
  const api = makeApi();
  const provider = {
    turns: [
      { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "run_workflow", arguments: JSON.stringify({ workflow_id: "w1", confirm: true }) } }] },
      { role: "assistant", content: "No pude." },
    ],
    async chat() {
      return this.turns.shift();
    },
  };
  const result = await runAssistant({ prompt: "ejecuta", provider, api, workflowStore: store, now: () => new Date("2026-12-10T08:00:00-05:00") });
  assert.ok(result.steps.some((step) => step.tool === "run_workflow" && step.status === "error"));
  assert.equal(api.calls.createItem.length, 0);
});
