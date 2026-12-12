/** Inicio figures (T42 Q11): counts, weekly series, recent items, project progress. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { dashboardStats, profileFigures, projectProgress, recentItems, weekStart, weeklySeries } from "./dashboard.ts";

const item = (over) => ({
  id: over.id ?? "i",
  kind: "task",
  title: "x",
  description: null,
  status: "todo",
  space_id: "s",
  project_id: null,
  assignee: null,
  starts_at: null,
  ends_at: null,
  due_date: null,
  calculation_id: null,
  estimated_minutes: null,
  priority: "normal",
  tags: [],
  depends_on: [],
  recurrence: null,
  source: "manual",
  created_by: { kind: "person", id: "me" },
  updated_by: { kind: "person", id: "me" },
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
  ...over,
});

const now = new Date(2026, 11, 11, 15, 0); // Friday 11 Dec 2026

test("weeks start on Monday", () => {
  const start = weekStart(now);
  assert.equal(start.getDay(), 1);
  assert.equal(start.getDate(), 7);
});

test("counts: overdue and today together, the next 7 days, active and inbox", () => {
  const items = [
    item({ id: "a", due_date: "2026-12-10" }),
    item({ id: "b", due_date: "2026-12-11" }),
    item({ id: "c", due_date: "2026-12-15", status: "in_progress" }),
    item({ id: "d", due_date: "2026-12-30" }),
    item({ id: "e", status: "backlog" }),
    item({ id: "f", due_date: "2026-12-11", status: "done" }),
    item({ id: "g", kind: "time_block", due_date: "2026-12-11" }),
  ];
  assert.deepEqual(dashboardStats(items, now), { dueToday: 2, dueWeek: 1, active: 4, inbox: 1 });
});

test("weekly series: done by last update, due by due date, current week marked", () => {
  const items = [
    item({ id: "a", status: "done", updated_at: "2026-12-08T12:00:00" }),
    item({ id: "b", due_date: "2026-12-09" }),
    item({ id: "c", due_date: "2026-12-16" }),
  ];
  const series = weeklySeries(items, now, 1, 1);
  assert.equal(series.length, 3);
  assert.deepEqual(series.map((p) => p.current), [false, true, false]);
  assert.equal(series[1].done, 1);
  assert.equal(series[1].due, 1);
  assert.equal(series[2].due, 1);
  assert.equal(series[1].label, "7 dic");
});

test("recent and progress", () => {
  const items = [
    item({ id: "a", project_id: "p", status: "done", updated_at: "2026-12-03T00:00:00Z" }),
    item({ id: "b", project_id: "p", due_date: "2026-12-20", updated_at: "2026-12-05T00:00:00Z" }),
    item({ id: "c", project_id: "p", due_date: "2026-12-14", updated_at: "2026-12-04T00:00:00Z" }),
  ];
  assert.deepEqual(recentItems(items, 2).map((i) => i.id), ["b", "c"]);
  const [p] = projectProgress([{ id: "p", name: "P", space_id: "s" }], items);
  assert.equal(p.done, 1);
  assert.equal(p.total, 3);
  assert.equal(p.next, "2026-12-14");
});

test("profile header figures (T50 Q31): done this month, due in 7 days, open", () => {
  const items = [
    item({ id: "a", status: "done", updated_at: "2026-12-05T10:00:00Z" }),
    item({ id: "b", status: "done", updated_at: "2026-11-28T10:00:00Z" }),
    item({ id: "c", due_date: "2026-12-11" }),
    item({ id: "d", due_date: "2026-12-18" }),
    item({ id: "e", due_date: "2026-12-30" }),
    item({ id: "f", due_date: "2026-12-10" }),
    item({ id: "g", kind: "time_block", status: "done", updated_at: "2026-12-05T10:00:00Z" }),
  ];
  assert.deepEqual(profileFigures(items, now), { doneMonth: 1, dueSoon: 2, open: 4 });
});
