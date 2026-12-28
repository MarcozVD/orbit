import assert from "node:assert/strict";
import { test } from "node:test";
import { countedRange, groupExceptions } from "../../../packages/ui/src/today/format.ts";

const saturday = { date: "2026-12-05", reason: "weekend", label: "Sábado" };
const sunday = { date: "2026-12-06", reason: "weekend", label: "Domingo" };
const nextSaturday = { ...saturday, date: "2026-12-12" };

test("the range counts only exceptions between the first and last counted days", () => {
  const days = ["2026-12-04", "2026-12-07"];
  const exceptions = [saturday, sunday, nextSaturday];
  const range = "Del viernes 4 de diciembre al lunes 7 de diciembre";
  assert.equal(countedRange({ counted_days: days, excluded_days: exceptions }), range + ", exceptuando 2 días");
  assert.equal(countedRange({ counted_days: days, excluded_days: exceptions.slice(1) }), range + ", exceptuando 1 día");
  assert.equal(countedRange({ counted_days: days, excluded_days: exceptions.slice(2) }), range);
  assert.equal(countedRange({ counted_days: days.slice(0, 1), excluded_days: exceptions }), "viernes 4 de diciembre");
});

test("empty or discontinuous month counts use the start and due dates instead", () => {
  for (const days of [[], ["2026-12-04", "2026-12-07"]]) {
    assert.equal(countedRange({ counted_days: days, excluded_days: [] }, "months"), null);
  }
  assert.equal(countedRange({ counted_days: ["2026-12-03", "2026-12-04"], excluded_days: [] }, "months"),
    "Del jueves 3 de diciembre al viernes 4 de diciembre");
});

test("Saturday and Sunday form one weekend, separated from the next Saturday", () => {
  assert.deepEqual(groupExceptions([saturday, sunday, nextSaturday]), [
    { ...saturday, end: sunday.date },
    { ...nextSaturday, end: nextSaturday.date },
  ]);
});

test("holidays and recesses require matching labels, even across years", () => {
  const first = { date: "2026-12-31", reason: "judicial_recess", label: "Vacancia" };
  const second = { ...first, date: "2027-01-01" };
  const changedLabel = { ...first, date: "2027-01-02", label: "Otra" };
  const changedReason = { ...changedLabel, date: "2027-01-03", reason: "holiday" };
  const anotherHoliday = { ...changedReason, date: "2027-01-04", label: "Otro festivo" };
  const gap = { ...anotherHoliday, date: "2027-01-06" };
  assert.deepEqual(groupExceptions([first, second, changedLabel, changedReason, anotherHoliday, gap]), [
    { ...first, end: second.date },
    ...[changedLabel, changedReason, anotherHoliday, gap].map((day) => ({ ...day, end: day.date })),
  ]);
  assert.deepEqual(groupExceptions([]), []);
});
