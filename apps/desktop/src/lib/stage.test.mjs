/** Assistant playback (T42 Q8/Q19): which view, in what order, how fast. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { isUndated, planStage, sectionFor } from "./stage.ts";

const it = (id, over = {}) => ({ id, title: id, kind: "task", starts_at: null, due_date: null, ...over });

test("blocks and timed events go to the calendar, the rest to Hoy", () => {
  assert.equal(sectionFor(it("a", { kind: "time_block", starts_at: "2026-12-11T09:00:00Z" })), "calendar");
  assert.equal(sectionFor(it("b", { kind: "event", starts_at: "2026-12-11T09:00:00Z" })), "calendar");
  assert.equal(sectionFor(it("c", { due_date: "2026-12-16" })), "today");
  assert.equal(sectionFor(it("d")), "today");
});

test("something without a date stays in Hoy and is marked undated", () => {
  assert.equal(isUndated(it("d")), true);
  assert.equal(isUndated(it("c", { due_date: "2026-12-16" })), false);
  const [step] = planStage([it("d")]);
  assert.equal(step.section, "today");
  assert.equal(step.undated, true);
});

test("the first change plays in full, the rest cascade quickly", () => {
  const steps = planStage([it("a", { due_date: "2026-12-16" }), it("b", { due_date: "2026-12-17" }), it("c", { kind: "time_block", starts_at: "x" }), it("a")], { first: 900, gap: 140, switchGap: 520 });
  assert.deepEqual(steps.map((s) => s.itemId), ["a", "b", "c"]);
  assert.deepEqual(steps.map((s) => s.full), [true, false, false]);
  assert.equal(steps[0].delay, 0);
  assert.equal(steps[1].delay, 900 + 140);
  assert.equal(steps[2].delay, 520);
});
