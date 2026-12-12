import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const board = readFileSync(new URL("../src/board/ViewScreen.tsx", import.meta.url), "utf8");

// The "temblor": both scrollbars appearing and vanishing in a loop at 100 % zoom. The guard is that every
// scroll container of the board and of its boxes reserves its gutter and has no horizontal scroll.
test("the scroll container reserves its gutter and never scrolls sideways", () => {
  const rule = css.match(/\.orbit-scroll\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(rule, /scrollbar-gutter:\s*stable both-edges/);
  assert.match(rule, /overflow-x:\s*hidden/);
  assert.match(rule, /overflow-y:\s*auto/);
});

test("the view and every module use that container, with no bare overflow-auto", () => {
  assert.match(board, /orbit-scroll h-full px-6 pb-6 pt-5" data-testid="view-screen"/);
  assert.match(board, /orbit-panel orbit-scroll min-h-0 flex-1 p-3/);
  assert.doesNotMatch(board, /overflow-auto/);
});
