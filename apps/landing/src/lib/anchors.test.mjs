import { test } from "node:test";
import assert from "node:assert/strict";
import { glideDuration } from "./anchors.ts";

test("glide time grows with distance and stays bounded", () => {
  assert.equal(glideDuration(0), 0.6);
  assert.ok(glideDuration(2000) < glideDuration(3500));
  assert.equal(glideDuration(-50000), 1.6);
});
