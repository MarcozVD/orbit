import assert from "node:assert/strict";
import { test } from "node:test";
import { changedItemFields } from "./itemFields.ts";

const original = {
  title: "Audiencia", description: "Texto original", kind: "event", status: "todo",
  priority: "medium", space_id: "space:procesos", project_id: "project:1", due_date: "2027-01-12",
  starts_at: "2027-01-12T09:00:34-05:00", ends_at: "2027-01-12T10:15:40-05:00",
};
const displayed = {
  ...original, starts_at: "2027-01-12T09:00:00+00:00", ends_at: "2027-01-12T10:15:00+00:00",
};

test("a title edit leaves the server's other fields alone, including timestamp precision and offset", () => {
  assert.deepEqual(changedItemFields(original, { ...displayed, title: "Nueva audiencia" }), { title: "Nueva audiencia" });
  assert.deepEqual(changedItemFields(original, displayed), {});
});

test("explicit clears and changed fields survive the patch", () => {
  const changes = { description: null, due_date: null, project_id: null, priority: "high", ends_at: "2027-01-12T11:00:00-05:00" };
  assert.deepEqual(changedItemFields(original, { ...displayed, ...changes }), changes);
  const untimed = { kind: "task", starts_at: null, ends_at: null };
  assert.deepEqual(changedItemFields(original, { ...displayed, ...untimed }), untimed);
});

test("unchanged whitespace and hidden dates are left alone", () => {
  const task = { ...original, title: " Audiencia ", description: "  ", kind: "task" };
  assert.deepEqual(changedItemFields(task, { ...task, title: "Audiencia", description: null, starts_at: null, ends_at: null }), {});
});
