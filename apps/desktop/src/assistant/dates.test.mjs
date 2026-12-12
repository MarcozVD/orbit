/**
 * Deterministic date resolution for the assistant (T58/H97).
 *
 * Pins the two failures QA saw on the demo: «viernes» resolved to Sunday and «lunes» to
 * Wednesday, both because the model was doing the calendar arithmetic.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { snapDueDate, weekdayDates, withinDays } from "./dates.ts";

/** Thursday 10 December 2026, as in the demo script. */
const THURSDAY = new Date("2026-12-10T08:00:00-05:00");

test("weekday words resolve to the next local date, today included", () => {
  const found = weekdayDates("tengo parcial de cálculo el viernes y entrega el lunes", THURSDAY);
  assert.deepEqual(
    found.map((entry) => entry.date),
    ["2026-12-11", "2026-12-14"],
  );
  // On the weekday itself, «hoy» counts as the next occurrence.
  const monday = new Date("2026-12-14T08:00:00-05:00");
  assert.equal(weekdayDates("el lunes", monday)[0].date, "2026-12-14");
});

test("accented and unaccented weekday words both work", () => {
  assert.equal(weekdayDates("el miércoles", THURSDAY)[0].date, "2026-12-16");
  assert.equal(weekdayDates("el miercoles", THURSDAY)[0].date, "2026-12-16");
  assert.equal(weekdayDates("el sábado", THURSDAY)[0].date, "2026-12-12");
});

test("a date a couple of days off snaps back to the weekday the person said", () => {
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-13", "parcial de cálculo el viernes", THURSDAY),
    "2026-12-11",
  );
  assert.equal(
    snapDueDate(
      "Entrega del proyecto de software",
      "2026-12-16",
      "entrega del proyecto de software el lunes",
      THURSDAY,
    ),
    "2026-12-14",
  );
});

test("the phrase and the title are matched, not just the first weekday", () => {
  // The first weekday in the phrase belongs to the other commitment.
  assert.equal(
    snapDueDate(
      "Entrega del proyecto de software",
      "2026-12-16",
      "parcial de cálculo el viernes y entrega del proyecto de software el lunes",
      THURSDAY,
    ),
    "2026-12-14",
  );
});

test("no weekday, or a far date on another weekday, leaves the model's choice alone", () => {
  assert.equal(snapDueDate("Parcial", "2026-12-13", "para la próxima semana", THURSDAY), "2026-12-13");
  // A lone weekday still snaps a close date back, even when the title shares no words.
  assert.equal(snapDueDate("Llamar al banco", "2026-12-16", "el lunes", THURSDAY), "2026-12-14");
  // A Tuesday is not the Friday the person said, so it is not snapped.
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-15", "parcial de cálculo el viernes", THURSDAY),
    "2026-12-15",
  );
});

test("the right weekday a week or two off snaps to the next occurrence", () => {
  // QA/H97 on 2026-12-12: the model answered the Monday of the following week.
  const saturday = new Date("2026-12-12T08:00:00-05:00");
  assert.equal(
    snapDueDate(
      "Entrega del proyecto de Software",
      "2026-12-21",
      "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes",
      saturday,
    ),
    "2026-12-14",
  );
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-25", "parcial de cálculo el viernes", THURSDAY),
    "2026-12-11",
  );
});

test("an explicit date in the phrase is respected, not snapped", () => {
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-25", "parcial de cálculo el viernes 25 de diciembre", THURSDAY),
    "2026-12-25",
  );
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-25", "parcial de cálculo el 2026-12-25", THURSDAY),
    "2026-12-25",
  );
});

test("withinDays compares local calendar days", () => {
  assert.equal(withinDays("2026-12-11", "2026-12-13", 3), true);
  assert.equal(withinDays("2026-12-11", "2026-12-20", 3), false);
  assert.equal(withinDays("not-a-date", "2026-12-11", 3), false);
});
