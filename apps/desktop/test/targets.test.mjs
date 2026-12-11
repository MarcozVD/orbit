import assert from "node:assert/strict";
import { test } from "node:test";

import { sectionForTarget } from "../src/board/sections.ts";
import { noticeFor } from "../src/notify/mapping.ts";

const copy = {
  created: (who) => `Nuevo ${who}`,
  scheduled: (who) => `Bloque ${who}`,
  deadlineFailed: "Falló",
  question: (who) => `Pregunta de ${who}`,
  runStarted: (who) => `Empezó ${who}`,
  runFinished: (who) => `Terminó ${who}`,
  noticeSent: "Aviso",
  view: "Ver",
  answer: "Responder",
};

test("a question target opens the agents section on that question", () => {
  assert.deepEqual(sectionForTarget("agents"), { section: "agents" });
  assert.deepEqual(sectionForTarget("agents:q-42"), { section: "agents", questionId: "q-42" });
});

test("the other targets keep their sections", () => {
  assert.deepEqual(sectionForTarget("space:space:procesos"), { section: "space:space:procesos" });
  assert.deepEqual(sectionForTarget("inbox"), { section: "inbox" });
  assert.deepEqual(sectionForTarget("today"), { section: "today" });
});

test("a question event carries the question id in its target", () => {
  const notice = noticeFor(
    {
      id: "event:1",
      name: "question.received",
      actor: { kind: "agent", id: "agent:1", name: "Agente", simulated: false },
      payload: { question: { id: "q-7", text: "¿Uso el tono formal?" } },
    },
    { navs: [] },
    copy,
  );
  assert.equal(notice?.target, "agents:q-7");
  assert.equal(notice?.title, "Pregunta de Agente");
});
