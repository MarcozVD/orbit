/** T50 Q30: appearance presets and zoom. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACCENTS, DEFAULT_ZOOM, FONTS, ZOOMS, cssZoom, readZoom, saveZoom } from "./appearance.ts";

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test("zoom starts at 90 % and only takes the offered steps", () => {
  const s = store();
  assert.equal(readZoom(s), DEFAULT_ZOOM);
  assert.equal(DEFAULT_ZOOM, 0.9);
  assert.equal(saveZoom(1.1, s), 1.1);
  assert.equal(readZoom(s), 1.1);
  assert.equal(saveZoom(3, s), DEFAULT_ZOOM, "an odd value falls back to the default");
  s.setItem("orbit.desktop.zoom", "nonsense");
  assert.equal(readZoom(s), DEFAULT_ZOOM);
});

test("CSS zoom adds only the difference over the native WebView zoom", () => {
  assert.equal(cssZoom(0.9, 0.9), 1, "Tauri already applies 90 %");
  assert.equal(cssZoom(0.9, 1), 0.9, "the browser needs the whole factor");
  assert.equal(cssZoom(1.25, 0.9), 1.389);
});

test("accents are presets with valid hex (or the theme ink) and the fonts match T49's store", () => {
  for (const accent of ACCENTS) assert.ok(accent.token === null || /^--accent-[a-z]+$/.test(accent.token), accent.id);
  const css = readFileSync(new URL("../../../../packages/ui/src/styles.css", import.meta.url), "utf8");
  for (const accent of ACCENTS.filter((a) => a.token)) assert.match(css, new RegExp(`${accent.token}:\\s*#[\\da-f]{6};`), accent.token);
  assert.deepEqual(FONTS.map((f) => f.id), ["geist", "system", "serif"]);
  assert.ok(ZOOMS.includes(DEFAULT_ZOOM));
});
