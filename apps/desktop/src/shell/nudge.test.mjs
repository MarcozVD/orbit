/** T50 Q29: the "also with the assistant" notice never nags. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_GAP_MS, NUDGE_PROMPT, mayNudge } from "./nudge.ts";

const fresh = () => ({ shown: new Set(), last: null, never: false });

test("the first manual action shows the notice", () => {
  assert.equal(mayNudge(fresh(), "create", 0), true);
});

test("once per kind of action in a session", () => {
  const state = { ...fresh(), shown: new Set(["create"]), last: 0 };
  assert.equal(mayNudge(state, "create", NUDGE_GAP_MS * 5), false);
  assert.equal(mayNudge(state, "move", NUDGE_GAP_MS * 5), true);
});

test("never two notices within ten minutes", () => {
  const state = { ...fresh(), shown: new Set(["create"]), last: 1_000 };
  assert.equal(mayNudge(state, "move", 1_000 + NUDGE_GAP_MS - 1), false);
  assert.equal(mayNudge(state, "move", 1_000 + NUDGE_GAP_MS), true);
});

test("'No volver a mostrar' turns it off", () => {
  assert.equal(mayNudge({ ...fresh(), never: true }, "edit", 0), false);
});

test("every kind has a start for the assistant box", () => {
  for (const kind of ["create", "edit", "move", "date"]) assert.ok(NUDGE_PROMPT[kind].trim().length > 0);
});
