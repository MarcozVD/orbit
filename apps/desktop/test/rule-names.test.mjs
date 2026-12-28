import assert from "node:assert/strict";
import { test } from "node:test";
import { ruleName } from "../src/lib/rule-names.ts";
import terms from "../../../rules/co/lawyer/terms.json" with { type: "json" };

test("the selector and profile use the rule catalog, with unknown IDs as fallback", () => {
  for (const { id, name } of [...terms.data.defaults, ...terms.data.terms]) {
    assert.equal(ruleName(id), name);
  }
  assert.equal(ruleName("unknown-rule"), "unknown-rule");
});
