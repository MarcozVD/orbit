import { test } from "node:test";
import assert from "node:assert/strict";
import { MARK, sampleMark } from "../lib/orbit-shape.ts";
import { layoutOrb } from "./orb.ts";

test("liquid glyphs occupy distinct curved cells and preserve dust and scatter", () => {
  for (const budget of [2500, 5400]) {
    const data = sampleMark(budget);
    const before = sampleMark(budget);
    layoutOrb(data);
    assert.deepEqual(data.scatter, before.scatter);
    const cells = new Set();
    data.part.forEach((part, i) => {
      const point = data.target.subarray(i * 3, i * 3 + 3);
      const [x, y, z] = point;
      if (part === 3) assert.deepEqual(point, before.target.subarray(i * 3, i * 3 + 3));
      else if (part === 1) {
        assert.ok(x >= 0 && x < Math.PI * 2 && Math.abs(y) <= .5 && z >= 0 && z <= 1);
      } else {
        const key = [part, x, y].join(",");
        assert.ok(!cells.has(key));
        cells.add(key);
        assert.ok(Math.abs(Math.hypot(x, y, z) - (part ? MARK.moon : MARK.core)) < 1e-6);
      }
    });
  }
});
