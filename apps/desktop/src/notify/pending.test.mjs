/**
 * The workflow offer store (T24b): the assistant proposes, the card executes. Adding a new
 * proposal replaces the old one, and removing it is idempotent.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addWorkflowOffer,
  removeWorkflowOffer,
  resetWorkflowOffers,
  workflowOffers,
} from "./pending.ts";

test("a new workflow proposal replaces the previous one and can be dismissed", () => {
  resetWorkflowOffers();
  const execute = async () => undefined;
  addWorkflowOffer({
    id: "w1",
    name: "Auto notificado",
    steps: ["Crear la actuación", "Reservar el bloque"],
    variables: ["titulo"],
    values: { titulo: "Recurso" },
    onExecute: execute,
  });
  addWorkflowOffer({
    id: "w2",
    name: "Entrega",
    steps: ["Crear la entrega"],
    variables: [],
    values: {},
    onExecute: execute,
  });
  assert.deepEqual(workflowOffers().map((offer) => offer.id), ["w2"]);
  removeWorkflowOffer("w2");
  assert.deepEqual(workflowOffers(), []);
  removeWorkflowOffer("w2");
  assert.deepEqual(workflowOffers(), []);
});
