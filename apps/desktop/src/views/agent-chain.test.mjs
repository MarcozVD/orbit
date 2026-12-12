/** T56: the five agents' chain, the proposal from the planner and the honest failures. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyAssistantIntent } from "../lib/assistant-intent.ts";
import { agentRoles, applyEvent, chainFrom, failureFor, failureFromMessage, outcomeNote, handoffTo, proposalFrom, SAMPLE_DOCUMENT, startRun, usesDevelopmentAgents, initialAgentsTab } from "./agent-chain.ts";
import { demoScenario, simulatedEvents } from "./agent-demo.ts";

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

test("the example and pasted excerpts use the same classifier as the main composer", () => {
  assert.equal(classifyAssistantIntent(SAMPLE_DOCUMENT, "paste").kind, "document");
  assert.equal(classifyAssistantIntent("audiencia el martes a las 9").kind, "chat");
  assert.equal(classifyAssistantIntent("Línea uno del auto que llega\nLínea dos con la fecha del traslado\nLínea tres con las partes\nLínea cuatro con la audiencia", "paste").kind, "clarification");
});

test("only the engineering profile sees the development team; the student stays with the assistant", () => {
  const catalog = JSON.parse(readFileSync(new URL("../../../../crates/store/data/profiles.json", import.meta.url), "utf8"));
  const profiles = catalog.filter(({ profile }) => profile.available).map(({ profile }) => profile);
  assert.deepEqual(profiles.filter(({ kind }) => usesDevelopmentAgents(kind)).map(({ id }) => id), ["profile:developer"]);
  for (const [id, expected] of [["lawyer", /procesos/], ["student", /materias/], ["accountant", /clientes/], ["doctor", /pacientes/]]) {
    const profile = profiles.find((profile) => profile.id === `profile:${id}`);
    assert.equal(usesDevelopmentAgents(profile.kind), false);
    const roles = agentRoles(profile.vocabulary);
    assert.equal(Object.keys(roles).length, 5);
    assert.match(roles.lector, expected);
  }
});

test("late events after the run stopped are ignored", () => {
  const done = play("ok");
  assert.equal(applyEvent(done, { type: "error", message: "x", status: 500 }), done);
});

const step = (n, agent, status, summary = "") => ({ type: "step", step: n, agent, status, summary, tokens_in: 10, tokens_out: 5, ms: 100, cached: false });
const snapshot = (over = {}) => ({ status: "idle", steps: [], error: null, result: null, proposal: null, outcomes: [], ...over });

test("the real chain (T55 agent state) maps to the view: running, proposal with the planner's indices, outcome", () => {
  assert.equal(chainFrom(snapshot(), 0, false).phase, "idle");
  const running = chainFrom(snapshot({ status: "running", steps: [step(1, "lector", "done", "2 fechas"), step(2, "sintetizador", "running")] }), 40, false);
  assert.equal(running.phase, "running");
  assert.equal(running.simulated, false);
  assert.equal(running.words, 40);
  assert.deepEqual(running.steps.map((s) => s.state), ["done", "working", "waiting", "waiting"]);
  const proposal = chainFrom(snapshot({
    status: "done",
    steps: [step(1, "lector", "done"), step(4, "planificador", "done")],
    result: { request_id: "r1", tokens_in: 100, tokens_out: 50, ms: 900 },
    proposal: { request_id: "r1", actions: [
      { herramienta: "compute_deadline", argumentos: { start_date: "2026-12-01" } },
      { herramienta: "create_item", argumentos: { title: "Contestar", space_id: "perfil-activo" } },
    ] },
  }), 40, false);
  assert.equal(proposal.phase, "proposal");
  assert.deepEqual(proposal.proposal.map((p) => [p.index, p.title]), [[1, "Contestar"]], "the index is the planner's, so the confirmation selects the right action");
  assert.equal(proposal.totals.tokens, 150);
  const partial = chainFrom(snapshot({ status: "done", outcomes: [{ index: 1, status: "applied" }, { index: 2, status: "failed", error: "Sin espacio" }] }), 40, false);
  assert.equal(partial.phase, "done");
  assert.equal(partial.created, 1);
  assert.match(partial.outcomeError, /^Creé 1 de 2: .*no se creó porque sin espacio\.$/);
  assert.equal(chainFrom(snapshot({ status: "done" }), 40, true).phase, "discarded");
});

test("without the agents service the view shows 'not connected' (503), quota as quota", () => {
  for (const message of [
    "El servicio local de agentes no responde. Reinicia Orbit.",
    "Abre Orbit de escritorio para usar los agentes locales.",
    "Falta una clave de modelo para los agentes.",
    null,
  ]) assert.equal(failureFromMessage(message).kind, "keys", String(message));
  assert.equal(failureFromMessage("Se agotó la cuota de agentes.").kind, "quota");
  assert.equal(failureFromMessage("El servicio de agentes no abrió la cadena.").kind, "unknown");
  const failed = chainFrom(snapshot({ status: "error", error: "El servicio local de agentes no responde. Reinicia Orbit.", steps: [step(1, "lector", "running")] }), 10, false);
  assert.equal(failed.phase, "failed");
  assert.equal(failed.failure.kind, "keys");
  assert.equal(failed.steps[0].state, "error");
});

test("the scripted demonstration only exists in development and only when asked for (P2 of #55)", () => {
  const storage = { getItem: () => "quota" };
  assert.equal(demoScenario(false, storage), null, "a production build never plays it");
  assert.equal(demoScenario(true, { getItem: () => null }), null, "development without the key runs the real chain");
  assert.equal(demoScenario(true, storage), "quota");
  assert.equal(demoScenario(true, { getItem: () => "otra" }), null);
});

test("'se creó 3 de 4': the view names the one that failed and why, and only it stays to retry", () => {
  const actions = [
    { herramienta: "create_item", argumentos: { title: "Contestar", space_id: "perfil-activo" } },
    { herramienta: "create_item", argumentos: { title: "Pruebas", space_id: "perfil-activo" } },
    { herramienta: "schedule_block", argumentos: { title: "Audiencia", starts_at: "2027-01-21T09:00:00-05:00", ends_at: "2027-01-21T11:00:00-05:00" } },
    { herramienta: "schedule_reminder", argumentos: { title: "Recordar la audiencia", at: "2027-01-20T09:00:00-05:00" } },
  ];
  const outcomes = [
    { index: 0, status: "applied" }, { index: 1, status: "applied" }, { index: 2, status: "applied" },
    { index: 3, status: "failed", error: "Puedo programar recordatorios hasta un mes adelante." },
  ];
  const run = chainFrom(snapshot({ status: "done", proposal: { request_id: "r", actions }, outcomes }), 80, false);
  assert.equal(run.phase, "proposal", "the proposal stays open with what is left");
  assert.deepEqual(run.proposal.map((p) => p.title), ["Recordar la audiencia"], "what was created is not offered again");
  assert.equal(run.created, 3);
  assert.equal(run.outcomeError, "Creé 3 de 4: «Recordar la audiencia» no se creó porque puedo programar recordatorios hasta un mes adelante.");
  // Once everything went through, the conversation settles the proposal (no proposal left).
  const settled = chainFrom(snapshot({ status: "done", outcomes: outcomes.map((o) => ({ index: o.index, status: "applied" })) }), 80, false);
  assert.deepEqual([settled.phase, settled.created, settled.outcomeError], ["done", 4, null]);
  assert.equal(outcomeNote([], [{ index: 0, status: "applied" }], 1), null);
});

test("a reminder that cannot be scheduled is flagged before confirming (and starts unchecked)", () => {
  const now = new Date("2026-12-11T10:00:00-05:00");
  const { items } = proposalFrom([
    { herramienta: "schedule_reminder", argumentos: { title: "Lejos", at: "2027-01-20T09:00:00-05:00" } },
    { herramienta: "schedule_reminder", argumentos: { title: "Cerca", at: "2026-12-20T09:00:00-05:00" } },
    { herramienta: "schedule_reminder", argumentos: { title: "Pasado", at: "2026-12-01T09:00:00-05:00" } },
  ], now);
  assert.match(items[0].problem, /hasta un mes adelante/);
  assert.equal(items[1].problem, null);
  assert.match(items[2].problem, /ya pasó/);
});

test("the scripted demo is isolated from the application import graph (gate of #55)", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const src = new URL("../", import.meta.url);
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes("agent-demo")) files.push(path);
    }
  };
  walk(src);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /["'][^"'\n]*agent-demo\.ts["']/, `${file.pathname} imports the demo`);
    // Comments are dropped by the minifier (and there are no source maps in release); code is what ships.
    const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /orbit\.agents\.demo|Pérez|Perez/, `${file.pathname} carries demo data`);
  }
});

test("Ingeniería de sistemas opens the Agents page with two tabs; other trades only the assistant (T79)", () => {
  // Default «Tu asistente», the session choice is kept, and an agent's question opens «Equipo externo».
  assert.equal(initialAgentsTab("developer", undefined, null), "assistant");
  assert.equal(initialAgentsTab("developer", undefined, "team"), "team");
  assert.equal(initialAgentsTab("developer", undefined, "assistant"), "assistant");
  assert.equal(initialAgentsTab("developer", "question:1", "assistant"), "team");
  // Not a development profile: always the assistant, whatever was stored or asked.
  for (const kind of ["lawyer", "student", "accountant", "personal", "custom"]) {
    assert.equal(initialAgentsTab(kind, "question:1", "team"), "assistant");
  }
});
