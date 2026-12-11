import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { createActions } from "../src/actions.ts";
import { createCalendar } from "../src/deadline.ts";
import { connectPanel } from "../src/deska.ts";

const root = new URL("../../../rules/", import.meta.url);
const read = (url) => JSON.parse(readFileSync(url, "utf8"));
const table = (path) => read(new URL(path, root)).data;
const jsonFiles = (path) => readdirSync(new URL(path, root)).filter((file) => file.endsWith(".json")).sort();
const holidays = jsonFiles("co/holidays/").map((file) => table(`co/holidays/${file}`));
const calendar = createCalendar(table("co/lawyer/terms.json"), holidays, table("co/judicial-recess.json"));
const manifest = read(new URL("../public/panel.json", import.meta.url));

const fixtureFiles = jsonFiles("tests/");
assert.ok(fixtureFiles.length > 0);
for (const file of fixtureFiles) {
  const suite = read(new URL(`tests/${file}`, root));
  assert.ok(suite.cases.length > 0);
  for (const { name, input, expected } of suite.cases) {
    test(`${file} · ${name}`, () => {
      const result = calendar.compute(input);
      assert.equal(result.due_date, expected.due_date);
      assert.equal(result.rule.norm, expected.norm);
      assert.deepEqual(result.excluded_days, expected.excluded_days);
      assert.equal(result.counted_days.at(-1), result.due_date);
    });
  }
}

test("named rules resolve D40 fields and reject conflicting values and unlisted years", () => {
  const request = { start_date: "2026-12-07", rule_id: "reposicion" };
  const result = calendar.compute(request);
  assert.equal(result.due_date, "2026-12-11");
  assert.deepEqual(result.counted_days, ["2026-12-09", "2026-12-10", "2026-12-11"]);
  assert.throws(() => calendar.compute({ ...request, amount: 1 }), /no corresponde/);
  assert.throws(() => calendar.compute({ ...request, start_date: "2028-01-01" }), /no tiene datos/);
  assert.throws(() => calendar.compute({ ...request, start_date: "2026-02-30" }), /fecha válida/);
});

function memoryStorage() {
  const state = new Map();
  return {
    keys: async () => [...state.keys()],
    set: async (key, value) => {
      state.set(key, value);
      return true;
    },
  };
}

function checkSchema(schema, value) {
  switch (schema.type) {
    case "object": {
      assert.equal(typeof value, "object");
      assert.ok(value !== null && !Array.isArray(value));
      for (const key of schema.required ?? []) assert.ok(Object.hasOwn(value, key));
      for (const [key, entry] of Object.entries(value)) {
        assert.ok(Object.hasOwn(schema.properties, key), key);
        checkSchema(schema.properties[key], entry);
      }
      break;
    }
    case "string":
      assert.equal(typeof value, "string");
      assert.ok(value.length <= schema.maxLength);
      if (schema.enum) assert.ok(schema.enum.includes(value));
      break;
    case "integer":
      assert.ok(Number.isInteger(value));
      if (schema.minimum !== undefined) assert.ok(value >= schema.minimum);
      if (schema.maximum !== undefined) assert.ok(value <= schema.maximum);
      break;
    case "boolean":
      assert.equal(typeof value, "boolean");
      break;
    case "array":
      assert.ok(Array.isArray(value));
      assert.ok(value.length <= schema.maxItems);
      for (const entry of value) checkSchema(schema.items, entry);
      break;
    default:
      assert.fail(`Unexpected schema type ${schema.type}`);
  }
}

test("SDK events dispatch all three manifest actions with accepted response shapes", async () => {
  const responses = new Map();
  const storage = memoryStorage();
  let notify;
  let changed = 0;
  const deska = {
    storage,
    on(event, handler) {
      if (event === "agent.action") notify = handler;
    },
    ready: async () => {
      assert.equal(typeof notify, "function");
      return { place: "connector", theme: { mode: "light" } };
    },
    agent: { respond: async (callId, data) => {
      responses.get(callId)(data);
      return true;
    } },
  };
  connectPanel(deska, calendar.compute, () => changed++, () => new Date("2026-12-10T04:00:00Z"));
  const ask = (action, input) => new Promise((resolve) => {
    const callId = `call-${responses.size}`;
    responses.set(callId, resolve);
    notify({ callId, action, input });
  });
  const inputs = {
    compute_deadline: { start_date: "2026-12-07", rule_id: "reposicion" },
    list_today: {},
    add_item: { title: "Revisar el expediente" },
  };
  assert.deepEqual(manifest.permissions, ["agent"]);
  assert.equal(manifest.network, undefined);
  for (const name of ["compute_deadline", "add_item", "list_today"]) {
    const action = manifest.agent.actions.find((action) => action.name === name);
    checkSchema(action.input, inputs[name]);
    const answer = await ask(name, inputs[name]);
    assert.equal(answer.ok, true);
    if (action.kind === "read") checkSchema(action.output, answer);
    if (name === "compute_deadline") assert.equal(answer.due_date, "2026-12-11");
    if (name === "add_item") assert.match(answer.revision, /^[0-9a-f]{32}$/);
    if (name === "list_today") {
      assert.equal(answer.date, "2026-12-09");
      assert.equal(answer.total, 1);
      assert.equal(answer.items[0].title, inputs.add_item.title);
    }
  }
  const invalid = await ask("compute_deadline", { ...inputs.compute_deadline, unexpected: true });
  checkSchema(manifest.agent.actions[0].output, invalid);
  assert.equal(invalid.ok, false);
  assert.deepEqual(await ask("add_item", { title: "  " }), { ok: false, error: "invalid" });
  assert.equal((await ask("list_today", undefined)).total, 1);
  assert.equal((await ask("list_today", null)).ok, false);
  assert.equal(changed, 1);
});

test("independent panel frames save without overwriting each other", async () => {
  const storage = memoryStorage();
  const clock = () => new Date("2026-12-10T12:00:00Z");
  const first = createActions(calendar.compute, storage, clock);
  const second = createActions(calendar.compute, storage, clock);
  await Promise.all([first.addItem({ title: "Acta: revisión" }), second.addItem({ title: "Radicar" })]);
  const { items } = await second.listToday();
  assert.deepEqual(items.map(({ title }) => title).sort(), ["Acta: revisión", "Radicar"]);
  const nextDay = createActions(calendar.compute, storage, () => new Date("2026-12-11T12:00:00Z"));
  assert.deepEqual((await nextDay.listToday()).items, []);
});
