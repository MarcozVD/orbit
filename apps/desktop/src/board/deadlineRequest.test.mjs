import assert from "node:assert/strict";
import { test } from "node:test";
import { deadlineRequest } from "./deadlineRequest.ts";

const start = "2026-12-28";

test("fixed terms ignore manual values, even an invalid amount", () => {
  for (const amount of ["3", ""]) {
    assert.deepEqual(deadlineRequest(start, amount, "months", "contestacion-verbal"), {
      start_date: start,
      calendar: "co-judicial",
      rule_id: "contestacion-verbal",
    });
  }
  assert.equal(deadlineRequest("", "3", "months", "contestacion-verbal"), null);
});

test("simple counting keeps manual values and requires a positive integer", () => {
  assert.deepEqual(deadlineRequest(start, "5", "months", ""), {
    start_date: start,
    calendar: "co-judicial",
    rule_id: null,
    amount: 5,
    unit: "months",
  });
  for (const amount of ["", "-1", "0", "1.5", "abc"]) {
    assert.equal(deadlineRequest(start, amount, "months", ""), null);
  }
  assert.equal(deadlineRequest("", "5", "months", ""), null);
});
