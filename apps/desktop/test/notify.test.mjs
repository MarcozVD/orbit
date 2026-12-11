import assert from "node:assert/strict";
import { test } from "node:test";
import { positionForWidth } from "../src/notify/position.ts";
import { noticeFor, isViewingItem } from "../src/notify/mapping.ts";

const copy = {
  created: (w) => `Nuevo de ${w}`,
  scheduled: (w) => `Bloque de ${w}`,
  deadlineFailed: "Falló",
  question: (w) => `Pregunta de ${w}`,
  runStarted: (w) => `Empezó ${w}`,
  runFinished: (w) => `Terminó ${w}`,
  noticeSent: "Aviso",
  view: "Ver",
  answer: "Responder",
};
const agent = { kind: "agent", id: "agent:x", name: "Hermes", simulated: false };
const person = { kind: "person", id: "person:demo", name: "Yo", simulated: false };
const item = { id: "i", title: "Preparar recurso", space_id: "space:procesos", status: "todo" };
const ev = (name, payload, actor = agent) => ({ id: `${name}-1`, name, actor, payload, at: "2026-12-10T10:00:00Z" });

test("position follows the width breakpoints", () => {
  assert.equal(positionForWidth(1920), "top-right");
  assert.equal(positionForWidth(1280), "top-right");
  assert.equal(positionForWidth(1279), "bottom-right");
  assert.equal(positionForWidth(1024), "bottom-right");
  assert.equal(positionForWidth(1023), "top-center");
  assert.equal(positionForWidth(640), "top-center");
  assert.equal(positionForWidth(639), "bottom-center");
});

test("another actor on another view notifies with a View button", () => {
  const n = noticeFor(ev("item.created", { item }), { navs: ["today"] }, copy);
  assert.equal(n.kind, "success");
  assert.equal(n.title, "Nuevo de Hermes");
  assert.equal(n.description, "Preparar recurso");
  assert.equal(n.target, "space:space:procesos");
  assert.equal(n.actionLabel, "Ver");
});

test("the person's own action never notifies", () => {
  assert.equal(noticeFor(ev("item.created", { item }, person), { navs: ["today"] }, copy), null);
});

test("already looking at the item: no notice", () => {
  assert.equal(noticeFor(ev("item.created", { item }), { navs: ["space:space:procesos"] }, copy), null);
  assert.equal(noticeFor(ev("item.created", { item }), { navs: ["list"] }, copy), null);
  assert.equal(isViewingItem({ space_id: "s", status: "backlog" }, ["inbox"]), true);
  assert.equal(isViewingItem({ space_id: "s", status: "todo" }, ["inbox"]), false);
});

test("questions are persistent actions, hidden in the inbox", () => {
  const e = ev("question.received", { question: { text: "¿Tono formal?" } });
  const n = noticeFor(e, { navs: ["today"] }, copy);
  assert.equal(n.kind, "action");
  assert.equal(n.persistent, true);
  assert.equal(n.actionLabel, "Responder");
  assert.equal(noticeFor(e, { navs: ["inbox"] }, copy), null);
});

test("deadline failure is an error with its reason", () => {
  const n = noticeFor(ev("deadline.failed", { reason: "sin calendario" }, { ...agent, kind: "rule" }), { navs: ["list"] }, copy);
  assert.equal(n.kind, "error");
  assert.equal(n.description, "sin calendario");
});

test("runs are info, notice.sent is mapped, unknown events and malformed payloads are ignored", () => {
  assert.equal(noticeFor(ev("run.started", { run: { agent_name: "Codex" } }), { navs: ["today"] }, copy).title, "Empezó Codex");
  assert.equal(noticeFor(ev("run.finished", {}), { navs: ["agents"] }, copy), null);
  const sent = noticeFor(ev("notice.sent", { notice: { id: "n1", kind: "deadline_soon", message: "Mañana vence", proposed_block: { id: "b" }, answer: null } }, { ...agent, kind: "system" }), { navs: ["list"] }, copy);
  assert.equal(sent.description, "Mañana vence");
  assert.equal(sent.kind, "error");
  assert.equal(sent.persistent, true);
  assert.equal(sent.actionLabel, "Responder");
  assert.equal(sent.target, "inbox");
  assert.equal(noticeFor(ev("notice.sent", { notice: { id: "n2", kind: "daily_digest", message: "x", answer: "yes" } }), { navs: ["list"] }, copy), null);
  assert.equal(noticeFor(ev("item.moved", { item }), { navs: ["today"] }, copy), null);
  assert.equal(noticeFor(ev("item.created", { item: null }), { navs: ["today"] }, copy), null);
});
