import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { orbStateFor } from "../../../packages/ui/src/assistant/orb-state.ts";
import { newIds } from "../src/lib/fresh.ts";

const css = readFileSync(new URL("../../../packages/ui/src/styles.css", import.meta.url), "utf8");

function tokens(selector) {
  const block = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  const out = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2];
  return out;
}
const light = tokens(":root");
const dark = { ...light, ...tokens("\\.dark") };

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Text pairs used by the app: main text, secondary text, accent text/buttons, status badges (T27, AA = 4.5).
const PAIRS = [
  ["foreground", "background"],
  ["foreground", "surface"],
  ["foreground", "muted"],
  ["muted-foreground", "surface"],
  ["muted-foreground", "background"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
  ["accent", "surface"],
  ["accent", "accent-soft"],
  ["danger", "surface"],
  ["danger", "danger-soft"],
  ["warn", "surface"],
  ["warn", "warn-soft"],
  ["ok", "surface"],
  ["ok", "ok-soft"],
];

test("the Sky palette has the agreed anchors", () => {
  assert.equal(light.background, "#f4f5f8");
  assert.equal(light.surface, "#ffffff");
  assert.equal(light.accent, "#2a5ce6");
  assert.equal(dark.background, "#141416");
  assert.equal(dark.surface, "#1c1c1f");
  assert.equal(dark.accent, "#5b83eb");
  assert.equal(light["sky-via"], "#8eaaf0");
});

for (const [name, palette] of [["light", light], ["dark", dark]]) {
  test(`text contrast reaches AA (4.5:1) in ${name}`, () => {
    const failures = [];
    for (const [fg, bg] of PAIRS) {
      const r = ratio(palette[fg], palette[bg]);
      if (r < 4.5) failures.push(`${fg} on ${bg}: ${r.toFixed(2)}`);
    }
    assert.deepEqual(failures, []);
  });
}

test("the gradient stays readable: every stop of both gradients gives the text 4.5:1", () => {
  // Mirrors `.sky-header` (over the surface) and `.sky-onboarding` (over the frame) in `apps/desktop/src/index.css`.
  const mix = (a, b, pct) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * pct + parseInt(b.slice(i, i + 2), 16) * (1 - pct)).toString(16).padStart(2, "0")).join("");
  const css2 = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  const stops = [...css2.matchAll(/color-mix\(in srgb, var\(--sky-(from|via)\) (\d+)%, var\(--(surface|background)\)\)/g)];
  assert.equal(stops.length, 4, "four mixed stops");
  for (const palette of [light, dark]) {
    for (const [, token, pct, base] of stops) {
      const color = mix(palette[`sky-${token}`], palette[base], Number(pct) / 100);
      assert.ok(ratio(palette.foreground, color) >= 4.5, `foreground on ${token} ${pct}% over ${base}`);
      assert.ok(ratio(palette["muted-foreground"], color) >= 4.5, `muted foreground on ${token} ${pct}% over ${base}`);
    }
  }
});

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules") return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

test("no loose hex colours outside the token file", () => {
  const roots = [new URL("../src/", import.meta.url), new URL("../../../packages/ui/src/", import.meta.url)].map((u) => u.pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  const offenders = [];
  for (const root of roots) {
    for (const file of walk(root)) {
      if (!/\.(tsx?|css)$/.test(file) || file.endsWith("styles.css") || file.endsWith(".test.mjs")) continue;
      const text = readFileSync(file, "utf8");
      if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/.test(text.replace(/&#\d+;|href="#|\/\/.*$/gm, ""))) offenders.push(file.slice(file.indexOf("orbit-wt") + 9));
    }
  }
  assert.deepEqual(offenders, []);
});

test("Geist and Geist Mono are the app fonts", () => {
  assert.match(css, /font-family:\s*"Geist"/);
  assert.match(css, /font-family:\s*"Geist Mono"/);
  assert.match(css, /--font-sans:\s*"Geist"/);
  assert.match(css, /--font-mono:\s*"Geist Mono"/);
});

test("the orb shows what the assistant is doing", () => {
  assert.equal(orbStateFor({ thinking: false }), "breathing");
  assert.equal(orbStateFor({ thinking: true }), "working");
  assert.equal(orbStateFor({ thinking: true, steps: [{ status: "running" }] }), "weaving");
  assert.equal(orbStateFor({ thinking: true, steps: [{ status: "ok" }] }), "working");
  assert.equal(orbStateFor({ thinking: false, voice: { state: "recording" } }), "listening");
  assert.equal(orbStateFor({ thinking: false, voice: { state: "transcribing" } }), "searching");
  assert.equal(orbStateFor({ thinking: true, voice: { state: "recording" } }), "listening", "the microphone wins");
});

test("only deadlines that arrive after the first load are new", () => {
  const first = newIds(null, ["a", "b"]);
  assert.deepEqual(first.fresh, [], "nothing is new when the app opens");
  const next = newIds(first.seen, ["a", "b", "c"]);
  assert.deepEqual(next.fresh, ["c"]);
  assert.deepEqual(newIds(next.seen, ["a", "b", "c"]).fresh, [], "it is new once");
});
