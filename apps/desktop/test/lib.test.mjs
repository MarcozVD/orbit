import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient, ApiError } from "../src/api/client.ts";
import { daysBetween, dueLabel, urgencyOf, clockOf } from "../src/lib/dates.ts";
import { pluralize, plural } from "../src/lib/vocabulary.ts";
import { groupByColumn } from "../src/lib/board.ts";
import { buildToday, blockStatus, summarize } from "../src/lib/today.ts";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("client sends the token and parses items", async () => {
  let seen;
  const api = createClient({ baseUrl: "http://x/", token: "tok" }, async (url, init) => {
    seen = { url, init };
    return json(200, { items: [{ id: "a" }] });
  });
  const items = await api.listItems({ space_id: "space:procesos" });
  assert.equal(items.length, 1);
  assert.equal(seen.url, "http://x/api/items?space_id=space%3Aprocesos");
  assert.equal(seen.init.headers["X-Orbit-Token"], "tok");
});

test("client move posts status", async () => {
  let seen;
  const api = createClient({ baseUrl: "http://x", token: "t" }, async (url, init) => {
    seen = { url, init };
    return json(200, { item: { id: "i", status: "done" } });
  });
  const item = await api.moveItem("item:1", "done");
  assert.equal(item.status, "done");
  assert.equal(seen.init.method, "POST");
  assert.equal(seen.url, "http://x/api/items/item%3A1/move");
  assert.equal(JSON.parse(seen.init.body).status, "done");
});

test("client turns HTTP errors and network failures into ApiError", async () => {
  const bad = createClient({ baseUrl: "http://x", token: "t" }, async () => json(404, { error: "no existe" }));
  await assert.rejects(bad.getItem("z"), (e) => e instanceof ApiError && e.status === 404 && e.message === "no existe");
  const down = createClient({ baseUrl: "http://x", token: "t" }, async () => {
    throw new TypeError("fetch failed");
  });
  await assert.rejects(down.health(), (e) => e instanceof ApiError && e.status === 0);
});

test("client handles 204 and null calculation", async () => {
  const api = createClient({ baseUrl: "http://x", token: "t" }, async () => json(200, { item: { id: "i" }, calculation: null }));
  assert.equal((await api.getItem("i")).calculation, null);
});

test("dates: labels and urgency", () => {
  assert.equal(daysBetween("2026-12-10", "2026-12-15"), 5);
  assert.equal(dueLabel("2026-12-10", "2026-12-10"), "Vence hoy");
  assert.equal(dueLabel("2026-12-11", "2026-12-10"), "Vence mañana");
  assert.equal(dueLabel("2026-12-15", "2026-12-10"), "Vence en 5 días");
  assert.equal(dueLabel("2026-12-09", "2026-12-10"), "Venció ayer");
  assert.equal(urgencyOf("2026-12-09", "2026-12-10"), "today");
  assert.equal(urgencyOf("2026-12-12", "2026-12-10"), "soon");
  assert.equal(urgencyOf("2026-12-20", "2026-12-10"), "later");
  assert.equal(clockOf("2026-12-10T09:30:00-05:00"), "09:30");
});

test("vocabulary: plural of profile words", () => {
  assert.equal(pluralize("proceso"), "procesos");
  assert.equal(plural("materia"), "Materias");
  assert.equal(pluralize("parcial"), "parciales");
  assert.equal(pluralize("lápiz"), "lápices");
  assert.equal(pluralize("actuación"), "actuaciones");
});

test("board: groups by column order and drops items without a column", () => {
  const columns = [
    { id: "b", title: "Hecho", status: "done", order: 2 },
    { id: "a", title: "Por hacer", status: "todo", order: 1 },
  ];
  const items = [{ id: "1", status: "done" }, { id: "2", status: "todo" }, { id: "3", status: "cancelled" }];
  const lanes = groupByColumn(columns, items);
  assert.deepEqual(lanes.map((l) => l.column.id), ["a", "b"]);
  assert.deepEqual(lanes.map((l) => l.items.map((i) => i.id)), [["2"], ["1"]]);
});

const base = { description: null, project_id: null, starts_at: null, ends_at: null, due_date: null, tags: [], status: "todo", kind: "task" };

test("today: deadlines within a week, plan from time blocks, agenda from events", () => {
  const items = [
    { ...base, id: "d1", title: "Vence hoy", due_date: "2026-12-10", project_id: "p1" },
    { ...base, id: "d2", title: "Lejos", due_date: "2027-01-30" },
    { ...base, id: "d3", title: "Hecho", due_date: "2026-12-10", status: "done" },
    { ...base, id: "b1", kind: "time_block", title: "Bloque", status: "backlog", starts_at: "2026-12-10T09:00:00-05:00", ends_at: "2026-12-10T10:00:00-05:00" },
    { ...base, id: "e1", kind: "event", title: "Audiencia", starts_at: "2026-12-10T15:00:00-05:00", ends_at: "2026-12-10T16:00:00-05:00", tags: ["audiencia"] },
    { ...base, id: "e2", kind: "event", title: "Mañana", starts_at: "2026-12-11T15:00:00-05:00" },
  ];
  const m = buildToday(items, [{ id: "p1", name: "Pérez" }], "2026-12-10");
  assert.deepEqual(m.deadlines.map((d) => d.id), ["d1"]);
  assert.equal(m.deadlines[0].matterName, "Pérez");
  assert.equal(m.deadlines[0].dueLabel, "Vence hoy");
  assert.deepEqual(m.plan.map((b) => [b.id, b.start, b.end, b.status]), [["b1", "09:00", "10:00", "suggested"]]);
  assert.deepEqual(m.agenda.map((e) => [e.id, e.kind]), [["e1", "hearing"]]);
  assert.equal(summarize(m), "1 vencimiento cercano · 1 evento hoy");
  assert.equal(summarize({ deadlines: [], plan: [], agenda: [] }), "Nada urgente por ahora");
});

test("today: block status mapping", () => {
  assert.equal(blockStatus({ status: "backlog" }), "suggested");
  assert.equal(blockStatus({ status: "todo" }), "accepted");
  assert.equal(blockStatus({ status: "cancelled" }), "dismissed");
});
