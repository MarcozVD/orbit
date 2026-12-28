import assert from "node:assert/strict";
import { test } from "node:test";
import { saveDeadline } from "./saveDeadline.ts";

const calc = {
  request: { start_date: "2026-12-28", calendar: "co-judicial", rule_id: "reposicion" },
  result: { due_date: "2027-01-13" },
};

test("a failed explanation retries on the same deadline with the displayed request", async () => {
  const calls = [];
  const actions = {
    createItem: async (item) => {
      calls.push("create");
      assert.equal(item.kind, "deadline");
      assert.equal(item.title, "Recurso");
      assert.equal(item.space_id, "space:procesos");
      assert.equal(item.due_date, calc.result.due_date);
      return { id: "item:1" };
    },
    calculateItemDeadline: async (id, request) => {
      calls.push("link");
      assert.equal(id, "item:1");
      assert.equal(request, calc.request);
      if (calls.length === 2) throw new Error("offline");
    },
    reload: async () => calls.push("reload"),
  };
  const partial = await saveDeadline(actions, calc, " Recurso ", "space:procesos");
  assert.deepEqual(partial, { id: "item:1", linked: false });
  const saved = await saveDeadline(actions, calc, " Recurso ", "space:procesos", partial.id);
  assert.deepEqual(saved, { id: "item:1", linked: true });
  assert.deepEqual(calls, ["create", "link", "reload", "link", "reload"]);
});

test("a failed creation never attempts to link an explanation", async () => {
  const actions = {
    createItem: async () => { throw new Error("creation failed"); },
    calculateItemDeadline: assert.fail,
    reload: assert.fail,
  };
  await assert.rejects(saveDeadline(actions, calc, "Recurso", "space:procesos"), /creation failed/);
});
