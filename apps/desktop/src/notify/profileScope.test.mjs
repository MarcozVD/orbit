/**
 * Per-profile notice scope (T58/H102): switching profile must hide the other profile's notices.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { inActiveScope, noticeSpaceId } from "./profileScope.ts";

const actor = { kind: "system", id: "system:notices", name: "Orbit", simulated: false };

function event(name, payload) {
  return { id: "evt-1", name, at: "2026-12-10T09:00:00Z", actor, payload };
}

const deadline = (space) =>
  event("notice.sent", {
    notice: {
      id: "notice-1",
      kind: "deadline_soon",
      message: "[Orbit] Mañana vence el término del proceso Pérez Demo (2026-12-11).",
      payload: { item_id: "item:auto-perez", space_id: space },
      proposed_block: null,
      answer: null,
    },
  });

test("a deadline notice carries its space", () => {
  assert.equal(noticeSpaceId(deadline("space:procesos")), "space:procesos");
});

test("the other profile's notice is hidden; the active profile's is shown", () => {
  const student = new Set(["space:materias", "space:entregas"]);
  assert.equal(inActiveScope(deadline("space:procesos"), student), false);
  assert.equal(inActiveScope(deadline("space:entregas"), student), true);
});

test("events without a space are never hidden", () => {
  const student = new Set(["space:entregas"]);
  const question = event("question.received", { question: { id: "q1", text: "¿Revisamos?" } });
  assert.equal(noticeSpaceId(question), null);
  assert.equal(inActiveScope(question, student), true);
});

test("a profile whose spaces are still loading only shows unscoped events", () => {
  assert.equal(inActiveScope(deadline("space:procesos"), null), true);
  assert.equal(inActiveScope(deadline("space:procesos"), new Set()), false);
  assert.equal(inActiveScope(event("question.received", {}), new Set()), true);
});
