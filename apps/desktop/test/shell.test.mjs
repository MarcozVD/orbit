import assert from "node:assert/strict";
import { test } from "node:test";

import { back, canBack, canForward, currentEntry, forward, prune, pushEntry, startHistory } from "../src/lib/nav-history.ts";
import { contextActions, isBrowserShortcut } from "../src/lib/kiosk.ts";
import { filterCommands } from "../src/lib/palette.ts";

const key = (k, mods = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });

test("history: push, back, forward and a repeat of the current view is ignored", () => {
  let h = startHistory({ section: "today" });
  assert.equal(canBack(h), false);
  h = pushEntry(h, { section: "inbox" });
  h = pushEntry(h, { section: "inbox" });
  h = pushEntry(h, { section: "calendar" });
  assert.equal(h.entries.length, 3);
  h = back(h);
  assert.equal(currentEntry(h).section, "inbox");
  assert.equal(canForward(h), true);
  h = forward(h);
  assert.equal(currentEntry(h).section, "calendar");
  assert.equal(canForward(h), false);
  assert.equal(forward(h), h, "forward at the end does nothing");
});

test("history: going somewhere after going back drops the forward entries", () => {
  let h = startHistory({ section: "today" });
  h = pushEntry(h, { section: "inbox" });
  h = pushEntry(h, { section: "calendar" });
  h = back(back(h));
  h = pushEntry(h, { section: "agents" });
  assert.deepEqual(h.entries.map((e) => e.section), ["today", "agents"]);
  assert.equal(canForward(h), false);
});

test("history: a question focus makes the same section a different entry; the list is capped", () => {
  let h = startHistory({ section: "agents" });
  h = pushEntry(h, { section: "agents", questionId: "q1" });
  assert.equal(h.entries.length, 2);
  for (let i = 0; i < 80; i++) h = pushEntry(h, { section: `project:${i}` });
  assert.equal(h.entries.length, 50);
  assert.equal(h.index, 49);
});

test("history: prune drops dead views and keeps the position sensible", () => {
  let h = startHistory({ section: "today" });
  h = pushEntry(h, { section: "project:gone" });
  h = pushEntry(h, { section: "calendar" });
  const p = prune(h, (s) => s !== "project:gone");
  assert.deepEqual(p.entries.map((e) => e.section), ["today", "calendar"]);
  assert.equal(currentEntry(p).section, "calendar");
  assert.equal(prune(h, () => false).entries[0].section, "today");
});

test("browser shortcuts are blocked, the app's and editing keys are not", () => {
  for (const [k, m] of [["F5", {}], ["r", { ctrlKey: true }], ["R", { ctrlKey: true, shiftKey: true }], ["p", { ctrlKey: true }], ["f", { ctrlKey: true }], ["+", { ctrlKey: true }], ["=", { ctrlKey: true }], ["-", { ctrlKey: true }], ["0", { ctrlKey: true }], ["F12", {}], ["I", { ctrlKey: true, shiftKey: true }], ["ArrowLeft", { altKey: true }], ["u", { metaKey: true }]]) {
    assert.equal(isBrowserShortcut(key(k, m)), true, `${k} ${JSON.stringify(m)}`);
  }
  for (const [k, m] of [["k", { ctrlKey: true }], ["j", { ctrlKey: true }], ["c", { ctrlKey: true }], ["v", { ctrlKey: true }], ["x", { ctrlKey: true }], ["a", { ctrlKey: true }], ["z", { ctrlKey: true }], ["Enter", {}], ["Escape", {}], ["Tab", {}], ["f", {}], ["r", {}]]) {
    assert.equal(isBrowserShortcut(key(k, m)), false, `${k} ${JSON.stringify(m)}`);
  }
});

test("the own context menu offers what fits the target", () => {
  // T77: the app's chrome gets no menu; selected text outside fields only offers Copiar.
  assert.deepEqual(contextActions({ editable: false, hasSelection: false, itemId: null }).map((a) => a.id), []);
  assert.deepEqual(contextActions({ editable: false, hasSelection: true, itemId: null }).map((a) => a.id), ["copy"]);
  assert.deepEqual(contextActions({ editable: true, hasSelection: true, itemId: null }).map((a) => a.id), ["cut", "copy", "paste", "selectAll"]);
  assert.deepEqual(contextActions({ editable: true, hasSelection: false, itemId: null }).map((a) => a.id), ["paste", "selectAll"]);
  assert.equal(contextActions({ editable: false, hasSelection: false, itemId: "i1" })[0].id, "openItem");
});

const commands = [
  { id: "today", title: "Inicio", group: "Ir a", keywords: ["hoy"] },
  { id: "calendar", title: "Calendario", group: "Ir a" },
  { id: "agents", title: "Agentes", group: "Ir a" },
  { id: "theme", title: "Cambiar tema", group: "Acciones", keywords: ["oscuro", "claro"] },
];

test("palette: empty shows all; words match title or keywords, ignoring accents and case", () => {
  assert.equal(filterCommands(commands, "").length, 4);
  assert.deepEqual(filterCommands(commands, "HOY").map((c) => c.id), ["today"]);
  assert.deepEqual(filterCommands(commands, "calen").map((c) => c.id), ["calendar"]);
  assert.deepEqual(filterCommands(commands, "tema oscuro").map((c) => c.id), ["theme"]);
  assert.deepEqual(filterCommands(commands, "zzz"), []);
  assert.deepEqual(filterCommands([{ id: "a", title: "Configuración", group: "g" }], "configuracion").map((c) => c.id), ["a"]);
});

test("palette: prefix matches come before the rest", () => {
  const list = [{ id: "x", title: "Nuevo calendario", group: "g" }, { id: "y", title: "Calendario", group: "g" }];
  assert.deepEqual(filterCommands(list, "cal").map((c) => c.id), ["y", "x"]);
});

import { buildStats, busyDays, entriesOn } from "../src/lib/summary.ts";

const actor = { kind: "person", id: "person", name: "Ana", simulated: false };
let n = 0;
const it = (over) => ({ id: `s${++n}`, kind: "task", title: "x", description: null, status: "todo", space_id: "s", project_id: null, assignee: null, starts_at: null, ends_at: null, due_date: null, calculation_id: null, estimated_minutes: null, priority: "medium", tags: [], depends_on: [], recurrence: null, source: "manual", created_by: actor, updated_by: actor, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", ...over });

test("the four figures of Hoy", () => {
  const items = [
    it({ due_date: "2026-12-12" }),
    it({ due_date: "2026-12-30" }),
    it({ due_date: "2026-12-05" }),
    it({ due_date: "2026-12-12", status: "done", updated_at: "2026-12-10T10:00:00Z" }),
    it({ kind: "time_block", starts_at: "2026-12-11T10:00:00Z", ends_at: "2026-12-11T11:00:00Z" }),
    it({ kind: "time_block", starts_at: "2026-12-11T12:00:00Z", ends_at: "2026-12-11T13:00:00Z", status: "cancelled" }),
  ];
  assert.deepEqual(buildStats(items, "2026-12-11"), { dueThisWeek: 2, plannedToday: 1, open: 3, doneThisWeek: 1 });
});

test("the agenda of a day lists events, blocks and due items in time order; busy days feed the dots", () => {
  const items = [
    it({ id: "due", due_date: "2026-12-11", title: "Vence" }),
    it({ id: "ev", kind: "event", starts_at: "2026-12-11T15:00:00Z", ends_at: "2026-12-11T16:00:00Z", title: "Audiencia" }),
    it({ id: "bl", kind: "time_block", starts_at: "2026-12-11T09:30:00Z", ends_at: "2026-12-11T10:30:00Z", title: "Repaso" }),
    it({ id: "other", due_date: "2026-12-12" }),
    it({ id: "gone", due_date: "2026-12-11", status: "cancelled" }),
  ];
  const entries = entriesOn(items, "2026-12-11");
  assert.deepEqual(entries.map((e) => [e.item.id, e.kind, e.time]), [["bl", "block", "09:30"], ["ev", "event", "15:00"], ["due", "due", ""]]);
  assert.deepEqual([...busyDays(items)].sort(), ["2026-12-11", "2026-12-12"]);
});
