/** One conversation for the panel, Inicio and Hoy (T42 Q20/Q21). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { claimVoice, clearTurns, currentTurns, hasInlineSurface, pushTurn, registerInline, takesTranscript } from "./conversation.ts";

test("a new turn closes the live one with what the assistant left", () => {
  clearTurns();
  pushTurn("hola", { steps: [], answer: "", error: null });
  pushTurn("crea algo", { steps: [{ id: "1", label: "Buscando", status: "ok" }], answer: "listo", error: null });
  const turns = currentTurns();
  assert.equal(turns.length, 2);
  assert.equal(turns[0].answer, "listo");
  assert.equal(turns[0].steps.length, 1);
  assert.equal(turns[1].prompt, "crea algo");
  assert.equal(turns[1].steps, undefined, "the new turn is live");
});

test("the transcript goes to the surface that started the recording, else the panel", () => {
  claimVoice("hero");
  assert.equal(takesTranscript("hero"), true);
  assert.equal(takesTranscript("panel"), false);
  const off = registerInline("hero");
  assert.equal(hasInlineSurface(), true);
  off();
  assert.equal(hasInlineSurface(), false);
  assert.equal(takesTranscript("panel"), true, "the surface left: the panel takes over");
});
