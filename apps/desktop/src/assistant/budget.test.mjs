/**
 * Token budget of the demo (T37): Groq's free plan allows 8 000 tokens per minute and the video
 * runs step 3 and step 5 back to back. These tests run the real loop with a fake model and a fake
 * API (no network) and measure every request the app would send.
 *
 * The brief asks for a test that fails when the prompt of one step-3 turn grows past a fixed cap;
 * `MAX_STEP3_TURN_TOKENS` is that cap, and `MAX_STEP3_RUN_TOKENS` guards the whole chain.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { runAssistant } from "./loop.ts";
import { selectTools, toolDefinitions } from "./tools.ts";
import {
  estimateTokens,
  MAX_STEP3_RUN_TOKENS,
  MAX_STEP3_TURN_TOKENS,
  requestTokens,
} from "./budget.ts";
import { buildSystemPrompt } from "./prompts.ts";

const TODAY = new Date("2026-12-10T08:00:00-05:00");
const SPACES = [
  { id: "space:procesos", name: "Procesos" },
  { id: "space:clientes", name: "Poderdantes" },
  { id: "space:audiencias", name: "Audiencias" },
];
const STEP3_PROMPT = "me notificaron por estado un auto en el proceso Pérez, tengo tres días";
const STEP5_PROMPT =
  "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes";

function toolCall(id, name, args) {
  return { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
}

/** A model that replays scripted turns and snapshots each request before the loop mutates it. */
function makeProvider(turns) {
  let index = 0;
  return {
    calls: [],
    async chat(input) {
      this.calls.push(structuredClone({ messages: input.messages, tools: input.tools }));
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
      "3 días hábiles desde el 2026-12-07 (art. 318 CGP). Vence el 2026-12-10. Se excluyen: 2026-12-08 (Día de la Inmaculada Concepción).",
    rule: { id: "co.cgp.318.reposicion", name: "Recurso de reposición", norm: "art. 318 CGP" },
    counted_days: ["2026-12-07", "2026-12-09", "2026-12-10"],
    excluded_days: [{ date: "2026-12-08", reason: "holiday", label: "Inmaculada Concepción" }],
  };
}

function makeApi() {
  return {
    async listProjects() {
      return [{ id: "project:perez", name: "Proceso Pérez Demo", space_id: "space:procesos" }];
    },
    async createItem(payload) {
      return {
        id: payload.kind === "time_block" ? "item:block-1" : "item:1",
        title: payload.title,
        due_date: payload.due_date,
        project_id: payload.project_id,
        starts_at: payload.starts_at,
        ends_at: payload.ends_at,
      };
    },
    async updateItem(_id, patch) {
      return { id: "item:1", title: "x", due_date: patch.due_date ?? null, project_id: null };
    },
    async calculateDeadline() {
      return deadlineResult();
    },
    async calculateItemDeadline(itemId) {
      return { result: deadlineResult(), calculation: { id: "calc-1", item_id: itemId } };
    },
    async listItems() {
      return [
        {
          id: "item:cls1",
          title: "Clase — Cálculo II",
          kind: "event",
          status: "todo",
          starts_at: "2026-12-11T08:00:00-05:00",
          ends_at: "2026-12-11T10:00:00-05:00",
        },
        {
          id: "item:cls2",
          title: "Laboratorio — Ingeniería de Software",
          kind: "event",
          status: "todo",
          starts_at: "2026-12-11T14:00:00-05:00",
          ends_at: "2026-12-11T16:00:00-05:00",
        },
      ];
    },
    async listSpaces() {
      return SPACES;
    },
  };
}

/** The step-3 chain: find → create → compute → block → reminder → final answer. */
function step3Turns() {
  return [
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
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("c5", "schedule_reminder", { title: "Preparar el recurso Pérez", in_minutes: 120 }),
      ],
    },
    { role: "assistant", content: "Listo: vencimiento, bloque y recordatorio creados." },
  ];
}

/** The step-5 chain: one plan_blocks call → final answer. */
function step5Turns() {
  return [
    {
      role: "assistant",
      content: null,
      tool_calls: [
        toolCall("d1", "plan_blocks", {
          commitments: [
            { title: "Parcial de cálculo", due_date: "2026-12-12", hours: 4 },
            { title: "Entrega del proyecto de software", due_date: "2026-12-15", hours: 3 },
          ],
          daily_max_hours: 4,
        }),
      ],
    },
    { role: "assistant", content: "Armé los bloques de estudio." },
  ];
}

test("the step-3 first turn stays under the fixed cap", async () => {
  const provider = makeProvider(step3Turns());
  const tools = selectTools({
    profileKind: "lawyer",
    ruleIds: ["co.cgp.318.reposicion"],
    hasSpaces: true,
    prompt: STEP3_PROMPT,
  });

  await runAssistant({
    prompt: STEP3_PROMPT,
    provider,
    api: makeApi(),
    tools,
    now: () => TODAY,
    spaces: SPACES,
  });

  const first = requestTokens(provider.calls[0]);
  assert.ok(
    first <= MAX_STEP3_TURN_TOKENS,
    `first step-3 turn is ${first} estimated tokens, over the ${MAX_STEP3_TURN_TOKENS} cap`,
  );
});

test("the whole step-3 chain stays under the run cap", async () => {
  const provider = makeProvider(step3Turns());
  const tools = selectTools({
    profileKind: "lawyer",
    ruleIds: ["co.cgp.318.reposicion"],
    hasSpaces: true,
    prompt: STEP3_PROMPT,
  });

  await runAssistant({
    prompt: STEP3_PROMPT,
    provider,
    api: makeApi(),
    tools,
    now: () => TODAY,
    spaces: SPACES,
  });

  const total = provider.calls.reduce((sum, call) => sum + requestTokens(call), 0);
  assert.ok(
    total <= MAX_STEP3_RUN_TOKENS,
    `the step-3 chain is ${total} nominal estimated tokens, over the ${MAX_STEP3_RUN_TOKENS} cap`,
  );
  // No regression on the chain itself: all five tools still ran.
  assert.equal(provider.calls.length, 6);
});

test("the step-5 plan turn stays under the same first-turn cap", async () => {
  const provider = makeProvider(step5Turns());
  const tools = selectTools({
    profileKind: "student",
    ruleIds: [],
    hasSpaces: true,
    prompt: STEP5_PROMPT,
  });

  await runAssistant({
    prompt: STEP5_PROMPT,
    provider,
    api: makeApi(),
    tools,
    now: () => TODAY,
    spaces: SPACES,
  });

  const first = requestTokens(provider.calls[0]);
  assert.ok(
    first <= MAX_STEP3_TURN_TOKENS,
    `first step-5 turn is ${first} estimated tokens, over the ${MAX_STEP3_TURN_TOKENS} cap`,
  );
});

test("the lawyer's prompt only carries the deadline tools", async () => {
  const names = selectTools({
    profileKind: "lawyer",
    ruleIds: ["co.cgp.318.reposicion"],
    hasSpaces: true,
    prompt: STEP3_PROMPT,
  }).map((tool) => tool.name);

  for (const needed of [
    "find_project",
    "create_item",
    "compute_deadline",
    "schedule_block",
    "schedule_reminder",
    "navigate",
  ]) {
    assert.ok(names.includes(needed), `${needed} must be offered for the step-3 chain`);
  }
  assert.equal(names.includes("plan_blocks"), false, "the planner is not needed for one deadline");
  assert.equal(names.includes("list_today"), false, "nothing in the prompt asks about today");
  assert.equal(names.includes("list_spaces"), false, "the spaces already travel in the system prompt");
});

test("the student's prompt only carries the planner and the generic tools", async () => {
  const names = selectTools({
    profileKind: "student",
    ruleIds: [],
    hasSpaces: true,
    prompt: STEP5_PROMPT,
  }).map((tool) => tool.name);

  assert.ok(names.includes("plan_blocks"));
  assert.equal(names.includes("compute_deadline"), false);
  assert.equal(names.includes("find_project"), false);
  assert.equal(names.includes("schedule_block"), false);
});

test("list_spaces is only offered when the spaces are unknown", () => {
  const names = selectTools({ hasSpaces: false, prompt: "crea una tarea" }).map((tool) => tool.name);
  assert.ok(names.includes("list_spaces"));
});

test("run_workflow is only offered when the profile has saved workflows", () => {
  const without = selectTools({ hasWorkflows: false }).map((tool) => tool.name);
  const withOne = selectTools({ hasWorkflows: true }).map((tool) => tool.name);
  assert.equal(without.includes("run_workflow"), false);
  assert.ok(withOne.includes("run_workflow"));
});

test("the system prompt puts the static instructions before the changing date", () => {
  // Groq's prompt cache matches an exact prefix; a timestamp at the top breaks it, so the date
  // must come last (console.groq.com/docs/prompt-caching).
  const prompt = buildSystemPrompt({ today: "2026-12-10", now: "08:00", spaces: SPACES });
  assert.ok(prompt.indexOf("Asistente de Orbit") < prompt.indexOf("Hoy:"));
});

test("the token estimator counts something for any text and grows with it", () => {
  assert.equal(estimateTokens(""), 0);
  assert.ok(estimateTokens("hola") >= 1);
  assert.ok(estimateTokens("hola mundo") >= estimateTokens("hola"));
});

test("the selected tool definitions match what the loop sends", () => {
  const tools = selectTools({
    profileKind: "lawyer",
    ruleIds: ["x"],
    hasSpaces: true,
    prompt: STEP3_PROMPT,
  });
  assert.deepEqual(
    toolDefinitions(tools).map((definition) => definition.function.name),
    tools.map((tool) => tool.name),
  );
});
