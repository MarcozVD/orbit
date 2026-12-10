import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultBoard, mainSpace, nextPanelId, loadLayout, saveLayout, resetLayout, storageKey, viewingKeys, CATALOG } from "../src/board/layouts.ts";

const spaces = [
  { id: "space:materias", profile_id: "profile:student", name: "Materias", order: 0, columns: [] },
  { id: "space:entregas", profile_id: "profile:student", name: "Entregas", order: 1, columns: [] },
  { id: "space:personal", profile_id: "profile:student", name: "Personal", order: 2, columns: [] },
];
const lawSpaces = [
  { id: "space:clientes", profile_id: "profile:lawyer", name: "Poderdantes", order: 1, columns: [] },
  { id: "space:procesos", profile_id: "profile:lawyer", name: "Procesos", order: 0, columns: [] },
];

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), m };
};

test("lawyer home board: deadlines, plan, agenda, then process board and detail", () => {
  const board = defaultBoard("lawyer", lawSpaces);
  assert.deepEqual(board.map((p) => p.params.module), ["due", "plan", "agenda", "kanban", "detail"]);
  assert.equal(board.find((p) => p.id === "kanban").params.spaceId, "space:procesos");
  assert.equal(board[0].placement, undefined);
  // every placement points at a panel that is created earlier (or the board edge)
  const seen = new Set();
  for (const p of board) {
    if (p.placement && p.placement.reference !== "root") assert.ok(seen.has(p.placement.reference), `${p.id} references ${p.placement.reference}`);
    seen.add(p.id);
  }
});

test("student home board: deliveries board, calendar and day plan", () => {
  const board = defaultBoard("student", spaces);
  assert.deepEqual(board.map((p) => p.params.module), ["kanban", "calendar", "plan"]);
  assert.equal(board[0].params.spaceId, "space:entregas");
  assert.equal(mainSpace("student", []), undefined);
});

test("panel ids stay unique when a module is added twice", () => {
  assert.equal(nextPanelId("kanban", []), "kanban");
  assert.equal(nextPanelId("kanban", ["kanban"]), "kanban:2");
  assert.equal(nextPanelId("kanban", ["kanban", "kanban:2"]), "kanban:3");
});

test("layout is saved per profile and restored", () => {
  const store = fakeStore();
  const layout = { grid: { root: {} }, panels: { due: {} } };
  saveLayout(store, "profile:lawyer", layout);
  assert.deepEqual(loadLayout(store, "profile:lawyer"), layout);
  assert.equal(loadLayout(store, "profile:student"), null);
  assert.ok(store.m.has(storageKey("profile:lawyer")));
  resetLayout(store, "profile:lawyer");
  assert.equal(loadLayout(store, "profile:lawyer"), null);
});

test("a corrupt saved layout is ignored instead of breaking the board", () => {
  const store = fakeStore();
  store.setItem(storageKey("p"), "{not json");
  assert.equal(loadLayout(store, "p"), null);
  store.setItem(storageKey("p"), "42");
  assert.equal(loadLayout(store, "p"), null);
});

test("viewing keys tell notices what is already on screen", () => {
  const keys = viewingKeys([{ module: "kanban", spaceId: "space:procesos" }, { module: "calendar" }, { module: "plan" }, { module: "detail" }]);
  assert.deepEqual(keys.sort(), ["list", "space:space:procesos", "today"].sort());
  assert.deepEqual(viewingKeys([]), []);
});

test("the catalogue offers every module once", () => {
  assert.equal(new Set(CATALOG).size, CATALOG.length);
  assert.ok(CATALOG.includes("calculator") && CATALOG.includes("detail"));
});
