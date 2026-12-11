import assert from "node:assert/strict";
import { test } from "node:test";
import { COLS, CATALOG, addBox, defaultBoxes, isBoardSection, loadBoxes, moveBox, nextBoxId, projectOf, removeBox, resetAllBoxes, resetBoxes, resizeBox, saveBoxes, spaceOf, stackOrder, storageKey, viewingKeys } from "../src/board/sections.ts";

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, m };
};
const mods = (boxes) => boxes.map((b) => b.params.module);

test("each section has its default board (D46)", () => {
  assert.deepEqual(mods(defaultBoxes("today")), ["plan", "due", "agenda", "chat"]);
  assert.deepEqual(mods(defaultBoxes("inbox")), ["inbox", "detail"]);
  assert.deepEqual(mods(defaultBoxes("calendar")), ["calendar", "due"]);
  assert.deepEqual(mods(defaultBoxes("agents")), ["agents", "detail"]);
  assert.deepEqual(mods(defaultBoxes("space:space:procesos")), ["kanban", "due", "list", "detail"]);
});

test("a space board is scoped to its space, a project board to its project and space", () => {
  const space = defaultBoxes("space:space:procesos");
  assert.equal(space[0].params.spaceId, "space:procesos");
  assert.equal(space[0].params.projectId, undefined);
  const project = defaultBoxes("project:project:perez", [{ id: "project:perez", space_id: "space:procesos" }]);
  assert.equal(project[0].params.projectId, "project:perez");
  assert.equal(project[0].params.spaceId, "space:procesos");
  assert.equal(spaceOf("space:x"), "x");
  assert.equal(projectOf("project:y"), "y");
  assert.ok(isBoardSection("calendar") && isBoardSection("space:x") && !isBoardSection("settings"));
});

test("default boxes fit the grid and do not overlap", () => {
  for (const section of ["today", "inbox", "calendar", "agents", "space:s", "project:p"]) {
    const boxes = defaultBoxes(section);
    for (const b of boxes) assert.ok(b.x >= 0 && b.x + b.w <= COLS, `${section}/${b.id} inside the grid`);
    for (const a of boxes) for (const c of boxes) {
      if (a === c) continue;
      const apart = a.x + a.w <= c.x || c.x + c.w <= a.x || a.y + a.h <= c.y || c.y + c.h <= a.y;
      assert.ok(apart, `${section}: ${a.id} and ${c.id} overlap`);
    }
  }
});

test("adding a module goes to the bottom with a unique id; removing takes it out", () => {
  let boxes = defaultBoxes("calendar");
  boxes = addBox(boxes, { module: "chat" });
  boxes = addBox(boxes, { module: "kanban", spaceId: "s" });
  boxes = addBox(boxes, { module: "kanban", spaceId: "t" });
  assert.deepEqual(boxes.map((b) => b.id).slice(2), ["chat", "kanban", "kanban:2"]);
  const bottom = Math.max(...defaultBoxes("calendar").map((b) => b.y + b.h));
  assert.equal(boxes.find((b) => b.id === "chat").y, bottom);
  assert.equal(removeBox(boxes, "chat").some((b) => b.id === "chat"), false);
  assert.equal(nextBoxId("list", ["list", "list:2"]), "list:3");
});

test("size presets and keyboard moves stay inside the grid", () => {
  let boxes = [{ id: "a", params: { module: "list" }, x: 9, y: 4, w: 3, h: 5 }];
  boxes = resizeBox(boxes, "a", "L");
  assert.equal(boxes[0].w, 8);
  assert.ok(boxes[0].x + boxes[0].w <= COLS);
  boxes = resizeBox(boxes, "a", "full");
  assert.deepEqual([boxes[0].x, boxes[0].w, boxes[0].h], [0, 12, 13]);
  boxes = [{ id: "a", params: { module: "list" }, x: 0, y: 0, w: 6, h: 5 }];
  assert.equal(moveBox(boxes, "a", "left")[0].x, 0);
  assert.equal(moveBox(boxes, "a", "up")[0].y, 0);
  assert.equal(moveBox(boxes, "a", "right")[0].x, 1);
  assert.equal(moveBox(moveBox(boxes, "a", "right"), "a", "right").length, 1);
  assert.equal(moveBox(boxes, "a", "down")[0].y, 2);
  assert.equal(moveBox([{ ...boxes[0], x: 6 }], "a", "right")[0].x, 6);
});

test("narrow windows read the boxes top to bottom, left to right", () => {
  const order = stackOrder(defaultBoxes("today")).map((b) => b.id);
  assert.deepEqual(order, ["plan", "due", "agenda", "chat"]);
});

test("boards are saved per profile and per section", () => {
  const store = fakeStore();
  const boxes = addBox(defaultBoxes("calendar"), { module: "chat" });
  saveBoxes(store, "profile:lawyer", "calendar", boxes);
  assert.deepEqual(loadBoxes(store, "profile:lawyer", "calendar"), boxes);
  assert.equal(loadBoxes(store, "profile:lawyer", "today"), null);
  assert.equal(loadBoxes(store, "profile:student", "calendar"), null);
  assert.equal(storageKey("profile:lawyer", "space:s"), "orbit.board.profile:lawyer.space:s");
  resetBoxes(store, "profile:lawyer", "calendar");
  assert.equal(loadBoxes(store, "profile:lawyer", "calendar"), null);
});

test("coming back to a section finds the added modules again", () => {
  const store = fakeStore();
  saveBoxes(store, "p", "calendar", addBox(addBox(defaultBoxes("calendar"), { module: "chat" }), { module: "kanban", spaceId: "s" }));
  const again = loadBoxes(store, "p", "calendar");
  assert.deepEqual(mods(again), ["calendar", "due", "chat", "kanban"]);
});

test("corrupt or foreign saved data is ignored", () => {
  const store = fakeStore();
  store.setItem(storageKey("p", "today"), "{nope");
  assert.equal(loadBoxes(store, "p", "today"), null);
  store.setItem(storageKey("p", "today"), JSON.stringify({ boxes: [{ id: "x", x: 0, y: 0, w: 1, h: 1, params: { module: "nonsense" } }] }));
  assert.equal(loadBoxes(store, "p", "today"), null);
  store.setItem(storageKey("p", "today"), JSON.stringify({ boxes: "no" }));
  assert.equal(loadBoxes(store, "p", "today"), null);
});

test("resetting every board of a profile leaves the others", () => {
  const store = fakeStore();
  saveBoxes(store, "a", "today", defaultBoxes("today"));
  saveBoxes(store, "a", "inbox", defaultBoxes("inbox"));
  saveBoxes(store, "b", "today", defaultBoxes("today"));
  store.setItem("orbit.dark", "1");
  resetAllBoxes(store, "a");
  assert.equal(loadBoxes(store, "a", "today"), null);
  assert.equal(loadBoxes(store, "a", "inbox"), null);
  assert.notEqual(loadBoxes(store, "b", "today"), null);
  assert.equal(store.getItem("orbit.dark"), "1");
});

test("viewing keys and the catalogue", () => {
  assert.deepEqual(viewingKeys([{ module: "kanban", spaceId: "s" }, { module: "calendar" }, { module: "plan" }, { module: "detail" }]).sort(), ["list", "space:s", "today"]);
  assert.deepEqual(viewingKeys([]), []);
  assert.equal(new Set(CATALOG).size, CATALOG.length);
  assert.ok(CATALOG.includes("chat") && CATALOG.includes("calculator"));
});
