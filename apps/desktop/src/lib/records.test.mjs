import assert from "node:assert/strict";
import { test } from "node:test";
import { reuseUnchanged } from "./records.ts";

test("a repeated fetch retains form dependencies without hiding edits to other records", () => {
  const previous = [
    { id: "open", title: "Current item" },
    { id: "other", title: "Other item" },
  ];
  const identical = structuredClone(previous);
  assert.equal(reuseUnchanged(previous, identical), previous);

  const changed = structuredClone(previous);
  changed[1].title = "Edited elsewhere";
  const updated = reuseUnchanged(previous, changed);
  assert.notEqual(updated, previous);
  assert.equal(updated[0], previous[0]);
  assert.equal(updated[1], changed[1]);

  const reordered = reuseUnchanged(previous, [identical[1], identical[0]]);
  assert.equal(reordered[0], previous[1]);
  assert.equal(reordered[1], previous[0]);
});
