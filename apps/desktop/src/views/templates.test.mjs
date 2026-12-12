/** Trade templates of the Inicio box (T42 Q21). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { templatesFor } from "./templates.ts";

test("each trade has its own templates, the rest the common ones", () => {
  assert.match(templatesFor("profile:lawyer").map((t) => t.prompt).join(" "), /notificaron por estado un auto/);
  assert.match(templatesFor("profile:student").map((t) => t.prompt).join(" "), /parcial/);
  assert.deepEqual(templatesFor("profile:other"), templatesFor(null));
  for (const id of ["profile:lawyer", "profile:student", "profile:accountant", "profile:doctor", null]) {
    for (const t of templatesFor(id)) assert.ok(t.label && t.prompt, `${id}: ${t.label}`);
  }
});
