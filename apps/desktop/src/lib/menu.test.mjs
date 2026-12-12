/** Sidebar menu per profile (T45 inside T42): defaults by trade, saved changes, home always first. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { addView, loadMenu, moveView, removeView, saveMenu } from "./menu.ts";

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
};

test("each trade starts with its own menu", () => {
  const store = memory();
  assert.deepEqual(loadMenu(store, "p1", "personal"), ["home", "today", "inbox", "calendar"]);
  assert.ok(loadMenu(store, "p2", "developer").includes("agents"));
  assert.ok(loadMenu(store, "p3", "accountant").includes("agents"));
  assert.ok(loadMenu(store, "profile:doctor", "custom").includes("agents"));
  assert.deepEqual(loadMenu(store, "p4", "unknown"), ["home", "today", "inbox", "calendar"]);
});

test("changes are kept per profile and home stays first", () => {
  const store = memory();
  let views = loadMenu(store, "p1", "personal");
  views = addView(views, "agents");
  views = removeView(views, "inbox");
  views = removeView(views, "home");
  saveMenu(store, "p1", views);
  assert.deepEqual(loadMenu(store, "p1", "personal"), ["home", "today", "calendar", "agents"]);
  assert.deepEqual(loadMenu(store, "p2", "personal"), ["home", "today", "inbox", "calendar"]);
});

test("a broken or foreign saved value falls back safely", () => {
  const store = memory();
  store.setItem("orbit.menu.p1", "{not json");
  assert.deepEqual(loadMenu(store, "p1", "personal"), ["home", "today", "inbox", "calendar"]);
  store.setItem("orbit.menu.p1", JSON.stringify(["calendar", "<script>", "calendar", 3]));
  assert.deepEqual(loadMenu(store, "p1", "personal"), ["home", "calendar"]);
});

test("moving never displaces home", () => {
  const views = ["home", "today", "inbox"];
  assert.deepEqual(moveView(views, "inbox", -1), ["home", "inbox", "today"]);
  assert.deepEqual(moveView(views, "today", -1), views);
  assert.deepEqual(moveView(views, "home", 1), views);
});
