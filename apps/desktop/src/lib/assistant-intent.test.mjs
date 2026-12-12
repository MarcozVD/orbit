import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyAssistantIntent, exceedsCharacters, LARGE_DOCUMENT_TEXT, MAX_ASSISTANT_TEXT,
  MAX_ATTACHMENT_BYTES, readAssistantAttachment, readIntentChoice,
} from "./assistant-intent.ts";

test("the main box routes documents to the chain without a synthetic user instruction", () => {
  const documents = [
    "Juzgado Primero Civil\nRadicado: 2026-022\nSe notifica el auto del 12 de diciembre.",
    "Asunto: Entrega de informe\nPor favor envíen sus anexos antes del miércoles.",
    "Acta de reunión\nLa próxima reunión será el viernes.",
    "Programa de la materia\nPrimera entrega: 15 de enero.",
    "Los plazos se publicarán al cierre del semestre. ".repeat(20).trim(),
  ];
  for (const document of documents) {
    assert.deepEqual(classifyAssistantIntent(document), { kind: "document", document });
  }
  const excerpt = "La comisión se reunió ayer para revisar el informe. La próxima sesión se llevará a cabo el miércoles de la otra semana.";
  assert.equal(classifyAssistantIntent(excerpt, "paste").kind, "document");
  assert.deepEqual(classifyAssistantIntent("Lee esto y saca las fechas:\nEntrega el viernes."), {
    kind: "document", instruction: "Lee esto y saca las fechas", document: "Entrega el viernes.",
  });
});

test("questions, orders and both demo requests still use the conversational assistant", () => {
  const messages = [
    "¿Qué tengo para hoy?",
    "Planifica mi semana",
    "me notificaron por estado un auto en el proceso Pérez",
    "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes",
    `Crea una tarea con esta descripción: ${"contiene información detallada ".repeat(30)}`,
    `¿Puedes incluir ${"la información de esta sección ".repeat(30)} en el plan?`,
    "Crea una tarea:\nEntrega el viernes\nRecuerda incluir los anexos.",
  ];
  for (const message of messages) assert.equal(classifyAssistantIntent(message).kind, "chat");
  assert.equal(classifyAssistantIntent("Se informa que vence el viernes.", "talk").kind, "chat");
});

test("mixed input asks which path to take and accepts a short reply", () => {
  assert.equal(classifyAssistantIntent("¿Qué hago aquí?\nAsunto: Nueva entrega").kind, "clarification");
  assert.equal(classifyAssistantIntent("Informe actualizado\nEl viernes hay novedades.").kind, "clarification");
  assert.equal(classifyAssistantIntent("Lee este documento").kind, "missing-document");
  assert.equal(readIntentChoice("Léelo."), "document");
  assert.equal(readIntentChoice("Chat"), "chat");
  assert.equal(readIntentChoice("Cuéntame mi agenda"), undefined);
});

test("large input limits count Unicode characters and reject oversize before routing", () => {
  assert.equal(exceedsCharacters("🗓".repeat(LARGE_DOCUMENT_TEXT), LARGE_DOCUMENT_TEXT), false);
  assert.equal(exceedsCharacters("🗓".repeat(LARGE_DOCUMENT_TEXT + 1), LARGE_DOCUMENT_TEXT), true);
  const document = "🗓".repeat(MAX_ASSISTANT_TEXT);
  assert.equal(classifyAssistantIntent(`Lee esto:\n${document}`).kind, "document");
  assert.equal(classifyAssistantIntent(`Lee esto:\n${document}!`).kind, "too-long");
  assert.equal(classifyAssistantIntent(`Crea una tarea: ${"x".repeat(MAX_ASSISTANT_TEXT)}`).kind, "too-long");
});

test("attachments accept UTF-8 text and reject binary, empty and excessive content", async () => {
  assert.equal(await readAssistantAttachment(new File(["\uFEFF Entrega el viernes.\r\n"], "aviso.txt")), "Entrega el viernes.");
  await assert.rejects(readAssistantAttachment(new File([""], "empty.txt")), /vacío/);
  await assert.rejects(readAssistantAttachment(new File([Uint8Array.of(0xff)], "old.txt")), /UTF-8/);
  await assert.rejects(readAssistantAttachment(new File(["%PDF"], "documento.pdf", { type: "application/pdf" })), /archivo de texto/);
  await assert.rejects(readAssistantAttachment(new File(["x".repeat(MAX_ASSISTANT_TEXT + 1)], "largo.txt")), /12\.000/);
  await assert.rejects(readAssistantAttachment({
    name: "grande.txt", type: "text/plain", size: MAX_ATTACHMENT_BYTES + 1,
    arrayBuffer() { assert.fail("the oversized attachment was read"); },
  }), /12\.000/);
});
