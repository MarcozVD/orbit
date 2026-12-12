/** T50 Q30: appearance presets and zoom. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACCENTS, DEFAULT_ZOOM, FONTS, ZOOMS, applyAppearance, backgroundCall, readZoom, saveZoom, zoomCall } from "./appearance.ts";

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

test("T57: the app size is the window's native zoom, never CSS zoom (which cut the edges and left the bottom short)", () => {
  assert.deepEqual(zoomCall(1.25, true), { cmd: "set_app_zoom", args: { factor: 1.25 } });
  assert.deepEqual(zoomCall(0.8, true), { cmd: "set_app_zoom", args: { factor: 0.8 } });
  assert.deepEqual(zoomCall(3, true), { cmd: "set_app_zoom", args: { factor: DEFAULT_ZOOM } }, "an odd value falls back to the default");
  assert.equal(zoomCall(1, false), null, "the browser keeps its own zoom");
  const style = new Map([["zoom", "1.389"]]);
  const root = { dataset: {}, style: { setProperty: (k, v) => style.set(k, v), removeProperty: (k) => style.delete(k) } };
  applyAppearance({ accent: null, font: "geist" }, root);
  assert.equal(style.has("zoom"), false, "a CSS zoom left by an older version is removed");
  const source = readFileSync(new URL("./appearance.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setProperty\(\s*["']zoom["']/, "no code path sets CSS zoom");
});

test("T57: the window background follows the theme, so resizing never flashes a pale band", () => {
  assert.deepEqual(backgroundCall(true, true), { cmd: "set_app_background", args: { dark: true } });
  assert.deepEqual(backgroundCall(false, true), { cmd: "set_app_background", args: { dark: false } });
  assert.equal(backgroundCall(true, false), null);
  const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  const css = readFileSync(new URL("../../../../packages/ui/src/styles.css", import.meta.url), "utf8");
  const darkBackground = /\.dark \{[^}]*?--background:\s*(#[\da-f]{6})/.exec(css)?.[1];
  assert.equal(conf.app.windows[0].backgroundColor, darkBackground, "the window starts with the dark theme background, not a light one");
  const rust = readFileSync(new URL("../../src-tauri/src/lib.rs", import.meta.url), "utf8");
  const hex = (r, g, b) => `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
  const dark = /DARK_BACKGROUND: Color = Color\((\d+), (\d+), (\d+)/.exec(rust);
  const light = /LIGHT_BACKGROUND: Color = Color\((\d+), (\d+), (\d+)/.exec(rust);
  const lightBackground = /:root \{[^}]*?--background:\s*(#[\da-f]{6})/.exec(css)?.[1];
  assert.equal(hex(dark[1], dark[2], dark[3]), darkBackground, "Rust dark colour = the CSS token");
  assert.equal(hex(light[1], light[2], light[3]), lightBackground, "Rust light colour = the CSS token");
});

test("accents are presets with valid hex (or the theme ink) and the fonts match T49's store", () => {
  for (const accent of ACCENTS) assert.ok(accent.token === null || /^--accent-[a-z]+$/.test(accent.token), accent.id);
  const css = readFileSync(new URL("../../../../packages/ui/src/styles.css", import.meta.url), "utf8");
  for (const accent of ACCENTS.filter((a) => a.token)) assert.match(css, new RegExp(`${accent.token}:\\s*#[\\da-f]{6};`), accent.token);
  assert.deepEqual(FONTS.map((f) => f.id), ["geist", "system", "serif"]);
  assert.ok(ZOOMS.includes(DEFAULT_ZOOM));
});
