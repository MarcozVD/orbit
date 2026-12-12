/**
 * H9: the Tauri window must not run without a Content Security Policy, and the policy must name
 * the loopback ports exactly (P2 of #68: `http://127.0.0.1:*` was a wildcard over all of
 * loopback).
 *
 * The config is data, so this test reads it and also reads the Rust sources that own the ports:
 * the local API's default port and the agent service ports the desktop app binds. A change on
 * either side makes this fail instead of shipping a stale policy.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const config = JSON.parse(
  readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"),
);
const security = config.app.security;

/** `directive → sources` of one policy. */
function directives(csp) {
  return csp
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, ...sources] = part.split(/\s+/);
      return { name, sources };
    });
}

const TARGETS = [security.csp, security.devCsp];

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
  // Tauri's IPC; the loopback ports are checked exactly below.
  assert.match(csp, /connect-src [^;]*ipc:/);
  assert.match(csp, /connect-src [^;]*http:\/\/ipc\.localhost/);
  // The eleven inline style attributes of the views need this; scripts never do.
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  assert.doesNotMatch(csp, /'unsafe-eval'/);
});

test("no source in any directive is a wildcard of host or port (P2 of #68)", () => {
  for (const csp of TARGETS) {
    for (const { name, sources } of directives(csp)) {
      for (const source of sources) {
        assert.doesNotMatch(source, /\*/, `${name} has a wildcard source: ${source}`);
      }
    }
  }
});

test("every http source names an exact loopback host and an explicit port", () => {
  for (const csp of TARGETS) {
    const connect = directives(csp).find((directive) => directive.name === "connect-src");
    assert.ok(connect, "connect-src is required");
    for (const source of connect.sources) {
      if (["'self'", "ipc:", "http://ipc.localhost"].includes(source)) continue;
      assert.match(
        source,
        /^http:\/\/127\.0\.0\.1:\d{1,5}$|^ws:\/\/localhost:1420$/,
        `unexpected connect-src source: ${source}`,
      );
    }
  }
});

test("the ports match the ones the Rust services really use", () => {
  const repo = new URL("../../../../", import.meta.url);
  const api = readFileSync(new URL("crates/api/src/lib.rs", repo), "utf8");
  const agents = readFileSync(new URL("apps/desktop/src-tauri/src/agents.rs", repo), "utf8");
  const apiPort = /pub const DEFAULT_PORT: u16 = (\d+);/.exec(api)?.[1];
  const agentPorts = [...agents.matchAll(/127\.0\.0\.1:(\d+)/g)].map((match) => match[1]);
  assert.ok(apiPort, "the API default port must be a literal in crates/api/src/lib.rs");
  assert.ok(agentPorts.length > 0, "the agent service ports must be literals in agents.rs");
  const connect = directives(security.csp).find((directive) => directive.name === "connect-src");
  for (const port of [apiPort, ...agentPorts]) {
    assert.ok(
      connect.sources.includes(`http://127.0.0.1:${port}`),
      `connect-src must allow http://127.0.0.1:${port}`,
    );
  }
});

test("development adds only the Vite HMR socket and its inline preamble", () => {
  const dev = security.devCsp;
  assert.match(dev, /script-src 'self' 'unsafe-inline'/);
  assert.match(dev, /connect-src [^;]*ws:\/\/localhost:1420/);
  assert.doesNotMatch(dev, /'unsafe-eval'/);
});
