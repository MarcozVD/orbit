/**
 * Quiet hours and the deferred question toasts (T22): the desktop stays silent between 22:00
 * and 07:00 and questions are notified once the window closes. Pure, no browser or Tauri.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { cardMessage, createDeferredNotices, desktopAction, isQuietHour } from "./quiet.ts";

const at = (hour, minute = 0) => new Date(2026, 11, 10, hour, minute, 0);

test("quiet hours run from 22:00 to 07:00 local by default", () => {
  assert.equal(isQuietHour(at(21, 59)), false);
  assert.equal(isQuietHour(at(22, 0)), true);
  assert.equal(isQuietHour(at(23, 30)), true);
  assert.equal(isQuietHour(at(0, 30)), true);
  assert.equal(isQuietHour(at(6, 59)), true);
  assert.equal(isQuietHour(at(7, 0)), false);
  assert.equal(isQuietHour(at(12, 0)), false);
});

test("a stored window changes the range and can stay inside one day", () => {
  const sameDay = { enabled: true, start_hour: 13, end_hour: 15 };
  assert.equal(isQuietHour(at(12, 59), sameDay), false);
  assert.equal(isQuietHour(at(13, 0), sameDay), true);
  assert.equal(isQuietHour(at(14, 30), sameDay), true);
  assert.equal(isQuietHour(at(15, 0), sameDay), false);
  assert.equal(isQuietHour(at(23, 0), sameDay), false);

  const early = { enabled: true, start_hour: 1, end_hour: 5 };
  assert.equal(isQuietHour(at(0, 30), early), false);
  assert.equal(isQuietHour(at(1, 0), early), true);
  assert.equal(isQuietHour(at(4, 59), early), true);
  assert.equal(isQuietHour(at(5, 0), early), false);
});

test("turning quiet hours off never silences", () => {
  const off = { enabled: false, start_hour: 22, end_hour: 7 };
  assert.equal(isQuietHour(at(23, 0), off), false);
  assert.equal(isQuietHour(at(3, 0), off), false);
});

test("questions wait in the queue until the window closes", () => {
  const queue = createDeferredNotices();
  const question = { key: "q1", title: "Pregunta de Agente", body: "¿Firmo?", target: "agents:q1" };
  queue.defer(question);
  queue.defer({ ...question, body: "duplicada" });
  assert.equal(queue.size(), 1, "dedupe by key");

  assert.deepEqual(queue.due(at(23, 0)), [], "still quiet at 23:00");
  assert.equal(queue.size(), 1, "nothing is lost");

  const due = queue.due(at(7, 0));
  assert.deepEqual(due, [question]);
  assert.deepEqual(queue.due(at(7, 1)), [], "delivered only once");
  assert.equal(queue.size(), 0);
});

test("quiet hours decide the desktop action", () => {
  const notice = { key: "n1", title: "Aviso", body: "Mañana vence", target: "today" };
  const question = { key: "q1", title: "Pregunta", body: "¿Firmo?", target: "agents:q1" };

  assert.deepEqual(
    desktopAction({ kind: "question", quiet: true, inFront: false, notice: question }),
    { action: "defer", notice: question },
  );
  assert.deepEqual(
    desktopAction({ kind: "notice", quiet: true, inFront: false, notice }),
    { action: "skip" },
  );
  assert.deepEqual(
    desktopAction({ kind: "question", quiet: false, inFront: true, notice: question }),
    { action: "skip" },
  );
  assert.deepEqual(
    desktopAction({ kind: "question", quiet: false, inFront: false, notice: question }),
    { action: "toast" },
  );
  assert.deepEqual(
    desktopAction({ kind: "notice", quiet: false, inFront: false, notice }),
    { action: "toast" },
  );
});

test("the answer card hides the internal reply line", () => {
  const message =
    "[Orbit] Mañana vence «Preparar alegatos» (2026-12-11).\n¿Te reservo una hora el 2026-12-10 a las 08:00?\nResponde: SÍ block:abc  ·  NO block:abc  ·  OTRA block:abc";
  assert.equal(
    cardMessage(message),
    "[Orbit] Mañana vence «Preparar alegatos» (2026-12-11).\n¿Te reservo una hora el 2026-12-10 a las 08:00?",
  );
  assert.equal(cardMessage("Solo un recordatorio"), "Solo un recordatorio");
});
