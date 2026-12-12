/**
 * The silent retry of the agents' run (T66): QA saw the first paste of a long document fail with
 * the generic agentd error and the second one work. Only a transient failure is retried, once.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { isTransient, withTransientRetry } from "./agent-retry.ts";

const failure = (transient) => Object.assign(new Error("El servicio local de agentes no respondió."), { transient });

test("a transient failure is retried once and the second attempt wins", async () => {
  let calls = 0;
  let notified = 0;
  const result = await withTransientRetry(async () => {
    calls += 1;
    if (calls === 1) throw failure(true);
    return "documento";
  }, () => { notified += 1; });
  assert.equal(result, "documento");
  assert.equal(calls, 2);
  assert.equal(notified, 1);
});

test("a second transient failure is rethrown instead of looping", async () => {
  let calls = 0;
  await assert.rejects(
    withTransientRetry(async () => {
      calls += 1;
      throw failure(true);
    }),
    /no respondió/,
  );
  assert.equal(calls, 2);
});

test("quota, a missing key and plain errors are not retried", async () => {
  for (const error of [failure(false), new Error("Se agotó la cuota"), "texto"]) {
    let calls = 0;
    await assert.rejects(
      withTransientRetry(async () => {
        calls += 1;
        throw error;
      }),
    );
    assert.equal(calls, 1);
  }
});

test("only the transient flag marks a retryable failure", () => {
  assert.equal(isTransient(failure(true)), true);
  assert.equal(isTransient(failure(false)), false);
  assert.equal(isTransient(new Error("x")), false);
  assert.equal(isTransient(null), false);
});
