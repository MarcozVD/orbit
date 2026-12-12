/**
 * Pure pieces of the desktop notification path (T22): when to show a Windows toast, how the
 * numeric id is derived, and the pending-answer store. No Tauri, no network.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { numericId, openDesktopNotice, shouldNotifyDesktop } from "./desktop.ts";
import {
  addPendingNotice,
  pendingNotices,
  removePendingNotice,
  resetPendingNotices,
} from "./pending.ts";

test("a toast is only shown when Orbit is not in front", () => {
  assert.equal(shouldNotifyDesktop({ focused: true, minimized: false, visible: true }), false);
  assert.equal(shouldNotifyDesktop({ focused: false, minimized: false, visible: true }), true);
  assert.equal(shouldNotifyDesktop({ focused: true, minimized: true, visible: true }), true);
  assert.equal(shouldNotifyDesktop({ focused: true, minimized: false, visible: false }), true);
});

test("numeric ids are stable, positive and distinct for distinct keys", () => {
  const a = numericId("notice:1");
  assert.equal(a, numericId("notice:1"));
  assert.ok(a > 0 && a < 2_147_483_647);
  assert.notEqual(a, numericId("notice:2"));
});

test("a tap waits for the window to restore before opening its destination", async () => {
  let restored = false;
  let opened = false;
  await openDesktopNotice(
    () => {
      assert.equal(restored, true);
      opened = true;
    },
    () => true,
    async () => {
      await Promise.resolve();
      restored = true;
    },
  );
  assert.equal(opened, true);
});

test("a tap skips navigation if the profile changes during restore", async () => {
  let inScope = true;
  await openDesktopNotice(
    () => assert.fail("must not open a notice for another profile"),
    () => inScope,
    async () => { inScope = false; },
  );
});

test("pending notices dedupe by id and disappear when answered", () => {
  resetPendingNotices();
  addPendingNotice({ id: "n1", blockId: "b1", message: "¿Te reservo una hora?" });
  addPendingNotice({ id: "n1", blockId: "b1", message: "¿Te reservo una hora?" });
  addPendingNotice({ id: "n2", blockId: "b2", message: "Otra" });
  assert.deepEqual(pendingNotices().map((n) => n.id), ["n1", "n2"]);
  removePendingNotice("n1");
  assert.deepEqual(pendingNotices().map((n) => n.id), ["n2"]);
  removePendingNotice("n2");
  assert.deepEqual(pendingNotices(), []);
});
