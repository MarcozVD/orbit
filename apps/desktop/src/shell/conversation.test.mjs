/** Coordination between the surfaces of the one conversation (T42 Q21, T50 Q23). Turns: lib/conversation.test.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { claimVoice, hasInlineSurface, registerInline, takesTranscript } from "./conversation.ts";

test("the transcript goes to the surface that started the recording, else the panel", () => {
  claimVoice("hero");
  assert.equal(takesTranscript("hero"), true);
  assert.equal(takesTranscript("panel"), false);
  const off = registerInline("hero");
  assert.equal(hasInlineSurface(), true);
  off();
  assert.equal(hasInlineSurface(), false);
  assert.equal(takesTranscript("panel"), true, "the surface left: the panel takes over");
});
