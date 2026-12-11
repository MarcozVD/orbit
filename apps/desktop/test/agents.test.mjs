import assert from "node:assert/strict";
import { test } from "node:test";
import { activityTasks, filterAgentActivity, groupTasks, kanbanTasks, questionsByAgent, runsByAgent, sortQuestions, STATUS_ORDER } from "../src/lib/agents.ts";
import { matchProfile } from "../src/lib/trade.ts";

const task = (id, title, status) => ({ id, title, status });

test("tasks are grouped by status in the fixed order, empty groups dropped", () => {
  const groups = groupTasks([task("a", "T10 b", "done"), task("b", "T2 a", "in_progress"), task("c", "T10 a", "done")]);
  assert.deepEqual(groups.map((g) => g.status), ["in_progress", "done"]);
  assert.deepEqual(groups[1].tasks.map((t) => t.id), ["c", "a"]);
  assert.ok(STATUS_ORDER.indexOf("in_progress") < STATUS_ORDER.indexOf("done"));
});

test("runs per agent: newest first, limited, most recently active agent first", () => {
  const run = (id, agent, at) => ({ id, agent_id: agent, agent_name: agent.toUpperCase(), started_at: at });
  const out = runsByAgent([run("1", "a", "2026-12-10T10:00:00Z"), run("2", "b", "2026-12-10T12:00:00Z"), run("3", "a", "2026-12-10T11:00:00Z"), run("4", "a", "2026-12-10T09:00:00Z")], 2);
  assert.deepEqual(out.map((a) => a.agentId), ["b", "a"]);
  assert.deepEqual(out[1].runs.map((r) => r.id), ["3", "1"]);
});

test("questions: pending first (oldest first), then answered newest first", () => {
  const q = (id, state, at) => ({ id, state, asked_at: at });
  const out = sortQuestions([q("a1", "answered", "2026-12-10T08:00:00Z"), q("p2", "pending", "2026-12-10T10:00:00Z"), q("a2", "answered", "2026-12-10T09:00:00Z"), q("p1", "pending", "2026-12-10T07:00:00Z")]);
  assert.deepEqual(out.map((x) => x.id), ["p1", "p2", "a2", "a1"]);
});

const profiles = [
  { id: "profile:lawyer", name: "Abogado", available: true },
  { id: "profile:student", name: "Estudiante de ingeniería de sistemas", available: true },
  { id: "profile:accountant", name: "Contador", available: false },
];

test("trade match by words, no LLM", () => {
  assert.equal(matchProfile("soy abogada litigante", profiles).id, "profile:lawyer");
  assert.equal(matchProfile("Estudio ingeniería, soy estudiante", profiles).id, "profile:student");
  assert.equal(matchProfile("ABOGADO", profiles).id, "profile:lawyer");
});

test("trade match never offers what is not available or not there", () => {
  assert.equal(matchProfile("soy contador", profiles), null);
  assert.equal(matchProfile("soy panadero", profiles), null);
  assert.equal(matchProfile("   ", profiles), null);
});

test("Kanban keeps the five most recently completed tasks on the board", () => {
  const done = Array.from({ length: 7 }, (_, i) => ({
    id: `done-${i}`, kind: "task", status: "done", title: `T${20 - i}`,
    updated_at: `2026-12-11T0${i}:00:00Z`,
  }));
  const board = kanbanTasks([
    ...done, { ...done[0], id: "paused", status: "blocked" }, { ...done[6], id: "cancelled", status: "cancelled" },
    { ...done[6], id: "plan", status: "backlog" },
  ]);
  assert.deepEqual(board.columns.map((column) => column.tasks.map(({ id }) => id)), [
    ["plan"], ["paused"], ["done-6", "done-5", "done-4", "done-3", "done-2"],
  ]);
  assert.equal(board.columns[2].count, 7);
  assert.deepEqual(board.history.map(({ id }) => id), ["cancelled", "done-1", "done-0"]);
});

test("agent activity follows ownership, linked runs and the actual question asker", () => {
  const asker = { id: "bridge:first", name: "Equipo" };
  const other = { id: "bridge:second", name: "Equipo" };
  const bridgeTask = { id: "bridge", kind: "task", source: "bridge", project_id: "one" };
  const linked = { id: "linked", kind: "task", source: "manual", project_id: "two" };
  const personal = { id: "personal", kind: "task", source: "manual" };
  const runs = [{ item_id: "linked", agent_id: asker.id, project_id: "two" }];
  const questions = [
    { from: asker, state: "answered", asked_at: "2026-12-10T10:00:00Z", project_id: "one" },
    { from: asker, state: "pending", asked_at: "2026-12-11T10:00:00Z", project_id: "two" },
    { from: other, state: "pending", asked_at: "2026-12-11T11:00:00Z", project_id: "two" },
  ];
  const items = activityTasks([bridgeTask, linked, personal], runs);
  assert.deepEqual(items, [bridgeTask, linked]);
  const data = { items, runs, questions };
  assert.deepEqual(filterAgentActivity(data, "agent", asker.id), { items: [linked], runs, questions: questions.slice(0, 2) });
  assert.deepEqual(filterAgentActivity(data, "project", "one").questions, questions.slice(0, 1));
  assert.deepEqual(questionsByAgent(questions).map(({ id, entries }) => [id, entries.map((question) => question.state)]), [
    [asker.id, ["pending", "answered"]], [other.id, ["pending"]],
  ]);
});
