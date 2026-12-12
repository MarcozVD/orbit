/**
 * Deterministic date resolution for the assistant (T58/H97, T66).
 *
 * Pins the failures QA saw on the demo: «viernes» resolved to Sunday and «lunes» to Wednesday,
 * and on Saturday 12 December «el lunes» answered Saturday 19. Weekdays and the relative words
 * («hoy», «mañana», «pasado mañana», «la próxima semana») resolve here, in local time.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { relativeDates, snapDueDate, weekdayDates, withinDays } from "./dates.ts";

/** Thursday 10 December 2026, as in the original demo script. */
const THURSDAY = new Date("2026-12-10T08:00:00-05:00");
/** Saturday 12 December 2026: the day QA ran and the weekday the model got wrong. */
const SATURDAY = new Date("2026-12-12T08:00:00-05:00");
const SUNDAY = new Date("2026-12-13T08:00:00-05:00");
const MONDAY = new Date("2026-12-14T08:00:00-05:00");

test("weekday words resolve to the next local date, today included", () => {
  const found = weekdayDates("tengo parcial de cálculo el viernes y entrega el lunes", THURSDAY);
  assert.deepEqual(
    found.map((entry) => entry.date),
    ["2026-12-11", "2026-12-14"],
  );
  // On the weekday itself, «hoy» counts as the next occurrence.
  assert.equal(weekdayDates("el lunes", MONDAY)[0].date, "2026-12-14");
});

test("accented and unaccented weekday words both work", () => {
  assert.equal(weekdayDates("el miércoles", THURSDAY)[0].date, "2026-12-16");
  assert.equal(weekdayDates("el miercoles", THURSDAY)[0].date, "2026-12-16");
  assert.equal(weekdayDates("el sábado", THURSDAY)[0].date, "2026-12-12");
});

test("weekends resolve the same way, Saturday and Sunday included", () => {
  const table = [
    [SATURDAY, "hoy", "2026-12-12"],
    [SATURDAY, "mañana", "2026-12-13"],
    [SATURDAY, "pasado mañana", "2026-12-14"],
    [SATURDAY, "el lunes", "2026-12-14"],
    [SATURDAY, "el viernes", "2026-12-18"],
    [SATURDAY, "la próxima semana", "2026-12-14"],
    [SUNDAY, "hoy", "2026-12-13"],
    [SUNDAY, "mañana", "2026-12-14"],
    [SUNDAY, "pasado mañana", "2026-12-15"],
    [SUNDAY, "el lunes", "2026-12-14"],
    [SUNDAY, "el viernes", "2026-12-18"],
    [SUNDAY, "la próxima semana", "2026-12-14"],
    [MONDAY, "el lunes", "2026-12-14"],
    [MONDAY, "la próxima semana", "2026-12-21"],
  ];
  for (const [today, phrase, expected] of table) {
    const found = relativeDates(phrase, today);
    assert.equal(found[0]?.date, expected, `${phrase} from ${today.toDateString()}`);
  }
});

test("«la mañana» is the morning, not tomorrow", () => {
  const found = relativeDates("el lunes por la mañana", SATURDAY);
  assert.deepEqual(found.map((entry) => entry.date), ["2026-12-14"]);
  assert.equal(found.every((entry) => entry.kind === "weekday"), true);
});

test("a date a couple of days off snaps back to the day the person said", () => {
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

test("the wrong weekday is corrected even five days off (T66, QA 2026-12-12)", () => {
  // QA: on Saturday 12 December, «el lunes» answered 2026-12-19 (a Saturday).
  assert.equal(
    snapDueDate(
      "Entrega del proyecto de software",
      "2026-12-19",
      "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes",
      SATURDAY,
    ),
    "2026-12-14",
  );
  // The phrase names the day: a Tuesday is not the Friday the person said.
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-15", "parcial de cálculo el viernes", THURSDAY),
    "2026-12-11",
  );
  // A relative day wins too when the model is a few days off.
  assert.equal(
    snapDueDate("Entrega del proyecto", "2026-12-16", "entrega del proyecto mañana", SATURDAY),
    "2026-12-13",
  );
  assert.equal(
    snapDueDate("Parcial de cálculo", "2026-12-24", "parcial la próxima semana", SATURDAY),
    "2026-12-14",
  );
});

test("the right weekday a week or two off snaps to the next occurrence", () => {
  assert.equal(
    snapDueDate(
      "Entrega del proyecto de Software",
      "2026-12-21",
      "tengo parcial de cálculo el viernes y entrega del proyecto de software el lunes",
      SATURDAY,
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
  assert.equal(
    snapDueDate("Entrega del proyecto", "2026-12-19", "entrega del proyecto el 19", SATURDAY),
    "2026-12-19",
  );
});

test("no day in the phrase leaves the model's date alone", () => {
  assert.equal(snapDueDate("Parcial", "2026-12-13", "estudiar para el examen", THURSDAY), "2026-12-13");
  // A lone weekday still snaps a close date back, even when the title shares no words.
  assert.equal(snapDueDate("Llamar al banco", "2026-12-16", "el lunes", THURSDAY), "2026-12-14");
});

test("withinDays compares local calendar days", () => {
  assert.equal(withinDays("2026-12-11", "2026-12-13", 3), true);
  assert.equal(withinDays("2026-12-11", "2026-12-20", 3), false);
  assert.equal(withinDays("not-a-date", "2026-12-11", 3), false);
});
