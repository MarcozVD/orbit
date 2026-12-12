import assert from "node:assert/strict";
import { test } from "node:test";
import { appendTurn, clearConversation, conversationContext, mergeConversation, readConversation } from "./conversation.ts";
import { localSpanishVoice, spokenReply, speakLocally } from "./speech.ts";

function memory() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("the visible transcript survives reload; model context stays scoped to its profile", () => {
  const storage = memory();
  const first = { id: "1", profileId: "lawyer", source: "talk", prompt: "Frase A", answer: "Respuesta A", outcome: "answered" };
  const second = { id: "2", profileId: "student", source: "text", prompt: "Frase B", answer: "Respuesta B", outcome: "answered" };
  appendTurn(storage, appendTurn(storage, [], first).turns, second);
  const lawyer = readConversation(storage, "lawyer");
  const student = readConversation(storage, "student");
  assert.deepEqual(lawyer, [first]);
  assert.deepEqual(student, [second]);
  const turns = mergeConversation(lawyer, student);
  assert.deepEqual(turns, [first, second]);
  assert.deepEqual(conversationContext(turns, "student"), [
    { role: "user", content: "Frase B" }, { role: "assistant", content: "Respuesta B" },
  ]);
  clearConversation(storage, "lawyer");
  assert.deepEqual(readConversation(storage, "lawyer"), []);
  assert.deepEqual(readConversation(storage, "student"), [second]);
});

test("an interrupted turn is visible and failed writes retain the session without claiming persistence", () => {
  const storage = { setItem() { throw new Error("quota"); } };
  const turn = { id: "id", profileId: "student", source: "talk", prompt: "hola", answer: "interrumpida", outcome: "interrupted" };
  const result = appendTurn(storage, [], turn);
  assert.equal(result.saved, false);
  assert.deepEqual(result.turns, [turn]);
  assert.deepEqual(conversationContext(result.turns, "student"), []);
});

test("document summaries survive reload without entering ordinary model context", () => {
  const storage = memory();
  const turn = { id: "id", profileId: "student", source: "text", prompt: "Lee el documento", answer: "Resumen privado", outcome: "answered", document: true };
  appendTurn(storage, [], turn);
  assert.deepEqual(readConversation(storage, "student"), [turn]);
  assert.deepEqual(conversationContext(readConversation(storage, "student"), "student"), []);
});

test("speech picks a local Spanish voice and never includes names from results", () => {
  const remote = { localService: false, lang: "es-CO" };
  const local = { localService: true, lang: "es-MX" };
  const preferred = { localService: true, lang: "es-CO" };
  assert.equal(localSpanishVoice([remote]), undefined);
  assert.equal(localSpanishVoice([remote, local]), local);
  assert.equal(localSpanishVoice([remote, local, preferred]), preferred);
  assert.match(spokenReply("answered", { itemId: "NAME-BLACKLIST-123" }), /registré un elemento/);
  assert.doesNotMatch(spokenReply("answered", { itemId: "NAME-BLACKLIST-123" }), /BLACKLIST/);
});

test("talk reads short answers aloud and keeps sensitive details on screen", () => {
  const agenda = "Hoy tienes dos tareas y una reunión a las 10.";
  assert.equal(spokenReply("answered", {}, 0, agenda), agenda);
  const sensitive = `${agenda} A las 11 recibes a la paciente María Pérez. Su cédula es 123456789.`;
  assert.equal(spokenReply("answered", {}, 0, sensitive), `${agenda} El detalle está por escrito.`);
  assert.doesNotMatch(spokenReply("answered", {}, 0, "María Pérez viene mañana."), /María|Pérez/);
  assert.equal(spokenReply("answered", {}, 0, "Encontré tres fechas. ¿Quieres agregarlas?"), "Encontré tres fechas. ¿Quieres agregarlas?");
  assert.equal(spokenReply("answered", {}, 0, `${agenda} Hay un recordatorio. Ya puedes verlo. Puedes cambiarlo.`),
    `${agenda} Hay un recordatorio. El detalle está por escrito.`);
});

test("playback uses the selected local voice and abort stops the engine", async (t) => {
  const selected = { localService: true, lang: "es-MX" };
  const started = Promise.withResolvers();
  const cancel = t.mock.fn();
  const fixtures = {
    speechSynthesis: { getVoices: () => [selected], speak: (utterance) => started.resolve(utterance), cancel },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  };
  for (const [key, value] of Object.entries(fixtures)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  const controller = new AbortController();
  const playing = speakLocally("Listo", controller.signal);
  const utterance = await started.promise;
  assert.equal(utterance.voice, selected);
  assert.equal(utterance.lang, "es-MX");
  controller.abort();
  await assert.rejects(playing, { name: "AbortError" });
  assert.equal(cancel.mock.callCount(), 1);
});
