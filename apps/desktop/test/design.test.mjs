import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";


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
  ["brand-foreground", "brand"],
  ["brand", "surface"],
  ["brand", "brand-soft"],
  ["danger", "surface"],
  ["danger", "danger-soft"],
  ["warn", "surface"],
  ["warn", "warn-soft"],
  ["ok", "surface"],
  ["ok", "ok-soft"],
];

test("the Mono palette has the agreed anchors (T42 Q1/Q15)", () => {
  assert.equal(light["mono-0"], "#f2f2f2");
  assert.equal(light["mono-1"], "#8a8a8a");
  assert.equal(light["mono-2"], "#262626");
  assert.equal(light["mono-3"], "#060606");
  assert.equal(light.surface, "#f2f2f2");
  assert.equal(light.foreground, "#060606");
  assert.equal(dark.background, "#060606");
  assert.equal(dark.foreground, "#f2f2f2");
  assert.equal(dark.border, "#262626");
  assert.equal(dark["muted-foreground"], "#8a8a8a");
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
      // Attribute selectors such as `[stroke='#ccc']` (shadcn Chart) match a library's default, they paint nothing.
      if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/.test(text.replace(/&#\d+;|href="#|\/\/.*$|\[(?:stroke|fill)='#[0-9a-fA-F]{3,6}'\]/gm, ""))) offenders.push(file.slice(file.indexOf("orbit-wt") + 9));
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
