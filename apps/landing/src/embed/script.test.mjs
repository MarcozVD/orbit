import { test } from "node:test";
import assert from "node:assert/strict";
import { frameAt, REPLY, SAID, T } from "./script.ts";

test("starts idle and listens while the transcript grows", () => {
  assert.equal(frameAt(0).orb, "breathing");
  const early = frameAt(T.listen + 500);
  const late = frameAt(T.sent - 100);
  assert.equal(early.recording, true);
  assert.ok(early.partial.length < late.partial.length);
  assert.equal(late.partial, SAID);
});

test("works, speaks the whole answer and only then proposes", () => {
  assert.deepEqual(frameAt(T.search + 10).steps.length, 1);
  assert.equal(frameAt(T.solve + 10).orb, "solving");
  assert.equal(frameAt(T.speak + 10).proposal, false);
  const end = frameAt(T.proposal);
  assert.equal(end.reply, REPLY);
  assert.equal(end.proposal, true);
  assert.equal(frameAt(T.end).done, true);
});

test("the answer never runs ahead of time", () => {
  let last = 0;
  for (let ms = T.speak; ms < T.proposal; ms += 250) {
    const n = frameAt(ms).reply.length;
    assert.ok(n >= last);
    last = n;
  }
});
