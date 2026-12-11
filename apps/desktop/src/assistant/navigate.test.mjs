import assert from "node:assert/strict";
import { test } from "node:test";

import { navigateArgs } from "./schemas.ts";
import { findTool } from "./tools.ts";
import { lastNavigation, requestNavigation, subscribeNavigation } from "./navigation.ts";

const api = {
  async listItems() {
    return [{ id: "item:9" }];
  },
  async listSpaces() {
    return [{ id: "space:procesos" }];
  },
  async listProjects() {
    return [{ id: "project:perez" }];
  },
};
const context = { api, artifacts: {}, now: () => new Date("2026-12-11T09:00:00-05:00") };

test("navigate is a read-only tool that moves the app and can highlight an item", async () => {
  const navigate = findTool("navigate");
  assert.ok(navigate);
  assert.equal(navigate.mutates, false);

  const seen = [];
  const off = subscribeNavigation((target) => seen.push(target));
  try {
    const result = await navigate.run({ view: "calendario" }, context);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].section, "calendar");
    assert.match(result.spoken, /calendario/);
    assert.equal(lastNavigation().section, "calendar");

    await navigate.run({ view: "espacio", space_id: "space:procesos", item_id: "item:9" }, context);
    assert.equal(seen[1].section, "space:space:procesos");
    assert.equal(seen[1].itemId, "item:9");

    const spoken = await navigate.run({ view: "bandeja", spoken: "Abrí tu bandeja" }, context);
    assert.equal(spoken.spoken, "Abrí tu bandeja");
  } finally {
    off();
  }
});

test("a space or project view without its id is rejected before acting", () => {
  assert.equal(navigateArgs.safeParse({ view: "espacio" }).success, false);
  assert.equal(navigateArgs.safeParse({ view: "proyecto" }).success, false);
  assert.equal(navigateArgs.safeParse({ view: "otra-cosa" }).success, false);
  assert.equal(navigateArgs.safeParse({ view: "inicio" }).success, true);
});

test("the last target stays for a view that mounts after the switch", () => {
  requestNavigation("settings");
  assert.equal(lastNavigation().section, "settings");
  requestNavigation("home");
  assert.equal(lastNavigation().section, "home");
});


test("an unknown id falls back to Inicio instead of an empty view", async () => {
  const navigate = findTool("navigate");
  for (const args of [
    { view: "espacio", space_id: "space:inventado" },
    { view: "proyecto", project_id: "project:inventado" },
    { view: "calendario", item_id: "item:inventado" },
  ]) {
    const result = await navigate.run(args, context);
    assert.equal(result.section, "home");
    assert.match(result.spoken, /volví al inicio/);
    assert.equal(lastNavigation().section, "home");
  }
});

