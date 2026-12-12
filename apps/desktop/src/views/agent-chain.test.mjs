/** T56: the five agents' chain, the proposal from the planner and the honest failures. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEvent, failureFor, handoffTo, isDocument, proposalFrom, SAMPLE_DOCUMENT, startRun, toCreateItem } from "./agent-chain.ts";
import { simulatedEvents } from "../components/agent-run.ts";

const play = (scenario) => simulatedEvents(scenario, new Date(2026, 11, 11)).reduce((run, [, event]) => applyEvent(run, event), startRun(SAMPLE_DOCUMENT, true));

test("the chain goes waiting → working → done per agent and keeps the model, tokens and time", () => {
  let run = startRun("uno dos tres", true);
  assert.deepEqual(run.steps.map((s) => s.state), ["waiting", "waiting", "waiting", "waiting"]);
  assert.equal(run.words, 3);
  run = applyEvent(run, { type: "step", step: 1, agent: "lector", status: "running", summary: "", tokens_in: 0, tokens_out: 0, ms: 0, cached: false });
  assert.equal(run.steps[0].state, "working");
  run = applyEvent(run, { type: "step", step: 1, agent: "lector", status: "done", summary: "2 fechas", model: "flash", tokens_in: 10, tokens_out: 5, ms: 900, cached: false });
  assert.deepEqual([run.steps[0].state, run.steps[0].summary, run.steps[0].model, run.steps[0].tokensIn + run.steps[0].tokensOut, run.steps[0].ms], ["done", "2 fechas", "flash", 15, 900]);
  assert.equal(run.steps[1].state, "waiting");
  // An unknown agent changes nothing.
  assert.equal(applyEvent(run, { type: "step", step: 9, agent: "otro", status: "done", summary: "x", tokens_in: 0, tokens_out: 0, ms: 0, cached: false }), run);
});

test("the simulated run ends in a proposal of 3 and every agent is done", () => {
  const run = play("ok");
  assert.equal(run.phase, "proposal");
  assert.deepEqual(run.steps.map((s) => s.state), ["done", "done", "done", "done"]);
  assert.equal(run.proposal.length, 3);
  assert.deepEqual(run.proposal.map((p) => p.kind), ["task", "task", "time_block"]);
  assert.equal(run.totals.tokens, 2946 + 1467);
});

test("what each agent received is the previous summary, never the document", () => {
  const run = play("ok");
  assert.match(handoffTo(run, 0), /no se muestra/);
  assert.ok(!handoffTo(run, 0).includes("JUZGADO"));
  assert.equal(handoffTo(run, 1), run.steps[0].summary);
  for (const step of run.steps) assert.ok(!step.summary.includes("Se admite la demanda presentada"));
});

test("failures say what happened and how to fix it, without jargon", () => {
  assert.equal(play("keys").failure.kind, "keys");
  assert.equal(play("offline").failure.kind, "offline");
  const quota = play("quota");
  assert.equal(quota.phase, "failed");
  assert.equal(quota.failure.kind, "quota");
  assert.equal(quota.steps[1].state, "error");
  assert.equal(quota.steps[2].state, "waiting");
  for (const kind of [503, 429, 0, 413, 500]) {
    const f = failureFor(kind);
    assert.ok(f.title && f.body && f.fix);
    assert.doesNotMatch(`${f.title} ${f.body} ${f.fix}`, /\b(503|429|HTTP|SSE|token|API|stack)\b/i);
  }
});

test("the planner's actions are validated before they can become items (L4.2)", () => {
  const { items, skipped } = proposalFrom([
    { herramienta: "create_item", argumentos: { title: "Ok", space_id: "", due_date: "2026-12-20" } },
    { herramienta: "create_item", argumentos: { title: "Fecha mala", due_date: "20/12/2026" } },
    { herramienta: "create_item", argumentos: { title: "  " } },
    { herramienta: "borrar_todo", argumentos: { title: "x" } },
    { herramienta: "schedule_block", argumentos: { title: "Al revés", starts_at: "2026-12-20T11:00:00-05:00", ends_at: "2026-12-20T09:00:00-05:00" } },
    { herramienta: "schedule_reminder", argumentos: { title: "Llamar", at: "2026-12-19T09:00:00-05:00" } },
    "basura",
    null,
  ]);
  assert.deepEqual(items.map((i) => i.title), ["Ok", "Llamar"]);
  assert.equal(skipped, 6);
  assert.equal(proposalFrom("no es lista").items.length, 0);
  const many = proposalFrom(Array.from({ length: 30 }, (_, i) => ({ herramienta: "create_item", argumentos: { title: `T${i}` } })));
  assert.equal(many.items.length, 12);
});

test("a confirmed item is an assistant write in the chosen space", () => {
  const body = toCreateItem({ id: "p1", kind: "task", title: " Hola ", due_date: "2026-12-20", starts_at: null, ends_at: null }, "space:procesos");
  assert.equal(body.title, "Hola");
  assert.equal(body.space_id, "space:procesos");
  assert.equal(body.source, "assistant");
  assert.equal(body.status, "todo");
});

test("long or multi-line pasted text is a document; a short request is not", () => {
  assert.ok(isDocument(SAMPLE_DOCUMENT));
  assert.ok(!isDocument("audiencia el martes a las 9"));
  assert.ok(isDocument("Línea uno del auto que llega\nLínea dos con la fecha del traslado\nLínea tres con las partes\nLínea cuatro con la audiencia"));
});

test("late events after the run stopped are ignored", () => {
  const done = play("ok");
  assert.equal(applyEvent(done, { type: "error", message: "x", status: 500 }), done);
});
