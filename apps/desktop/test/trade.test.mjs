import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { evaluate, runFormula, substitute } from "../src/lib/formulas.ts";
import { buildEntityCard, buildMatrix, buildSemaphore, buildStudyPlan, buildWeek, initials, isPrivateEntity, mondayOf, shiftMonth, toneForDays } from "../src/lib/trade-modules.ts";

const data = JSON.parse(readFileSync(new URL("../src/data/trade-formulas.json", import.meta.url), "utf8"));
const formula = (id) => data.formulas.find((f) => f.id === id);

const actor = { kind: "person", id: "person", name: "Ana", simulated: false };
let n = 0;
const item = (over) => ({ id: `i${++n}`, kind: "task", title: "x", description: null, status: "todo", space_id: "s", project_id: "p1", assignee: null, starts_at: null, ends_at: null, due_date: null, calculation_id: null, estimated_minutes: null, priority: "medium", tags: [], depends_on: [], recurrence: null, source: "manual", created_by: actor, updated_by: actor, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", ...over });
const project = (id, name) => ({ id, name, description: null, space_id: "s", status: "active", progress: 0, next_due_date: null, created_by: actor, updated_by: actor, created_at: "", updated_at: "" });
const projects = [project("p1", "Pérez vs. Gómez"), project("p2", "López vs. Rivas")];
const TODAY = "2026-12-11"; // a Friday

// ── formulas ────────────────────────────────────────────────────────────────

test("the evaluator follows precedence, powers, unary minus and sqrt, and never runs code", () => {
  assert.equal(evaluate("2 + 3 * 4", {}), 14);
  assert.equal(evaluate("(2 + 3) * 4", {}), 20);
  assert.equal(evaluate("2 ^ 3 ^ 2", {}), 512);
  assert.equal(evaluate("-a + 10", { a: 4 }), 6);
  assert.equal(evaluate("sqrt(16) * 2", {}), 8);
  assert.throws(() => evaluate("1 / 0", {}), /cero/);
  assert.throws(() => evaluate("b + 1", {}), /Falta el valor/);
  assert.throws(() => evaluate("process.exit()", {}), /no permitido|inesperado|Falta/);
  assert.throws(() => evaluate("1 +", {}), /termina/);
});

test("substitute puts the values in the expression", () => {
  assert.equal(substitute("a * b", { a: 2, b: 3 }), "2 * 3");
});

test("OEE: 480 planned, 60 down, 1 min cycle, 360 made, 342 good", () => {
  const out = runFormula(formula("oee"), { planned: 480, downtime: 60, ideal_cycle: 1, total: 360, good: 342 });
  assert.equal(out.ok, true);
  // availability 420/480 = 0.875, performance 360/420 = 0.857, quality 342/360 = 0.95
  assert.ok(Math.abs(out.result.value - 71.25) < 0.01, String(out.result.value));
  assert.equal(out.steps.map((s) => s.id).join(), "run_time,availability,performance,quality,oee");
  assert.match(out.result.trace, /= 71,3|= 71,2/);
});

test("OEE rejects impossible data and warns above 100 % performance", () => {
  assert.equal(runFormula(formula("oee"), { planned: 480, downtime: 500, ideal_cycle: 1, total: 10, good: 9 }).ok, false);
  assert.equal(runFormula(formula("oee"), { planned: 480, downtime: 0, ideal_cycle: 1, total: 10, good: 11 }).ok, false);
  const fast = runFormula(formula("oee"), { planned: 100, downtime: 0, ideal_cycle: 1, total: 150, good: 150 });
  assert.equal(fast.ok, true);
  assert.equal(fast.warnings.length, 1);
});

test("voltage drop: single phase, 20 A, 30 m, 4 mm², 220 V", () => {
  const out = runFormula(formula("voltage-drop"), { phase_factor: 2, current: 20, length: 30, section: 4, voltage: 220 });
  assert.equal(out.ok, true);
  // 2 * 0.0175 * 30 * 20 / 4 = 5.25 V -> 2.386 %
  assert.equal(out.steps[0].value, 5.25);
  assert.ok(Math.abs(out.result.value - 2.386) < 0.001);
  assert.equal(out.warnings.length, 0);
  const long = runFormula(formula("voltage-drop"), { phase_factor: 2, current: 20, length: 60, section: 4, voltage: 220 });
  assert.equal(long.warnings.length, 1);
});

test("dosing by weight: 20 kg, 15 mg/kg/day, 3 takes, 50 mg/mL", () => {
  const out = runFormula(formula("weight-dose"), { weight: 20, dose_per_kg: 15, takes: 3, concentration: 50 });
  assert.equal(out.ok, true);
  assert.equal(out.steps[0].value, 300);
  assert.equal(out.steps[1].value, 100);
  assert.equal(out.result.value, 2);
});

test("a missing or invalid input is reported, not computed", () => {
  const out = runFormula(formula("weight-dose"), { weight: 20 });
  assert.equal(out.ok, false);
  assert.ok(out.errors.length >= 3);
  assert.equal(runFormula(formula("weight-dose"), { weight: -1, dose_per_kg: 1, takes: 1, concentration: 1 }).ok, false);
});

test("every formula in the file cites its source and says its validation state", () => {
  assert.equal(data.formulas.length, 3);
  for (const f of data.formulas) {
    assert.ok(f.source.length > 10, f.id);
    assert.ok(f.validation.length > 10, f.id);
    assert.ok(f.steps.some((s) => s.id === f.result), f.id);
  }
});

// ── semáforo ────────────────────────────────────────────────────────────────

test("semáforo: one row per project, nearest open deadline, sorted by days", () => {
  const items = [
    item({ id: "a", project_id: "p1", due_date: "2026-12-30", title: "lejano" }),
    item({ id: "b", project_id: "p1", due_date: "2026-12-14", title: "cercano", calculation_id: "c1" }),
    item({ id: "c", project_id: "p2", due_date: "2026-12-12", title: "mañana" }),
    item({ id: "d", project_id: "p2", due_date: "2026-12-01", title: "hecho", status: "done" }),
  ];
  const rows = buildSemaphore(items, projects, TODAY);
  assert.deepEqual(rows.map((r) => [r.projectId, r.itemId, r.days, r.tone]), [["p2", "c", 1, "danger"], ["p1", "b", 3, "danger"]]);
  assert.equal(rows[1].openCount, 2);
  assert.equal(rows[1].hasCalculation, true);
});

test("semáforo tones: red up to 3 days, amber up to 14, green after; overdue is red", () => {
  assert.deepEqual([-5, 0, 3, 4, 14, 15].map(toneForDays), ["danger", "danger", "danger", "warn", "warn", "ok"]);
  assert.deepEqual(buildSemaphore([item({ due_date: "2026-12-01" })], projects, TODAY)[0].tone, "danger");
});

test("semáforo: projects without an open deadline do not appear", () => {
  assert.deepEqual(buildSemaphore([item({ due_date: null })], projects, TODAY), []);
  assert.deepEqual(buildSemaphore([item({ due_date: "2026-12-20", kind: "time_block" })], projects, TODAY), []);
});

// ── ficha 360 ───────────────────────────────────────────────────────────────

test("ficha 360 gathers deadlines, events, tasks and notes of one project", () => {
  const items = [
    item({ id: "d1", project_id: "p1", kind: "deadline", due_date: "2026-12-15" }),
    item({ id: "e1", project_id: "p1", kind: "event", starts_at: "2026-12-12T10:00:00Z", ends_at: "2026-12-12T11:00:00Z" }),
    item({ id: "n1", project_id: "p1", kind: "note", description: "llamar" }),
    item({ id: "t1", project_id: "p1", kind: "task" }),
    item({ id: "x", project_id: "p2", kind: "deadline", due_date: "2026-12-15" }),
    item({ id: "dn", project_id: "p1", kind: "task", status: "done" }),
  ];
  const card = buildEntityCard(items, projects[0], TODAY);
  assert.deepEqual(card.deadlines.map((d) => d.item.id), ["d1"]);
  assert.deepEqual(card.events.map((i) => i.id), ["e1"]);
  assert.deepEqual(card.notes.map((i) => i.id), ["n1"]);
  assert.deepEqual(card.tasks.map((i) => i.id).sort(), ["dn", "t1"]);
  assert.deepEqual([card.done, card.total], [1, 5]);
});

test("a patient is shown by initials by default (L4.10)", () => {
  assert.equal(initials("María Pérez Gómez"), "M. P. G.");
  assert.equal(initials(""), "");
  assert.equal(isPrivateEntity("paciente"), true);
  assert.equal(isPrivateEntity("Proceso"), false);
});

// ── semana académica ────────────────────────────────────────────────────────

test("the week starts on Monday and holds the blocks and the due dates of each day", () => {
  assert.equal(mondayOf("2026-12-11"), "2026-12-07");
  assert.equal(mondayOf("2026-12-13"), "2026-12-07");
  const items = [
    item({ id: "b1", kind: "time_block", project_id: "p1", starts_at: "2026-12-11T18:00:00Z", ends_at: "2026-12-11T19:30:00Z", status: "todo", title: "repaso" }),
    item({ id: "b2", kind: "time_block", project_id: "p1", starts_at: "2026-12-09T10:00:00Z", ends_at: "2026-12-09T11:00:00Z", status: "backlog" }),
    item({ id: "b3", kind: "time_block", project_id: "p1", starts_at: "2026-12-10T10:00:00Z", ends_at: "2026-12-10T11:00:00Z", status: "cancelled" }),
    item({ id: "far", kind: "time_block", project_id: "p1", starts_at: "2026-12-21T10:00:00Z", ends_at: "2026-12-21T11:00:00Z" }),
    item({ id: "ex", project_id: "p2", due_date: "2026-12-11", title: "parcial" }),
  ];
  const week = buildWeek(items, projects, TODAY);
  assert.equal(week.length, 7);
  assert.equal(week[0].date, "2026-12-07");
  assert.equal(week[4].isToday, true);
  assert.deepEqual(week[4].blocks.map((b) => [b.id, b.accepted]), [["b1", true]]);
  assert.deepEqual(week[2].blocks.map((b) => [b.id, b.accepted]), [["b2", false]]);
  assert.equal(week[3].blocks.length, 0, "cancelled blocks do not show");
  assert.deepEqual(week[4].due.map((d) => d.id), ["ex"]);
  assert.equal(buildWeek(items, projects, TODAY, 1)[0].date, "2026-12-14");
});

test("study plan: blocks from today on per subject, with the next deadline countdown", () => {
  const items = [
    item({ id: "b1", kind: "time_block", project_id: "p1", starts_at: "2026-12-11T18:00:00Z", ends_at: "2026-12-11T19:30:00Z" }),
    item({ id: "b2", kind: "time_block", project_id: "p1", starts_at: "2026-12-12T10:00:00Z", ends_at: "2026-12-12T11:00:00Z" }),
    item({ id: "past", kind: "time_block", project_id: "p1", starts_at: "2026-12-01T10:00:00Z", ends_at: "2026-12-01T11:00:00Z" }),
    item({ id: "ex", project_id: "p1", due_date: "2026-12-15", title: "parcial" }),
  ];
  const plan = buildStudyPlan(items, projects, TODAY);
  assert.equal(plan.length, 1);
  assert.deepEqual([plan[0].blocks, plan[0].minutes], [2, 150]);
  assert.deepEqual(plan[0].nextDue, { title: "parcial", date: "2026-12-15", days: 4 });
});

// ── matriz de obligaciones ──────────────────────────────────────────────────

test("matrix: rows are clients, columns months, and the cell state follows the items", () => {
  const items = [
    item({ id: "a", project_id: "p1", due_date: "2026-12-20" }),
    item({ id: "b", project_id: "p1", due_date: "2027-01-10", status: "done" }),
    item({ id: "c", project_id: "p2", due_date: "2026-11-30" }),
    item({ id: "d", project_id: "p2", due_date: "2026-11-15", status: "done" }),
  ];
  const m = buildMatrix(items, projects, TODAY, "2026-11", 4);
  assert.deepEqual(m.months, ["2026-11", "2026-12", "2027-01", "2027-02"]);
  const p1 = m.rows.find((r) => r.projectId === "p1");
  const p2 = m.rows.find((r) => r.projectId === "p2");
  assert.deepEqual(p1.cells.map((c) => c.state), ["pending", "pending", "done", "pending"]);
  assert.deepEqual(p1.cells.map((c) => c.items.length), [0, 1, 1, 0]);
  assert.equal(p2.cells[0].state, "overdue");
});

test("matrix without obligations is empty: nothing is filled in for the person", () => {
  assert.deepEqual(buildMatrix([], projects, TODAY, "2026-12").rows, []);
  assert.equal(shiftMonth("2026-11", 3), "2027-02");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
});

// ── tableros por oficio ─────────────────────────────────────────────────────

import { CATALOG, MODULE_TITLES, defaultBoxes } from "../src/board/sections.ts";

const mods = (boxes) => boxes.map((b) => b.params.module);

test("each trade gets its own Hoy board (D52)", () => {
  const board = (id, kind) => mods(defaultBoxes("today", [], [], { id, kind }));
  assert.deepEqual(board("profile:accountant", "accountant"), ["matrix", "entity", "semaphore", "plan", "kanban", "workflows"]);
  assert.deepEqual(board("profile:doctor", "custom"), ["entity", "semaphore", "agenda", "plan", "workflows"]);
  assert.ok(board("profile:student", "student").includes("week"));
  const lawyer = board("profile:lawyer", "lawyer");
  assert.ok(lawyer.includes("entity") && lawyer.includes("semaphore") && lawyer.includes("due") && lawyer.includes("workflows"));
  assert.deepEqual(mods(defaultBoxes("today")), ["plan", "due", "agenda", "chat"], "without a profile the generic board");
  assert.deepEqual(board("profile:other", "custom"), ["plan", "due", "agenda", "chat"]);
});

test("trade boards do not overlap and fit 12 columns", () => {
  for (const [id, kind] of [["profile:lawyer", "lawyer"], ["profile:student", "student"], ["profile:accountant", "accountant"], ["profile:doctor", "custom"]]) {
    const boxes = defaultBoxes("today", [], [], { id, kind });
    for (const b of boxes) assert.ok(b.x >= 0 && b.x + b.w <= 12, `${id} ${b.id} within columns`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], c = boxes[j];
      const overlap = a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
      assert.equal(overlap, false, `${id}: ${a.id} overlaps ${c.id}`);
    }
  }
});

test("the five trade modules are in the catalogue with a title", () => {
  for (const m of ["entity", "semaphore", "week", "matrix", "tradecalc", "workflows"]) {
    assert.ok(CATALOG.includes(m), m);
    assert.ok(MODULE_TITLES[m], m);
  }
});

test("patient names are masked to initials in every derived view (L4.10)", async () => {
  const { maskNames } = await import("../src/lib/trade-modules.ts");
  const ps = [project("p1", "María Pérez Gómez")];
  assert.equal(maskNames(ps, "paciente")[0].name, "M. P. G.");
  assert.equal(maskNames(ps, "proceso")[0].name, "María Pérez Gómez");
  assert.equal(ps[0].name, "María Pérez Gómez", "the source is not mutated");
});
