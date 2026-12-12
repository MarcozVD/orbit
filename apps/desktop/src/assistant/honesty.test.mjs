/**
 * The assistant may only confirm a notice a tool really scheduled (T66): a past-tense claim is
 * replaced by the stored reminder day, or by the plain fact that none was scheduled.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { honestReply } from "./honesty.ts";

test("a past claim becomes the day the stored reminder fires", () => {
  const answer = "Creé el recurso, reservé el bloque y lo notifiqué.";
  const fixed = honestReply(answer, { reminderAt: "2026-12-14T09:00:00-05:00" });
  assert.equal(fixed, "Creé el recurso, reservé el bloque y programé el aviso para el 14/12.");
  assert.equal(
    honestReply("El recordatorio está listo.", { reminderAt: "2026-12-14T09:00:00-05:00" }),
    "El recordatorio está programado.",
  );
});

test("without a reminder the claim says none was scheduled", () => {
  assert.match(honestReply("Ya te avisé del vencimiento.", {}), /no programé ningún aviso/);
  assert.equal(honestReply("He notificado al juzgado.", {}), "no programé ningún aviso al juzgado.");
  assert.doesNotMatch(honestReply("Lo notifiqué.", {}), /notifiqué/i);
});

test("future tense and ordinary text are left alone", () => {
  for (const answer of ["Te aviso el lunes a las 09:00.", "Listo: dejé el bloque y el vencimiento."]) {
    assert.equal(honestReply(answer, {}), answer);
  }
});
