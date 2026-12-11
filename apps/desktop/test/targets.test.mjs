import assert from "node:assert/strict";
import { test } from "node:test";

import { moduleForTarget } from "../src/board/layouts.ts";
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

test("a question target opens the agents module on that question", () => {
  assert.deepEqual(moduleForTarget("agents:q-42"), {
    module: "agents",
    params: { questionId: "q-42" },
  });
});

test("the other targets keep their modules", () => {
  assert.deepEqual(moduleForTarget("space:space:procesos"), {
    module: "kanban",
    params: { spaceId: "space:procesos" },
  });
  assert.deepEqual(moduleForTarget("inbox"), { module: "inbox" });
  assert.deepEqual(moduleForTarget("today"), { module: "plan" });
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
