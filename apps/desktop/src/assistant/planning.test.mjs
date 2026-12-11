import assert from "node:assert/strict";
import { test } from "node:test";

import { allowedWindows, nextChunk, planWork } from "./planning.ts";
import { planBlocksArgs } from "./schemas.ts";
import { findTool } from "./tools.ts";
import { lastNavigation } from "./navigation.ts";

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute, 0);
const busyAt = (day, from, to) => ({ start: at(day, from).toISOString(), end: at(day, to).toISOString() });

test("places 1–2 h blocks before the deadline, around what is already booked", () => {
  const plan = planWork({
    now: at(9, 9), // Wednesday 9 Dec, 09:00.
    commitments: [{ title: "Parcial de cálculo", due_date: "2026-12-11", hours: 4 }],
    busy: [busyAt(10, 8, 12), busyAt(10, 14, 16)],
    dailyMaxMinutes: 240,
  });
  const total = plan.blocks.reduce((sum, block) => sum + block.minutes, 0);
  assert.equal(total, 240);
  assert.equal(plan.unscheduled.length, 0);
  for (const block of plan.blocks) {
    assert.ok(block.minutes >= 60 && block.minutes <= 120, "blocks stay between 1 and 2 h");
    assert.ok(block.end.getTime() <= at(11, 0).getTime(), "everything ends before the deadline day");
    assert.ok(block.start.getTime() >= at(9, 9).getTime(), "nothing in the past");
    const overlaps = [busyAt(10, 8, 12), busyAt(10, 14, 16)].some(
      (b) => Date.parse(b.start) < block.end.getTime() && Date.parse(b.end) > block.start.getTime(),
    );
    assert.equal(overlaps, false, "no block lands on an existing event");
  }
  const perDay = new Map();
  for (const block of plan.blocks) {
    const key = block.start.toDateString();
    perDay.set(key, (perDay.get(key) ?? 0) + block.minutes);
  }
  for (const minutes of perDay.values()) assert.ok(minutes <= 240, "daily cap respected");
});

test("says what does not fit instead of inventing room", () => {
  const plan = planWork({
    now: at(9, 20),
    commitments: [{ title: "Audiencia del martes", due_date: "2026-12-10", hours: 4 }],
    busy: [busyAt(10, 8, 22)],
    dailyMaxMinutes: 240,
  });
  assert.equal(plan.blocks.length, 1);
  assert.equal(plan.blocks[0].minutes, 120);
  assert.equal(plan.unscheduled.length, 1);
  assert.equal(plan.unscheduled[0].minutes, 120);
  assert.match(plan.unscheduled[0].reason, /No cabe todo/);
});

test("never schedules inside quiet hours, even with a late workday", () => {
  const plan = planWork({
    now: at(9, 8),
    commitments: [{ title: "Entrega de software", due_date: "2026-12-12", hours: 8 }],
    busy: [],
    dailyMaxMinutes: 480,
    workStartHour: 8,
    workEndHour: 23,
  });
  for (const block of plan.blocks) {
    const endHour = block.end.getHours() + block.end.getMinutes() / 60;
    const startHour = block.start.getHours() + block.start.getMinutes() / 60;
    assert.ok(endHour <= 22, `block ends before quiet hours (${block.end.toISOString()})`);
    assert.ok(startHour >= 8);
  }
  assert.equal(plan.blocks.reduce((sum, block) => sum + block.minutes, 0), 480);
});

test("a same-day quiet window splits the day", () => {
  const windows = allowedWindows(8, 18, { enabled: true, start_hour: 13, end_hour: 15 });
  assert.deepEqual(windows, [
    [8, 13],
    [15, 18],
  ]);
  const plan = planWork({
    now: at(9, 8),
    commitments: [{ title: "Repasar", due_date: "2026-12-10", hours: 6 }],
    busy: [],
    dailyMaxMinutes: 360,
    quiet: { enabled: true, start_hour: 13, end_hour: 15 },
    workEndHour: 18,
  });
  for (const block of plan.blocks) {
    const start = block.start.getHours();
    const end = block.end.getHours() + block.end.getMinutes() / 60;
    assert.ok(end <= 13 || start >= 15, "nothing crosses the quiet window");
  }
});

test("disabled quiet hours do not constrain the workday", () => {
  assert.deepEqual(allowedWindows(8, 23, { enabled: false, start_hour: 22, end_hour: 7 }), [[8, 23]]);
});

test("two commitments share the calendar without overlapping", () => {
  const plan = planWork({
    now: at(9, 8),
    commitments: [
      { title: "Parcial de cálculo", due_date: "2026-12-11", hours: 3 },
      { title: "Entrega de software", due_date: "2026-12-14", hours: 3 },
    ],
    busy: [busyAt(10, 9, 11)],
    dailyMaxMinutes: 240,
  });
  assert.equal(plan.blocks.reduce((sum, block) => sum + block.minutes, 0), 360);
  const intervals = plan.blocks.map((block) => [block.start.getTime(), block.end.getTime()]).sort((a, b) => a[0] - b[0]);
  for (let index = 1; index < intervals.length; index += 1) {
    assert.ok(intervals[index][0] >= intervals[index - 1][1], "blocks never overlap each other");
  }
});

test("chunks stay between 60 and 120 and leave a usable tail", () => {
  assert.equal(nextChunk(60), 60);
  assert.equal(nextChunk(100), 100);
  assert.equal(nextChunk(150), 90);
  assert.equal(nextChunk(180), 120);
  assert.equal(nextChunk(200), 120);
  assert.equal(nextChunk(240), 120);
});

test("a deadline that is today cannot be planned and says so", () => {
  const plan = planWork({
    now: at(9, 9),
    commitments: [{ title: "Entrega", due_date: "2026-12-09", hours: 2 }],
    busy: [],
  });
  assert.equal(plan.blocks.length, 0);
  assert.match(plan.unscheduled[0].reason, /hoy o ya pasó/);
});

function fakeApi(seed = [], options = {}) {
  const items = [...seed];
  let created = 0;
  return {
    items,
    createdItems: () => created,
    async listItems() {
      return items.map((item) => ({ ...item }));
    },
    async listSpaces() {
      return [{ id: "space:entregas", name: "Entregas" }];
    },
    async listProjects() {
      return [{ id: "project:software", name: "Software" }];
    },
    async createItem(input) {
      created += 1;
      if (options.failOn && created === options.failOn) throw new Error("falló la API");
      const item = {
        id: `item:${created}`,
        title: input.title,
        kind: input.kind,
        status: input.status,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
        due_date: input.due_date,
      };
      items.push(item);
      return item;
    },
  };
}

test("plan_blocks creates the missing deadline, the blocks and opens the calendar", async () => {
  const api = fakeApi();
  const tool = findTool("plan_blocks");
  assert.ok(tool);
  assert.equal(tool.mutates, true);
  const context = { api, artifacts: {}, now: () => new Date(2026, 11, 9, 9, 0, 0) };
  const result = await tool.run(
    { commitments: [{ title: "Parcial de cálculo", due_date: "2026-12-11", hours: 2 }] },
    context,
  );
  assert.equal(result.commitments.length, 1);
  assert.equal(result.commitments[0].created, true);
  assert.equal(result.blocks.length, 1);
  assert.equal(result.blocks[0].minutes, 120);
  assert.equal(api.items.filter((item) => item.kind === "time_block").length, 1);
  assert.equal(lastNavigation().section, "calendar");
  assert.equal(lastNavigation().itemId, result.blocks[0].item_id);
  assert.match(result.message, /Dejé 1 bloque/);
});

test("plan_blocks reports what does not fit and does not navigate when there is no room", async () => {
  const api = fakeApi([
    { id: "busy", title: "Clases", kind: "event", status: "todo", starts_at: "2026-12-10T08:00:00-05:00", ends_at: "2026-12-10T22:00:00-05:00" },
  ]);
  const tool = findTool("plan_blocks");
  const context = { api, artifacts: {}, now: () => new Date(2026, 11, 9, 20, 0, 0) };
  const result = await tool.run(
    { commitments: [{ title: "Audiencia", due_date: "2026-12-10", hours: 4 }] },
    context,
  );
  assert.equal(result.blocks.length, 1);
  assert.equal(result.unscheduled.length, 1);
  assert.match(result.message, /No cupo/);
});

test("plan_blocks validates hours and required fields", () => {
  assert.equal(planBlocksArgs.safeParse({ commitments: [] }).success, false);
  assert.equal(
    planBlocksArgs.safeParse({ commitments: [{ title: "X", due_date: "2026-12-11", hours: 0 }] }).success,
    false,
  );
  assert.equal(
    planBlocksArgs.safeParse({ commitments: [{ title: "X", due_date: "2026-12-11", hours: 2 }] }).success,
    true,
  );
});


test("the code enforces the 4 h daily cap even if the caller asks for 8", () => {
  const plan = planWork({
    now: at(9, 8),
    commitments: [{ title: "Repasar", due_date: "2026-12-12", hours: 16 }],
    busy: [],
    dailyMaxMinutes: 480,
  });
  const perDay = new Map();
  for (const block of plan.blocks) {
    const key = block.start.toDateString();
    perDay.set(key, (perDay.get(key) ?? 0) + block.minutes);
  }
  for (const minutes of perDay.values()) assert.ok(minutes <= 240, "never more than 4 h of new work per day");
});

test("one call never creates more than 24 blocks", () => {
  const plan = planWork({
    now: at(9, 8),
    commitments: [{ title: "Plan largo", due_date: "2026-12-31", hours: 60 }],
    busy: [],
    dailyMaxMinutes: 240,
  });
  assert.equal(plan.blocks.length, 24);
  assert.ok(plan.unscheduled.some((entry) => /Límite de 24 bloques/.test(entry.reason)));
});

test("the schema rejects impossible dates", () => {
  assert.equal(
    planBlocksArgs.safeParse({ commitments: [{ title: "X", due_date: "2026-02-31", hours: 2 }] }).success,
    false,
  );
  assert.equal(
    planBlocksArgs.safeParse({ commitments: [{ title: "X", due_date: "2026-12-11", hours: 2 }] }).success,
    true,
  );
  assert.equal(
    planBlocksArgs.safeParse({ commitments: [{ title: "X", due_date: "2026-12-11", hours: 2 }], daily_max_hours: 8 }).success,
    false,
  );
});

test("a far-away date is rejected before touching the store", async () => {
  const api = fakeApi();
  const tool = findTool("plan_blocks");
  const context = { api, artifacts: {}, now: () => new Date(2026, 11, 9, 9, 0, 0) };
  for (const due of ["9999-12-31", "2025-12-01"]) {
    await assert.rejects(
      () => tool.run({ commitments: [{ title: "X", due_date: due, hours: 2 }] }, context),
      /entre ayer y dentro de un año|fecha/i,
    );
  }
  assert.equal(api.createdItems(), 0);
});

test("unknown space or project ids are rejected before creating anything", async () => {
  const tool = findTool("plan_blocks");
  const contextFor = () => ({ api: fakeApi(), artifacts: {}, now: () => new Date(2026, 11, 9, 9, 0, 0) });
  for (const commitment of [
    { title: "X", due_date: "2026-12-11", hours: 2, space_id: "space:inventado" },
    { title: "X", due_date: "2026-12-11", hours: 2, project_id: "project:inventado" },
  ]) {
    const context = contextFor();
    await assert.rejects(() => tool.run({ commitments: [commitment] }, context), /no existe/);
    assert.equal(context.api.createdItems(), 0);
  }
});

test("identical commitments are planned once", async () => {
  const api = fakeApi();
  const tool = findTool("plan_blocks");
  const context = { api, artifacts: {}, now: () => new Date(2026, 11, 9, 9, 0, 0) };
  const result = await tool.run(
    {
      commitments: [
        { title: "Parcial", due_date: "2026-12-11", hours: 2 },
        { title: "Parcial", due_date: "2026-12-11", hours: 2 },
      ],
    },
    context,
  );
  assert.equal(result.ignored_duplicates, 1);
  assert.equal(result.blocks.length, 1);
});



test("an absurd due date is capped instead of freezing the planner", () => {
  const started = Date.now();
  const plan = planWork({
    now: at(9, 8),
    commitments: [{ title: "Lejano", due_date: "9999-12-31", hours: 2 }],
    busy: [],
  });
  assert.ok(Date.now() - started < 1000);
  assert.ok(plan.blocks.length >= 1);
});

test("with no room, the deadline is still created and the message says what is missing", async () => {
  const api = fakeApi([
    { id: "busy", title: "Clases", kind: "event", status: "todo", starts_at: "2026-12-10T08:00:00-05:00", ends_at: "2026-12-10T22:00:00-05:00" },
  ]);
  const tool = findTool("plan_blocks");
  const context = { api, artifacts: {}, now: () => new Date(2026, 11, 9, 20, 0, 0) };
  const result = await tool.run(
    { commitments: [{ title: "Audiencia", due_date: "2026-12-10", hours: 4 }] },
    context,
  );
  assert.equal(result.commitments[0].created, true);
  assert.equal(result.unscheduled.length, 1);
  assert.match(result.message, /Pendientes creados/);
});

test("a failure while creating blocks reports what was already created", async () => {
  const api = fakeApi([], { failOn: 2 });
  const tool = findTool("plan_blocks");
  const context = { api, artifacts: {}, now: () => new Date(2026, 11, 9, 9, 0, 0) };
  await assert.rejects(
    () => tool.run({ commitments: [{ title: "Parcial", due_date: "2026-12-11", hours: 2 }] }, context),
    /Se crearon los pendientes «Parcial» y 0 bloque/ ,
  );
  assert.equal(api.items.length, 1);
});




