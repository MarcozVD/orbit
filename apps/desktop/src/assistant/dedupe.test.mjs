/**
 * The step-5 failures QA saw on the demo (T58/H97): the same pendiente created twice with wrong
 * dates and `plan_blocks` never reached. These tests drive the real tools with a simulated model
 * that repeats the bad arithmetic, and check that the tools fix it before writing.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { runAssistant } from "./loop.ts";
import { selectTools } from "./tools.ts";

const STEP_5 = "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes";
/** Thursday 10 December 2026, as in the demo script. */
const TODAY = new Date("2026-12-10T08:00:00-05:00");
/** Saturday 12 December 2026: the day QA ran the demo (T66). */
const SATURDAY = new Date("2026-12-12T08:00:00-05:00");

function toolCall(id, name, args) {
  return { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
}

function makeProvider(turns) {
  let index = 0;
  return {
    async chat() {
      const turn = turns[Math.min(index, turns.length - 1)];
      index += 1;
      return turn;
    },
  };
}

function makeApi(created) {
  return {
    async listProjects() {
      return [{ id: "project:calculo", name: "Cálculo II", space_id: "space:entregas" }];
    },
    async listSpaces() {
      return [{ id: "space:entregas", name: "Entregas" }];
    },
    async listItems() {
      return created.map((payload, index) => ({ id: `item:${index + 1}`, ...payload }));
    },
    async createItem(payload) {
      created.push(payload);
      return {
        id: `item:${created.length}`,
        title: payload.title,
        space_id: payload.space_id,
        due_date: payload.due_date ?? null,
        project_id: payload.project_id ?? null,
        starts_at: payload.starts_at ?? null,
        ends_at: payload.ends_at ?? null,
        kind: payload.kind,
      };
    },
    async updateItem(id, patch) {
      return { id, title: "x", due_date: patch.due_date ?? null, project_id: null };
    },
  };
}

test("the same pendiente asked twice is created once with the weekday's date", async () => {
  const created = [];
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c1", "create_item", {
          title: "Parcial de cálculo",
          space_id: "space:entregas",
          due_date: "2026-12-13",
        }),
      ],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c2", "create_item", {
          title: "Parcial de cálculo",
          space_id: "space:entregas",
          due_date: "2026-12-16",
        }),
      ],
    },
    { role: "assistant", content: "Listo: dejé el parcial para el viernes." },
  ]);

  const result = await runAssistant({
    prompt: STEP_5,
    provider,
    api: makeApi(created),
    tools: selectTools({ profileKind: "student", hasSpaces: true, prompt: STEP_5 }),
    spaces: [{ id: "space:entregas", name: "Entregas" }],
    now: () => TODAY,
  });

  assert.equal(created.length, 1, "the duplicate must not reach the API");
  assert.equal(created[0].due_date, "2026-12-11", "viernes, not Sunday");
  assert.equal(result.artifacts.itemId, "item:1");
});

test("a deadline that comes from the engine keeps its legal date", async () => {
  // P2 on PR #57: snapping must only touch the model's own arithmetic. «el viernes» sits three
  // days from the engine's Monday, so the old code silently moved a legal term.
  const created = [];
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [toolCall("d1", "compute_deadline", { rule_id: "reposicion", start_date: "2026-12-11" })],
    },
    {
      role: "assistant",
      content: null,
      tool_calls: [toolCall("c1", "create_item", { title: "Reposición contra el auto", space_id: "space:procesos" })],
    },
    { role: "assistant", content: "Listo: el término vence el 14." },
  ]);
  const api = {
    ...makeApi(created),
    async calculateDeadline() {
      return {
        due_date: "2026-12-14",
        explanation_es: "3 días hábiles desde el 11 de diciembre; vence el 14.",
        rule: { id: "reposicion", name: "Recurso de reposición", norm: "art. 318 CGP" },
        counted_days: [],
        excluded_days: [],
      };
    },
  };

  await runAssistant({
    prompt: "me notificaron por estado el viernes un auto en el Proceso Pérez",
    provider,
    api,
    tools: selectTools({ profileKind: "lawyer", ruleIds: ["reposicion"], hasSpaces: true, prompt: "me notificaron por estado el viernes un auto en el Proceso Pérez" }),
    spaces: [{ id: "space:procesos", name: "Procesos" }],
    now: () => TODAY,
  });

  // The term item keeps the engine's date; the notice the app schedules is a separate item (T66).
  const items = created.filter((payload) => payload.kind !== "reminder");
  assert.equal(items.length, 1);
  assert.equal(items[0].due_date, "2026-12-14", "the engine's date wins over the weekday wording");
});

test("plan_blocks snaps the two dates and creates them once", async () => {
  const created = [];
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("p1", "plan_blocks", {
          commitments: [
            { title: "Parcial de cálculo", due_date: "2026-12-13", hours: 1 },
            { title: "Entrega del proyecto de software", due_date: "2026-12-16", hours: 1 },
          ],
        }),
      ],
    },
    { role: "assistant", content: "Listo: armé el plan de la semana." },
  ]);

  await runAssistant({
    prompt: STEP_5,
    provider,
    api: makeApi(created),
    tools: selectTools({ profileKind: "student", hasSpaces: true, prompt: STEP_5 }),
    spaces: [{ id: "space:entregas", name: "Entregas" }],
    now: () => TODAY,
  });

  const deadlines = created.filter((item) => item.kind === "deadline");
  assert.deepEqual(
    deadlines.map((item) => [item.title, item.due_date]),
    [
      ["Parcial de cálculo", "2026-12-11"],
      ["Entrega del proyecto de software", "2026-12-14"],
    ],
  );
});

test("on a Saturday the plan lands on the Monday the person said, not the model's Saturday", async () => {
  // QA on 2026-12-12 (a Saturday): «el lunes» reached plan_blocks as 2026-12-19, another Saturday.
  const created = [];
  const provider = makeProvider([
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("p1", "plan_blocks", {
          commitments: [
            { title: "Parcial de cálculo", due_date: "2026-12-18", hours: 1 },
            { title: "Entrega del proyecto de software", due_date: "2026-12-19", hours: 1 },
          ],
        }),
      ],
    },
    { role: "assistant", content: "Listo: armé el plan de la semana." },
  ]);

  await runAssistant({
    prompt: STEP_5,
    provider,
    api: makeApi(created),
    tools: selectTools({ profileKind: "student", hasSpaces: true, prompt: STEP_5 }),
    spaces: [{ id: "space:entregas", name: "Entregas" }],
    now: () => SATURDAY,
  });

  const deadlines = created.filter((item) => item.kind === "deadline");
  assert.deepEqual(
    deadlines.map((item) => [item.title, item.due_date]),
    [
      ["Parcial de cálculo", "2026-12-18"],
      ["Entrega del proyecto de software", "2026-12-14"],
    ],
  );
});
