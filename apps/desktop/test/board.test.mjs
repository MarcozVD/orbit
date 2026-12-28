import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOG, MODULE_TITLES, isBoardSection, projectOf, spaceOf, viewingKeys } from "../src/board/sections.ts";
import { ADDABLE, MODULE_META, SIZE_HEIGHT, addViewModule, defaultViewModules, legacyKey, loadViewModules, migrateLegacyBoxes, modulesInSlot, moveViewModule, nextModuleId, removeViewModule, resetAllViews, resetViewModules, resizeViewModule, saveViewModules, slotOf, storageKey, tabsFor, themeModules, toggleViewModule } from "../src/board/view-layout.ts";

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, m };
};
const mods = (list) => list.map((m) => m.params.module);

test("section keys", () => {
  assert.equal(spaceOf("space:space:procesos"), "space:procesos");
  assert.equal(projectOf("project:project:perez"), "project:perez");
  assert.equal(spaceOf("today"), null);
  assert.equal(isBoardSection("today") && isBoardSection("space:x") && isBoardSection("project:x"), true);
  assert.equal(isBoardSection("settings"), false);
});

test("every view has its tabs: one theme each, a space or project has board, list and due", () => {
  assert.deepEqual(tabsFor("today").map((t) => t.id), ["summary"]);
  assert.deepEqual(tabsFor("calendar").map((t) => t.id), ["agenda", "month"]);
  assert.deepEqual(tabsFor("inbox").map((t) => t.id), ["inbox"]);
  assert.deepEqual(tabsFor("agents").map((t) => t.id), ["agents"]);
  // T50 Q28: Tabla and Cronograma join Tablero and Lista.
  assert.deepEqual(tabsFor("space:s1").map((t) => t.id), ["board", "list", "table", "timeline", "due"]);
  assert.deepEqual(tabsFor("project:p1").map((t) => t.id), ["board", "list", "table", "timeline", "due"]);
  assert.deepEqual(tabsFor("settings"), []);
});

test("default modules: a few per view, never the theme itself", () => {
  assert.deepEqual(mods(defaultViewModules("today")), []);
  assert.deepEqual(mods(defaultViewModules("calendar")), ["due"]);
  for (const section of ["inbox", "space:s", "project:p", "agents"]) {
    assert.deepEqual(mods(defaultViewModules(section)), []);
  }
  for (const section of ["today", "inbox", "calendar", "agents", "space:s", "project:p"]) {
    for (const m of defaultViewModules(section)) assert.equal(themeModules(section).includes(m.params.module), false, `${section}: ${m.id}`);
  }
});

test("lawyer Hoy gains the calculator once, keeps Detail and respects later removal", () => {
  const store = fakeStore();
  const id = "profile:lawyer";
  const detail = { id: "detail", size: "S", params: { module: "detail" } };
  const key = storageKey(id, "today");
  store.setItem(key, JSON.stringify({ version: 3, modules: [detail] }));
  const migrated = loadViewModules(store, id, "today");
  assert.deepEqual(mods(migrated), ["detail", "calculator"]);
  assert.deepEqual(migrated[0], { ...detail, collapsed: true });
  store.setItem(key, JSON.stringify({ version: 3, modules: migrated }));
  assert.deepEqual(loadViewModules(store, id, "today"), migrated);
  saveViewModules(store, id, "today", removeViewModule(migrated, "calculator"));
  assert.deepEqual(loadViewModules(store, id, "today"), [migrated[0]]);
  resetViewModules(store, id, "today");
  assert.equal(loadViewModules(store, id, "today"), null);
  assert.ok(mods(defaultViewModules("today", { id, kind: "lawyer" })).includes("calculator"));
  for (const [profile, section] of [["profile:doctor", "today"], [id, "space:s"]]) {
    store.setItem(storageKey(profile, section), JSON.stringify({ version: 3, modules: [detail] }));
    assert.deepEqual(loadViewModules(store, profile, section), [{ ...detail, ...(section === "today" ? { collapsed: true } : {}) }]);
  }
});

test("each module has a slot and a preset size; wide ones take the strip", () => {
  for (const key of CATALOG) {
    assert.ok(MODULE_META[key], key);
    assert.ok(["side", "bottom"].includes(slotOf(key)), key);
    assert.ok(SIZE_HEIGHT[MODULE_META[key].size] > 0, key);
  }
  assert.equal(slotOf("matrix"), "bottom");
  assert.equal(slotOf("week"), "bottom");
  assert.equal(slotOf("semaphore"), "bottom", "T50 Q26: the semaphore goes under the plan of the day");
  assert.equal(ADDABLE.includes("chat"), false, "T50: the chat lives in the assistant panel only");
  assert.ok(ADDABLE.every((k) => CATALOG.includes(k) && MODULE_TITLES[k]));
});

test("Hoy starts folded and a new module opens, with independent state per view and profile", () => {
  const store = fakeStore();
  const profile = { id: "profile:lawyer", kind: "lawyer" };
  const initial = defaultViewModules("today", profile);
  assert.ok(initial.every(m => m.collapsed));
  const opened = toggleViewModule(initial, "calculator");
  assert.equal(opened.find(m => m.id === "calculator").collapsed, false);
  assert.ok(initial.find(m => m.id === "calculator").collapsed);
  const added = addViewModule(opened, { module: "detail" });
  assert.equal(added.at(-1).collapsed, false);
  saveViewModules(store, profile.id, "today", added);
  assert.deepEqual(loadViewModules(store, profile.id, "today"), added);
  assert.equal(loadViewModules(store, profile.id, "inbox"), null);
  assert.equal(loadViewModules(store, "profile:student", "today"), null);
  resetViewModules(store, profile.id, "today");
  assert.equal(loadViewModules(store, profile.id, "today"), null);
});

test("migration folds saved Hoy once without restoring removed modules or changing order", () => {
  const store = fakeStore();
  const id = "profile:lawyer";
  const key = storageKey(id, "today");
  const modules = [{ id: "detail", params: { module: "detail" }, size: "S" }, { id: "agenda", params: { module: "agenda" }, size: "L" }];
  store.setItem(key, JSON.stringify({ version: 4, modules }));
  const migrated = loadViewModules(store, id, "today");
  assert.deepEqual(migrated, modules.map(m => ({ ...m, collapsed: true })));
  const opened = toggleViewModule(migrated, "detail");
  saveViewModules(store, id, "today", opened);
  assert.equal(JSON.parse(store.getItem(key)).version, 5);
  assert.deepEqual(loadViewModules(store, id, "today"), opened);
  store.setItem(key, JSON.stringify({ version: 6, modules: opened }));
  assert.deepEqual(loadViewModules(store, id, "today"), opened);
  saveViewModules(store, id, "today", opened);
  assert.equal(JSON.parse(store.getItem(key)).version, 6);
});

test("adding places the module in its slot with its preset size, with a unique id", () => {
  let list = defaultViewModules("calendar");
  list = addViewModule(list, { module: "week" });
  list = addViewModule(list, { module: "due" });
  assert.deepEqual(list.map((m) => m.id), ["due", "week", "due:2"]);
  assert.equal(list[1].size, MODULE_META.week.size);
  assert.deepEqual(modulesInSlot(list, "bottom").map((m) => m.id), ["week"]);
  assert.deepEqual(modulesInSlot(list, "side").map((m) => m.id), ["due", "due:2"]);
  assert.equal(nextModuleId("due", ["due", "due:2"]), "due:3");
});

test("resize, move among the slot and remove", () => {
  let list = addViewModule(addViewModule([], { module: "due" }), { module: "projects" });
  list = addViewModule(list, { module: "week" });
  assert.equal(resizeViewModule(list, "due", "L")[0].size, "L");
  assert.deepEqual(moveViewModule(list, "projects", "up").map((m) => m.id), ["projects", "due", "week"]);
  assert.deepEqual(moveViewModule(list, "due", "up").map((m) => m.id), ["due", "projects", "week"], "first stays first");
  assert.deepEqual(moveViewModule(list, "week", "down").map((m) => m.id), ["due", "projects", "week"], "only one in its slot");
  assert.deepEqual(moveViewModule(list, "week", "up", true).map((m) => m.id), ["due", "week", "projects"]);
  assert.deepEqual(removeViewModule(list, "projects").map((m) => m.id), ["due", "week"]);
});

test("coming back to a view finds the added modules again", () => {
  const store = fakeStore();
  saveViewModules(store, "p", "calendar", addViewModule(defaultViewModules("calendar"), { module: "projects" }));
  assert.deepEqual(mods(loadViewModules(store, "p", "calendar")), ["due", "projects"]);
  resetViewModules(store, "p", "calendar");
  assert.equal(loadViewModules(store, "p", "calendar"), null);
});

test("an old free board is converted once: theme modules go, the extras stay with their scope", () => {
  const store = fakeStore();
  const legacy = { version: 1, boxes: [
    { id: "kanban", x: 0, y: 0, w: 8, h: 13, params: { module: "kanban", spaceId: "s" } },
    { id: "due", x: 8, y: 0, w: 4, h: 7, params: { module: "due", spaceId: "s" } },
    { id: "list", x: 0, y: 13, w: 8, h: 10, params: { module: "list" } },
    { id: "chat", x: 8, y: 7, w: 4, h: 16, params: { module: "chat" } },
    { id: "bad", x: 0, y: 0, w: 1, h: 1, params: { module: "nonsense" } },
  ] };
  store.setItem(legacyKey("p", "space:s"), JSON.stringify(legacy));
  const migrated = loadViewModules(store, "p", "space:s");
  // The old Chat box becomes the Detail block (T50 Q26).
  assert.deepEqual(migrated.map((m) => [m.id, m.params.module]), [["due", "due"], ["detail", "detail"]]);
  assert.equal(migrated[0].params.spaceId, "s");
  assert.equal(migrateLegacyBoxes("today", "no"), null);
});

test("a saved Hoy that still has the Chat block gets Detail in its place, never twice", () => {
  const store = fakeStore();
  const chat = { id: "chat", size: "L", params: { module: "chat" } };
  const agenda = { id: "agenda", size: "M", params: { module: "agenda" } };
  saveViewModules(store, "p", "today", [agenda, chat]);
  assert.deepEqual(mods(loadViewModules(store, "p", "today")), ["agenda", "detail"]);
  saveViewModules(store, "p", "today", [agenda, chat, { id: "detail", size: "L", params: { module: "detail" } }]);
  assert.deepEqual(mods(loadViewModules(store, "p", "today")), ["agenda", "detail"]);
});

test("corrupt or foreign saved data never breaks the start: the defaults are used", () => {
  const store = fakeStore();
  store.setItem(storageKey("p", "today"), "{nope");
  assert.equal(loadViewModules(store, "p", "today"), null);
  store.setItem(storageKey("p", "today"), JSON.stringify({ modules: [{ id: "x", size: "M", params: { module: "nonsense" } }] }));
  assert.equal(loadViewModules(store, "p", "today"), null);
  store.setItem(storageKey("p", "today"), JSON.stringify({ modules: [{ id: "x", size: "XL", params: { module: "chat" } }] }));
  assert.equal(loadViewModules(store, "p", "today"), null);
  store.removeItem(storageKey("p", "today"));
  store.setItem(legacyKey("p", "today"), "{also nope");
  assert.equal(loadViewModules(store, "p", "today"), null);
});

test("resetting every view of a profile leaves the others and unrelated keys", () => {
  const store = fakeStore();
  saveViewModules(store, "a", "today", defaultViewModules("today"));
  saveViewModules(store, "a", "inbox", defaultViewModules("inbox"));
  saveViewModules(store, "b", "today", defaultViewModules("today"));
  store.setItem(legacyKey("a", "calendar"), "{}");
  store.setItem("orbit.dark", "1");
  resetAllViews(store, "a");
  assert.equal(loadViewModules(store, "a", "today"), null);
  assert.equal(loadViewModules(store, "a", "inbox"), null);
  assert.equal(store.getItem(legacyKey("a", "calendar")), null);
  assert.notEqual(loadViewModules(store, "b", "today"), null);
  assert.equal(store.getItem("orbit.dark"), "1");
});

test("viewing keys and the catalogue", () => {
  assert.deepEqual(viewingKeys([{ module: "kanban", spaceId: "s" }, { module: "calendar" }, { module: "plan" }, { module: "detail" }]).sort(), ["list", "space:s", "today"]);
  assert.deepEqual(viewingKeys([]), []);
  assert.equal(new Set(CATALOG).size, CATALOG.length);
  assert.ok(CATALOG.includes("chat") && CATALOG.includes("calculator"));
});
