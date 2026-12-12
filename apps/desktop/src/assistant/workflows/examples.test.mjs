/** The example flows (T42 Q9) are valid drafts: the editor and the runner accept them as they are. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { ASSISTANT_TOOLS } from "../tools.ts";
import { parseDraft, variablesIn } from "./model.ts";
import { WORKFLOW_EXAMPLES } from "./examples.ts";

test("there are three examples with unique ids", () => {
  assert.equal(WORKFLOW_EXAMPLES.length, 3);
  assert.equal(new Set(WORKFLOW_EXAMPLES.map((e) => e.id)).size, 3);
});

for (const example of WORKFLOW_EXAMPLES) {
  test(`example "${example.id}" passes the workflow validation`, () => {
    const draft = parseDraft(example.draft, ASSISTANT_TOOLS);
    assert.equal(draft.steps.length, example.draft.steps.length);
  });
}

test("examples ask for the words between braces", () => {
  const first = WORKFLOW_EXAMPLES[0];
  assert.ok(variablesIn(first.draft.steps).includes("proceso"));
});
