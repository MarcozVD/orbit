import test from "node:test";
import assert from "node:assert/strict";
import {
  caseFile, controlReminder, controlReminderTag, hearingPreparation, judicialTerms,
  patientFollowup, scheduledEvents, studyLoad, upcomingStudyBlocks, weightedGrades,
} from "../src/lib/trade-engines.ts";
import { clientObligations, dianDueDate, dianTag } from "../src/lib/dian.ts";
import { addableModules, loadViewModules, saveViewModules, storageKey } from "../src/board/view-layout.ts";
import { tradeCatalog } from "../src/lib/trade-catalog.ts";
import { CATALOG } from "../src/board/sections.ts";

const today = "2026-12-11";
const task = (id, patch = {}) => ({
  id, title: id, kind: "task", status: "todo", space_id: "space:procesos", project_id: "p1",
  starts_at: null, ends_at: null, due_date: null, calculation_id: null, tags: [], depends_on: [],
  updated_at: "2026-12-01T00:00:00Z", ...patch,
});

test("radar keeps calculated and manual terms ordered, file uses next open term and actual activity", () => {
  const closed = task("closed", { kind: "deadline", due_date: "2026-12-10", status: "done" });
  const open = task("open", { kind: "deadline", due_date: "2026-12-14", calculation_id: "calc" });
  const action = task("act", { updated_at: "2026-12-11T00:00:00Z", due_date: "2026-12-11" });
  const cancelled = task("cancelled", { kind: "deadline", due_date: "2026-12-15", status: "cancelled" });
  const all = [open, cancelled, action, closed];
  assert.deepEqual(judicialTerms(all, today).map(({ item, days }) => [item.id, days]), [["closed", -1], ["open", 3]]);
  const file = caseFile(all, { id: "p1" }, today);
  assert.equal(file.next.item.calculation_id, "calc");
  assert.equal(file.activity[0], action);
  assert.equal(file.activity.includes(cancelled), false);
});

test("agenda keeps only scheduled hearings and preparation uses explicit task links", () => {
  const prep = task("prep");
  const hearing = task("hearing", {
    space_id: "space:audiencias", kind: "event", starts_at: "2026-12-12T09:00:00-05:00", depends_on: ["prep", "missing", "other"],
  });
  const other = task("other", { ...hearing, id: "other", space_id: "space:procesos" });
  assert.deepEqual(scheduledEvents([hearing, prep, other], today, "space:audiencias"), [hearing]);
  assert.deepEqual(hearingPreparation(hearing, [prep, other]), [prep]);
});

test("weighted grade uses course scale and distinguishes an impossible target", () => {
  const result = weightedGrades([{ grade: 3, weight: 40 }, { grade: 4, weight: 30 }], 30, 3.5, 5);
  assert.ok(Math.abs(result.average - 24 / 7) < 1e-9);
  assert.ok(Math.abs(result.required - 11 / 3) < 1e-9);
  assert.equal(weightedGrades([{ grade: 2, weight: 95 }], 5, 3, 5).possible, false);
  assert.equal(weightedGrades([{ grade: 4, weight: 100 }], 0, 3, 5).required, 0);
  assert.equal(weightedGrades([{ grade: 4, weight: 60 }], 30, 3, 5), null);
  assert.equal(weightedGrades([{ grade: 6, weight: 70 }], 30, 3, 5), null);
});

test("weekly load counts overlaps once, flags missing estimates and includes blocks created by T36", () => {
  const a = task("a", { kind: "event", starts_at: "2026-12-11T08:00:00", ends_at: "2026-12-11T10:00:00" });
  const b = task("b", { kind: "time_block", starts_at: "2026-12-11T09:30:00", ends_at: "2026-12-11T10:30:00", tags: ["plan"] });
  const c = task("c", { due_date: today, estimated_minutes: 45 });
  const d = task("d", { due_date: today });
  const load = studyLoad([a, b, c, d], today).find(({ date }) => date === today);
  assert.equal(load.scheduledMinutes, 150);
  assert.equal(load.estimatedMinutes, 45);
  assert.equal(load.missingEstimate, 1);
  assert.deepEqual(load.conflicts, [a, b]);
  assert.deepEqual(upcomingStudyBlocks([a, b], Date.parse("2026-12-11T08:00:00")).map(({ item, minutes }) => [item.id, minutes]), [["b", 60]]);
});

test("DIAN fixture verified against published calendar, validated_by: pending-accountant", () => {
  assert.equal(dianDueDate("iva-bimestral", 2026, "11-12", "4"), "2027-01-18");
  assert.equal(dianDueDate("iva-cuatrimestral", 2026, "01-04", "0"), "2026-05-26");
  assert.equal(dianDueDate("rst-anticipo", 2026, "03-04", "8"), "2026-06-22");
  assert.equal(dianDueDate("iva-bimestral", 2027, "11-12", "4"), null);
  assert.equal(dianDueDate("iva-bimestral", 2026, "11-12", "4-5"), null);
  const item = task("tax", { tags: [dianTag("iva-bimestral", 2026, "11-12", "4")] });
  const projects = [{ id: "p1" }, { id: "p2" }];
  const [client, missing] = clientObligations(projects, [item, task("generic", { due_date: today })], "2027-01-17");
  assert.equal(client.firstOpen.item, item);
  assert.equal(client.days, 1);
  assert.equal(missing.firstOpen, null);
});

test("control reminder schedules exactly 15 min ahead of event and detects an existing reminder", () => {
  const event = task("visit", { kind: "event", starts_at: "2026-12-12T10:00:00-05:00" });
  const reminder = task("reminder", { kind: "reminder", tags: [controlReminderTag(event.id)] });
  const now = Date.parse("2026-12-12T14:40:00Z");
  assert.equal(controlReminder(event, [], now).at, "2026-12-12T14:45:00.000Z");
  assert.equal(controlReminder(event, [reminder], now).scheduled, reminder);
  assert.equal(controlReminder(event, [], Date.parse("2026-12-12T14:46:00Z")).at, null);
  const pending = task("followup", { space_id: "space:controles", due_date: today });
  const complete = task("done", { space_id: "space:controles", status: "done" });
  const [row] = patientFollowup([pending, complete, reminder], [{ id: "p1" }]);
  assert.deepEqual(row.pending, [pending]);
  assert.equal(row.completed, 1);
});

test("profile packages publish known distinct modules and old layouts gain their tools once", () => {
  const ids = ["lawyer", "student", "accountant", "doctor"].map((trade) => `profile:${trade}`);
  const modules = ids.flatMap((id) => {
    const catalog = tradeCatalog(id);
    assert.ok(catalog.default_menu.includes("today"));
    for (const key of catalog.trade_modules) {
      assert.ok(CATALOG.includes(key));
      assert.ok(addableModules(id).includes(key));
    }
    return catalog.trade_modules;
  });
  assert.equal(new Set(modules).size, modules.length);
  assert.ok(!addableModules("profile:lawyer").includes("required-grade"));
  const map = new Map();
  const store = { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) };
  const key = storageKey(ids[0], "today");
  const custom = { id: "own", params: { module: "detail" }, size: "S" };
  store.setItem(key, JSON.stringify({ version: 2, modules: [custom] }));
  const migrated = loadViewModules(store, ids[0], "today");
  assert.deepEqual(migrated.map(({ params }) => params.module), ["detail", "judicial-terms", "case-file", "hearing-prep", "calculator"]);
  const removed = migrated.slice(0, 3);
  saveViewModules(store, ids[0], "today", removed);
  assert.deepEqual(loadViewModules(store, ids[0], "today"), removed);
});

test("the formula menu is limited to profiles with formulas, without removing saved modules", () => {
  assert.ok(addableModules("profile:doctor").includes("tradecalc"));
  for (const id of ["profile:lawyer", "profile:accountant", "profile:student", "profile:developer", null]) {
    assert.ok(!addableModules(id).includes("tradecalc"));
  }
  const saved = [{ id: "tradecalc", params: { module: "tradecalc" }, size: "L" }];
  const store = { getItem: () => JSON.stringify({ version: 3, modules: saved }) };
  assert.deepEqual(loadViewModules(store, "profile:lawyer", "inbox"), saved);
});
