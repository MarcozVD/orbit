import assert from "node:assert/strict";
import { test } from "node:test";

import { buildHomeBrief } from "../src/views/home.ts";

const now = new Date(2026, 11, 11, 9, 0, 0); // Friday 11 Dec 2026, 09:00 local.

const item = (over = {}) => ({
  id: "item:1",
  kind: "task",
  title: "Preparar alegatos",
  status: "todo",
  space_id: "space:procesos",
  project_id: null,
  due_date: null,
  starts_at: null,
  updated_at: "2026-12-10T15:00:00-05:00",
  ...over,
});

test("greets by the hour and by the person's first name", () => {
  const morning = buildHomeBrief({ name: "Ana María", now, items: [], projects: [], spaces: [] });
  assert.equal(morning.greeting, "Buenos días, Ana");
  const evening = buildHomeBrief({
    name: null,
    now: new Date(2026, 11, 11, 20, 0, 0),
    items: [],
    projects: [],
    spaces: [],
  });
  assert.equal(evening.greeting, "Buenas noches");
});

test("uses the store: yesterdays work and tomorrow's deadline", () => {
  const brief = buildHomeBrief({
    name: "Ana",
    now,
    items: [
      item({ id: "i1", project_id: "project:perez" }),
      item({ id: "i2", title: "Entregar recurso", due_date: "2026-12-12", updated_at: "2026-11-01T10:00:00-05:00" }),
    ],
    projects: [{ id: "project:perez", name: "Proceso Pérez" }],
    spaces: [{ id: "space:procesos", name: "Procesos" }],
  });
  assert.match(brief.context, /Ayer se trabajó en Proceso Pérez/);
  assert.match(brief.context, /Mañana vence «Entregar recurso»/);
  assert.equal(brief.suggestions[0].label, "Prepárame «Entregar recurso»");
  assert.ok(brief.suggestions.length >= 2 && brief.suggestions.length <= 3);
});

test("mentions overdue work and offers to catch up", () => {
  const brief = buildHomeBrief({
    name: null,
    now,
    items: [item({ id: "late", due_date: "2026-12-08", title: "Radicar demanda" })],
    projects: [],
    spaces: [],
  });
  assert.match(brief.context, /Quedó vencido «Radicar demanda»/);
  assert.equal(brief.suggestions[0].label, "Ponme al día con lo vencido");
  assert.equal(brief.stats.dueSoon, 0);
});

test("a quiet store still gives a greeting, two actions and no invented facts", () => {
  const brief = buildHomeBrief({ name: null, now, items: [], projects: [], spaces: [] });
  assert.equal(brief.greeting, "Buenos días");
  assert.match(brief.context, /Ayer no hubo cambios/);
  assert.ok(!brief.context.includes("Venció"));
  assert.ok(brief.suggestions.length >= 2);
  assert.deepEqual(brief.stats, { dueSoon: 0, active: 0, today: 0 });
  assert.deepEqual(brief.upcoming, []);
});
