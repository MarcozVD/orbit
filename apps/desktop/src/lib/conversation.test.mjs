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

test("speech picks a local Spanish voice and never reads internal ids", () => {
  const remote = { localService: false, lang: "es-CO" };
  const local = { localService: true, lang: "es-MX" };
  const preferred = { localService: true, lang: "es-CO" };
  assert.equal(localSpanishVoice([remote]), undefined);
  assert.equal(localSpanishVoice([remote, local]), local);
  assert.equal(localSpanishVoice([remote, local, preferred]), preferred);
  // With no answer text, the actions are said; the ids themselves are never read.
  assert.match(spokenReply("answered", { itemId: "NAME-BLACKLIST-123" }), /Registré el elemento/);
  assert.doesNotMatch(spokenReply("answered", { itemId: "NAME-BLACKLIST-123" }), /BLACKLIST/);
});

test("talk reads the real answer aloud, names and figures included (D98)", () => {
  const agenda = "Hoy tienes dos tareas y una reunión a las 10.";
  assert.equal(spokenReply("answered", {}, 0, agenda), agenda);
  const full = `${agenda} A las 11 recibes a la paciente María Pérez. El radicado es 2026-00456.`;
  assert.equal(spokenReply("answered", {}, 0, full), full);
  assert.equal(spokenReply("answered", {}, 0, "Encontré tres fechas. ¿Quieres agregarlas?"), "Encontré tres fechas. ¿Quieres agregarlas?");
  // Never a fixed filler instead of the answer.
  assert.doesNotMatch(spokenReply("answered", {}, 0, "María Pérez viene mañana."), /en pantalla|por escrito/);
});

test("talk cleans markdown, links, urls and ids before speaking", () => {
  const md = "## Plan de hoy\n- **Revisar** el `expediente` del proceso López\n- Ver [la norma](https://example.org/cgp) en https://example.org/x\n- Bloque de 08:00-10:00 en profile:lawyer";
  const said = spokenReply("answered", {}, 0, md);
  assert.equal(said, "Plan de hoy. Revisar el expediente del proceso López. Ver la norma en. Bloque de 08:00-10:00 en.");
  assert.doesNotMatch(said, /[#*`[\]]|https?:|profile:/);
});

test("talk cuts long answers at a sentence end and says the rest is on screen", () => {
  const sentence = "El juzgado fijó la audiencia inicial para el veinte de enero a las nueve de la mañana en la sala tres.";
  const long = Array.from({ length: 10 }, () => sentence).join(" ");
  const said = spokenReply("answered", {}, 0, long);
  assert.ok(said.endsWith("El resto está en pantalla."));
  assert.ok(said.length <= 600 + " El resto está en pantalla.".length);
  assert.ok(said.replace(" El resto está en pantalla.", "").endsWith("sala tres."));
  assert.equal(spokenReply("answered", {}, 0, sentence), sentence);
});

test("talk says the answer first, then actions only if the answer is silent about them", () => {
  const answer = "Creé el ítem «Recurso de reposición» con vencimiento el 16 de diciembre y reservé el bloque.";
  assert.equal(spokenReply("answered", { itemId: "i", blockId: "b" }, 0, answer), answer);
  assert.equal(spokenReply("answered", { calculation: {} }, 0, "Vence el jueves 10 de diciembre."), "Vence el jueves 10 de diciembre. Calculé el vencimiento.");
});

test("talk ends proposals with the question and failures with the short reason", () => {
  assert.equal(spokenReply("answered", {}, 2, "Encontré dos fechas en el auto."), "Encontré dos fechas en el auto. ¿Quieres agregarlas?");
  assert.equal(spokenReply("answered", {}, 1, "Encontré una fecha. ¿Quieres agregarla?"), "Encontré una fecha. ¿Quieres agregarla?");
  assert.equal(spokenReply("failed", {}, 0, "El servicio no respondió."), "No pude completar la solicitud. El servicio no respondió.");
  assert.equal(spokenReply("failed", {}), "No pude completar la solicitud.");
  assert.doesNotMatch(spokenReply("answered", {}, 0, "Hoy no tienes pendientes."), /gracias/i);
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
