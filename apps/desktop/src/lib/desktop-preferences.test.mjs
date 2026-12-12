import assert from "node:assert/strict";
import { test } from "node:test";
import { listCustomSpaceDrafts, saveCustomSpaceDraft } from "./custom-space-drafts.ts";
import { readDesktopPreferences, saveDesktopPreferences } from "./desktop-preferences.ts";
import { isComposerSubmit } from "./keyboard.ts";

function memory() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test("personalization persists only validated accent and font choices", () => {
  const storage = memory();
  assert.deepEqual(readDesktopPreferences(storage), { accent: null, font: "geist" });
  saveDesktopPreferences(storage, { accent: "#33AA66", font: "system" });
  assert.deepEqual(readDesktopPreferences(storage), { accent: "#33aa66", font: "system" });
  assert.throws(() => saveDesktopPreferences(storage, { accent: "url(https://example.com)", font: "serif" }), /hexadecimal/);
  assert.equal(readDesktopPreferences(storage).font, "system");
});

test("custom space drafts persist per profile and update in place", () => {
  const storage = memory();
  const space = { id: "focus", name: " Semana ", view: "kanban" };
  saveCustomSpaceDraft(storage, "lawyer", space);
  saveCustomSpaceDraft(storage, "lawyer", { ...space, view: "list" });
  assert.deepEqual(listCustomSpaceDrafts(storage, "lawyer"), [{ ...space, name: "Semana", view: "list" }]);
  assert.deepEqual(listCustomSpaceDrafts(storage, "student"), []);
});

test("the composer honors composition, modified Enter and ordinary tab navigation", () => {
  const enter = { key: "Enter", keyCode: 13 };
  assert.equal(isComposerSubmit(enter), true);
  assert.equal(isComposerSubmit({ ...enter, keyCode: 229 }), false);
  assert.equal(isComposerSubmit({ ...enter, isComposing: true }), false);
  assert.equal(isComposerSubmit({ ...enter, shiftKey: true }), false);
  assert.equal(isComposerSubmit({ ...enter, key: "Tab" }), false);
});
