/** T50 Q28: Tabla and Cronograma helpers. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filterItems, sortItems, timelineBars, timelineStart, weekTicks } from "./table-timeline.ts";

const item = (over) => ({
  id: over.id, kind: "task", title: over.id, description: null, status: "todo", space_id: "s", project_id: null, assignee: null,
  starts_at: null, ends_at: null, due_date: null, calculation_id: null, estimated_minutes: null, priority: "medium", tags: [], depends_on: [],
  recurrence: null, source: "manual", created_by: { kind: "person", id: "me" }, updated_by: { kind: "person", id: "me" },
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", ...over,
});

test("sort by due date puts undated last in both directions", () => {
  const items = [item({ id: "a", due_date: "2026-12-20" }), item({ id: "b" }), item({ id: "c", due_date: "2026-12-12" })];
  assert.deepEqual(sortItems(items, "due_date", "asc").map((i) => i.id), ["c", "a", "b"]);
  assert.deepEqual(sortItems(items, "due_date", "desc").map((i) => i.id), ["a", "c", "b"]);
});

test("sort by status and priority follows the working order, not the alphabet", () => {
  const items = [item({ id: "a", status: "done" }), item({ id: "b", status: "in_progress" }), item({ id: "c", status: "todo" })];
  assert.deepEqual(sortItems(items, "status", "asc").map((i) => i.id), ["b", "c", "a"]);
  const p = [item({ id: "x", priority: "low" }), item({ id: "y", priority: "urgent" })];
  assert.deepEqual(sortItems(p, "priority", "asc").map((i) => i.id), ["y", "x"]);
});

test("filter matches every word, ignoring accents and case", () => {
  const items = [item({ id: "a", title: "Audiencia Pérez" }), item({ id: "b", title: "Recurso", tags: ["perez"] }), item({ id: "c", title: "Otro" })];
  assert.deepEqual(filterItems(items, "perez").map((i) => i.id), ["a", "b"]);
  assert.deepEqual(filterItems(items, "AUDIENCIA perez").map((i) => i.id), ["a"]);
  assert.equal(filterItems(items, "  ").length, 3);
});

test("bars run from start (or creation) to the end date, clipped to the window; undated items are left out", () => {
  const from = "2026-12-07";
  const bars = timelineBars([
    item({ id: "a", due_date: "2026-12-13" }), // created 1 Dec, clipped at 7 Dec
    item({ id: "b", starts_at: "2026-12-14T09:00:00-05:00", ends_at: "2026-12-14T10:00:00-05:00" }),
    item({ id: "c" }),
    item({ id: "d", due_date: "2027-03-01" }),
  ], from, 28);
  assert.deepEqual(bars.map((b) => b.item.id), ["a", "b", "d"]);
  assert.equal(bars[0].left, 0);
  assert.equal(Math.round(bars[0].width * 28), 7);
  assert.equal(Math.round(bars[1].left * 28), 7);
  assert.equal(bars[1].dated, true);
  assert.ok(bars[2].left + bars[2].width <= 1 + 1e-9);
});

test("the window opens on the Monday of the previous week, ticks every Monday", () => {
  assert.equal(timelineStart("2026-12-11"), "2026-11-30");
  assert.deepEqual(weekTicks("2026-11-30", 21), ["2026-11-30", "2026-12-07", "2026-12-14"]);
});
