/**
 * The two phrases of the demo script, end to end, with a simulated model (T47).
 *
 * QA found that on `main` both phrases stop after `find_project` (step 3) or ask for the space
 * (step 5). The fix is the system prompt plus the tool selection; these tests pin the contract:
 * given a model that follows the prompt, the chain must finish with the tools the phrase needs,
 * and the person must never have to answer a question.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { runAssistant } from "./loop.ts";
import { lastNavigation } from "./navigation.ts";
import { selectTools } from "./tools.ts";

/** Exactly the sentence of `.team/DEMO.md` step 3. */
const STEP_3 = "me notificaron por estado un auto en el proceso Pérez";
/** Exactly the sentence of `.team/DEMO.md` step 5. */
const STEP_5 = "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes";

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

function names(tools) {
  return tools.map((tool) => tool.name);
}

test("step 3 offers the whole lawyer chain without asking", () => {
  const offered = names(
    selectTools({
      profileKind: "lawyer",
      ruleIds: ["co.cgp.318.reposicion"],
      hasSpaces: true,
      prompt: STEP_3,
    }),
  );
  for (const needed of [
    "find_project",
    "create_item",
    "compute_deadline",
    "schedule_block",
    "schedule_reminder",
    "navigate",
  ]) {
    assert.ok(offered.includes(needed), `step 3 must offer ${needed}`);
  }
  // The spaces travel in the system prompt, so asking for them would be a wasted round-trip.
  assert.equal(offered.includes("list_spaces"), false);
});

test("compute_deadline names the rule ids the profile really has", () => {
  // T47: the calendar knows `reposicion`, not `co.cgp.318.reposicion`. A wrong id answers 422 and
  // a real model retries it until the step cap, so the ids must be in the tool it reads.
  const rules = ["reposicion", "apelacion-auto", "ejecutoria"];
  const tool = selectTools({ profileKind: "lawyer", ruleIds: rules, hasSpaces: true, prompt: STEP_3 })
    .find((candidate) => candidate.name === "compute_deadline");
  assert.ok(tool, "the lawyer chain offers compute_deadline");
  assert.match(tool.description, /reposicion/);
  assert.match(tool.parameters.properties.rule_id.description, /apelacion-auto/);
  assert.doesNotMatch(tool.description, /co\.cgp\.\d+\./, "no invented ids");
  // Without rule ids the tool carries no list, even when the words point at a deadline.
  const bare = selectTools({ hasSpaces: true, prompt: STEP_3 }).find(
    (candidate) => candidate.name === "compute_deadline",
  );
  assert.ok(bare, "the words still offer the calculator");
  assert.doesNotMatch(bare.description, /Reglas del perfil/);
});

test("step 5 offers the planner so the two dates need one call", () => {
  const offered = names(selectTools({ profileKind: "student", hasSpaces: true, prompt: STEP_5 }));
  assert.ok(offered.includes("plan_blocks"), "step 5 must offer plan_blocks");
  assert.ok(offered.includes("create_item"));
});

test("step 3 runs item, deadline, block and reminder with no question", async () => {
  const created = [];
  const deadlines = [];
  const api = {
    async listProjects() {
      return [{ id: "project:perez", name: "Proceso Pérez Demo", space_id: "space:procesos" }];
    },
    async listSpaces() {
      return [{ id: "space:procesos", name: "Procesos" }];
    },
    async listItems() {
      return [];
    },
    async createItem(payload) {
      created.push(payload);
      return { id: `item:${created.length}`, title: payload.title, due_date: payload.due_date ?? null, project_id: payload.project_id };
    },
    async updateItem(id, patch) {
      return { id, title: "x", due_date: patch.due_date ?? null, project_id: null };
    },
    async calculateDeadline(request) {
      deadlines.push(request);
      return {
        due_date: "2026-12-15",
        explanation_es: "3 días hábiles (art. 318 CGP) desde el 2026-12-10; vence el 2026-12-15.",
        rule: { id: "co.cgp.318.reposicion", name: "Recurso de reposición", norm: "art. 318 CGP" },
        counted_days: [],
        excluded_days: [],
      };
    },
    async calculateItemDeadline(itemId, request) {
      deadlines.push({ itemId, ...request });
      return {
        result: {
          due_date: "2026-12-15",
          explanation_es: "3 días hábiles (art. 318 CGP).",
          rule: { id: "co.cgp.318.reposicion", name: "Recurso de reposición", norm: "art. 318 CGP" },
          counted_days: [],
          excluded_days: [],
        },
        calculation: { id: "calc-1", item_id: itemId },
      };
    },
  };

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
          start_date: "2026-12-10",
          rule_id: "co.cgp.318.reposicion",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c4", "schedule_block", {
          starts_at: "2026-12-14T09:00:00-05:00",
          ends_at: "2026-12-14T10:00:00-05:00",
          title: "Preparar el recurso",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c5", "schedule_reminder", {
          title: "Vence el recurso de reposición",
          at: "2026-12-15T08:00:00-05:00",
        }),
      ],
    },
    { role: "assistant", content: "Listo: creé el recurso, calculé el vencimiento y lo dejé agendado." },
  ]);

  const result = await runAssistant({
    prompt: STEP_3,
    provider,
    api,
    tools: selectTools({
      profileKind: "lawyer",
      ruleIds: ["co.cgp.318.reposicion"],
      hasSpaces: true,
      prompt: STEP_3,
    }),
    spaces: [{ id: "space:procesos", name: "Procesos" }],
    now: () => TODAY,
  });

  const order = result.steps
    .filter((step) => step.tool)
    .map((step) => step.tool);
  assert.deepEqual(order, [
    "find_project",
    "create_item",
    "compute_deadline",
    "schedule_block",
    "schedule_reminder",
  ]);
  assert.equal(result.steps.every((step) => step.status === "ok"), true, "no rejected step");
  // CGP art. 318 for a notification that arrived today, not a made-up term.
  assert.equal(deadlines[0].rule_id, "co.cgp.318.reposicion");
  assert.equal(deadlines[0].start_date, "2026-12-10");
  assert.equal(created.filter((item) => item.kind === "reminder").length, 1);
  assert.match(result.answer, /Listo/);
});

test("step 5 turns the two dates into one plan with no space question", async () => {
  const items = [];
  let planCalls = 0;
  const api = {
    async listItems() {
      return items.map((item) => ({ ...item }));
    },
    async listSpaces() {
      return [
        { id: "space:materias", name: "Materias" },
        { id: "space:entregas", name: "Entregas" },
      ];
    },
    async listProjects() {
      return [{ id: "project:software", name: "Software" }];
    },
    async createItem(payload) {
      const item = {
        id: `item:${items.length + 1}`,
        title: payload.title,
        kind: payload.kind,
        status: payload.status,
        starts_at: payload.starts_at,
        ends_at: payload.ends_at,
        due_date: payload.due_date,
      };
      items.push(item);
      return item;
    },
  };

  // The model must resolve "el viernes" to 2026-12-11 and "el lunes" to 2026-12-14.
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "plan_blocks", {
          commitments: [
            { title: "Parcial de cálculo", due_date: "2026-12-11", hours: 3, space_id: "space:entregas" },
            {
              title: "Entrega del proyecto de software",
              due_date: "2026-12-14",
              hours: 3,
              space_id: "space:entregas",
            },
          ],
        }),
      ],
    },
    { role: "assistant", content: "Listo: armé el plan de la semana para el parcial y la entrega." },
  ]);

  const result = await runAssistant({
    prompt: STEP_5,
    provider,
    api,
    tools: selectTools({ profileKind: "student", hasSpaces: true, prompt: STEP_5 }),
    spaces: [
      { id: "space:materias", name: "Materias" },
      { id: "space:entregas", name: "Entregas" },
    ],
    now: () => new Date("2026-12-09T09:00:00-05:00"),
    onStep(step) {
      if (step.tool === "plan_blocks") planCalls += 1;
    },
  });

  assert.equal(planCalls, 1, "one plan call, not one per date");
  assert.equal(result.steps.filter((step) => step.tool === "compute_deadline").length, 0);
  const deadlines = items.filter((item) => item.kind === "deadline");
  assert.equal(deadlines.length, 2);
  assert.equal(items.filter((item) => item.kind === "time_block").length > 0, true);
  assert.equal(lastNavigation().section, "calendar");
  assert.match(result.answer, /Listo/);
});
