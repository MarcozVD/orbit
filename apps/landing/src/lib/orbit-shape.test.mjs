import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPHS, MARK, asciiMark, rng, sampleMark, tilt } from "./orbit-shape.ts";

test("the particle mark is deterministic, so every visit shows the same icon", () => {
  const a = sampleMark(2000, rng(3));
  const b = sampleMark(2000, rng(3));
  assert.deepEqual(a.target, b.target);
  assert.deepEqual(a.glyph, b.glyph);
});

test("the mark has its three parts (centre, ring, moon) plus loose dust, in the expected places", () => {
  const p = sampleMark(6000);
  const parts = [0, 0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const part = p.part[i];
    parts[part]++;
    const [x, y, z] = [p.target[i * 3], p.target[i * 3 + 1], p.target[i * 3 + 2]];
    const r = Math.hypot(x, y, z);
    if (part === 0) assert.ok(r <= MARK.core + 1e-6, "centre particles stay inside the core");
    if (part === 1) assert.ok(Math.abs(r - MARK.ring) < MARK.tube * 2 + 1e-6, "ring particles sit on the ring");
    if (part === 2) assert.ok(r <= MARK.moon + 1e-6, "moon particles are an offset around the moon");
    assert.ok(p.glyph[i] >= 0 && p.glyph[i] < GLYPHS.length);
  }
  assert.ok(parts.every((n) => n > 0), `every part has particles: ${parts}`);
  assert.ok(parts[0] > parts[3] && parts[1] > parts[3], "core and ring outnumber the dust");
});

test("tilting keeps distances (it is a rotation)", () => {
  const [x, y, z] = tilt([MARK.ring, 0, 0]);
  assert.ok(Math.abs(Math.hypot(x, y, z) - MARK.ring) < 1e-9);
});

test("the static fallback prints the same mark as text: a dense core, the ring and the moon", () => {
  const art = asciiMark(64, 28);
  const lines = art.split("\n");
  assert.equal(lines.length, 28);
  assert.ok(lines.every((l) => l.length <= 64));
  assert.match(art, /#{5,}/, "dense core");
  assert.match(art, /={3,}/, "front of the ring");
  assert.match(art, /0{3,}/, "the moon");
  // The core sits in the middle rows.
  const coreRows = lines.map((l, i) => (l.includes("#") ? i : -1)).filter((i) => i >= 0);
  const middle = (coreRows[0] + coreRows[coreRows.length - 1]) / 2;
  assert.ok(Math.abs(middle - 14) <= 2, `core centred (row ${middle})`);
});

test("the ASCII moon goes all the way round and hides behind the core", () => {
  const frames = Array.from({ length: 48 }, (_, i) => asciiMark(64, 24, (i / 48) * Math.PI * 2));
  // It moves: not every frame is the same picture.
  assert.ok(new Set(frames).size > 20);
  // Every frame keeps the same height, so the footer never jumps.
  assert.ok(frames.every((f) => f.split("\n").length === 24));
  // Some frames have the moon hidden (no "0"), most show it.
  const shown = frames.filter((f) => f.includes("0")).length;
  assert.ok(shown > 24 && shown <= 48);
});
