/**
 * The model proposes tool arguments; none is trusted (L4.2). These tests pin the rejection of
 * invalid arguments so a bad model answer can never become an action.
 *
 * Run with `pnpm --filter desktop test` (node --test + native TypeScript stripping).
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  computeDeadlineArgs,
  createItemArgs,
  findProjectArgs,
  scheduleBlockArgs,
  scheduleReminderArgs,
} from "./schemas.ts";

test("create_item requires a space_id", () => {
  const result = createItemArgs.safeParse({ title: "Recurso de reposición" });
  assert.equal(result.success, false);
});

test("create_item rejects unknown keys the model invented", () => {
  const result = createItemArgs.safeParse({
    title: "Recurso",
    space_id: "space:procesos",
    run_shell: "rm -rf /",
  });
  assert.equal(result.success, false);
});

test("create_item accepts a complete, valid item", () => {
  const result = createItemArgs.safeParse({
    title: "Recurso de reposición",
    space_id: "space:procesos",
    due_date: "2026-12-10",
    priority: "high",
  });
  assert.equal(result.success, true);
});

test("create_item rejects a malformed due_date", () => {
  const result = createItemArgs.safeParse({
    title: "Recurso",
    space_id: "space:procesos",
    due_date: "10/12/2026",
  });
  assert.equal(result.success, false);
});

test("compute_deadline rejects a non-ISO start date", () => {
  const result = computeDeadlineArgs.safeParse({ start_date: "mañana" });
  assert.equal(result.success, false);
});

test("compute_deadline accepts a rule-based request", () => {
  const result = computeDeadlineArgs.safeParse({
    start_date: "2026-12-07",
    rule_id: "co.cgp.318.reposicion",
  });
  assert.equal(result.success, true);
});

test("schedule_block rejects a block that ends before it starts", () => {
  const result = scheduleBlockArgs.safeParse({
    starts_at: "2026-12-10T10:00:00-05:00",
    ends_at: "2026-12-10T09:00:00-05:00",
  });
  assert.equal(result.success, false);
});

test("schedule_block accepts a forward block", () => {
  const result = scheduleBlockArgs.safeParse({
    starts_at: "2026-12-10T09:00:00-05:00",
    ends_at: "2026-12-10T10:00:00-05:00",
  });
  assert.equal(result.success, true);
});

test("find_project rejects an empty query", () => {
  const result = findProjectArgs.safeParse({ query: "" });
  assert.equal(result.success, false);
});

test("schedule_reminder needs exactly one of at or in_minutes", () => {
  assert.equal(scheduleReminderArgs.safeParse({ title: "Llamar" }).success, false);
  assert.equal(
    scheduleReminderArgs.safeParse({
      title: "Llamar",
      at: "2026-12-10T09:00:00-05:00",
      in_minutes: 2,
    }).success,
    false,
  );
});

test("schedule_reminder rejects non-ISO times and out-of-range minutes", () => {
  assert.equal(
    scheduleReminderArgs.safeParse({ title: "Llamar", at: "mañana a las 9" }).success,
    false,
  );
  assert.equal(scheduleReminderArgs.safeParse({ title: "Llamar", in_minutes: 0 }).success, false);
  assert.equal(scheduleReminderArgs.safeParse({ title: "Llamar", in_minutes: 2000 }).success, false);
});

test("schedule_reminder accepts a relative and an absolute time", () => {
  assert.equal(scheduleReminderArgs.safeParse({ title: "Llamar", in_minutes: 2 }).success, true);
  assert.equal(
    scheduleReminderArgs.safeParse({ title: "Llamar", at: "2026-12-11T09:00:00-05:00" }).success,
    true,
  );
});
