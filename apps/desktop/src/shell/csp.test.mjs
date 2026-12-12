/**
 * H9: the Tauri window must not run without a Content Security Policy.
 *
 * The config is data, so this test reads it: `"csp": null` (what shipped until T68) lets a
 * compromised script load remote code, which the local-only contract (L4) forbids. The policy
 * has to keep the app working: the IPC bridge, the local API and the packaged assets.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const config = JSON.parse(
  readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"),
);
const security = config.app.security;

test("the window ships a CSP instead of null (H9)", () => {
  assert.equal(typeof security.csp, "string");
  assert.ok(security.csp.trim().length > 0);
  assert.equal(typeof security.devCsp, "string");
});

test("the policy locks the page down and keeps the local bridge reachable", () => {
  const csp = security.csp;
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  // Tauri's IPC and the local API/agentd on loopback; nothing else may be contacted.
  assert.match(csp, /connect-src [^;]*ipc:/);
  assert.match(csp, /connect-src [^;]*http:\/\/ipc\.localhost/);
  assert.match(csp, /connect-src [^;]*http:\/\/127\.0\.0\.1:\*/);
  // The eleven inline style attributes of the views need this; scripts never do.
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  assert.doesNotMatch(csp, /'unsafe-eval'/);
  assert.doesNotMatch(csp, /(?:default|script|connect|img|style)-src[^;]*\s\*(?:;|$)/);
});

test("development adds only the Vite HMR socket and its inline preamble", () => {
  const dev = security.devCsp;
  assert.match(dev, /script-src 'self' 'unsafe-inline'/);
  assert.match(dev, /connect-src [^;]*ws:\/\/localhost:1420/);
  assert.doesNotMatch(dev, /'unsafe-eval'/);
});
