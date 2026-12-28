import assert from "node:assert/strict";
import { test } from "node:test";
import { changedItemFields, editDraft } from "./itemFields.ts";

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

test("task to event sends both entered times", () => {
  const task = { ...original, kind: "task", starts_at: "", ends_at: "", project_id: "", due_date: "" };
  const event = { kind: "event", starts_at: original.starts_at, ends_at: original.ends_at };
  assert.deepEqual(changedItemFields(task, { ...task, project_id: null, due_date: null, ...event }), event);
});

test("a clean detail follows the server, an edited detail keeps its baseline until reverted", () => {
  const refreshed = { ...original, description: "Externa" };
  const draft = editDraft(null, original, { title: "Borrador" });
  assert.equal(draft.initial, original);
  assert.equal(draft.values.title, "Borrador");
  const edited = editDraft(draft, refreshed, { priority: "high" });
  assert.equal(edited.values.description, original.description);
  assert.equal(edited.initial, original);
  assert.equal(editDraft(edited, refreshed, { title: original.title, priority: original.priority }), null);
  assert.equal(editDraft(null, refreshed, { description: "Mi nota" }).initial, refreshed);
});
