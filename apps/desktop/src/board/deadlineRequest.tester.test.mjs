/** N2: calculator request builder — profile rules vs terms.json and the exact request shape. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deadlineRequest } from "./deadlineRequest.ts";

const start = "2026-12-28";
const terms = JSON.parse(readFileSync(new URL("../../../../rules/co/lawyer/terms.json", import.meta.url), "utf8"));
const profiles = JSON.parse(readFileSync(new URL("../../../../crates/store/data/profiles.json", import.meta.url), "utf8"));
const lawyer = profiles.find((entry) => entry.profile.id === "profile:lawyer");
const ruleIds = lawyer.profile.rule_ids;

test("the lawyer profile offers the four fixed-term rules", () => {
  assert.deepEqual(ruleIds, ["reposicion", "apelacion-auto", "ejecutoria", "contestacion-verbal"]);
  for (const id of ruleIds) {
    const term = terms.data.terms.find((entry) => entry.id === id);
    assert.ok(term, `missing term ${id}`);
    assert.ok(term.amount > 0);
    assert.equal(term.unit, "business_days");
  }
  assert.equal(terms.data.terms.find((entry) => entry.id === "contestacion-verbal").amount, 20);
});

test("with a rule the request has only start_date, calendar and rule_id", () => {
  for (const id of ruleIds) {
    const request = deadlineRequest(start, "3", "business_days", id);
    assert.deepEqual(request, { start_date: start, calendar: "co-judicial", rule_id: id }, id);
    assert.equal("amount" in request, false, `${id} must not send amount`);
    assert.equal("unit" in request, false, `${id} must not send unit`);
  }
});
