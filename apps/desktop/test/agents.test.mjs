import assert from "node:assert/strict";
import { test } from "node:test";
import { groupTasks, runsByAgent, sortQuestions, STATUS_ORDER } from "../src/lib/agents.ts";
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
