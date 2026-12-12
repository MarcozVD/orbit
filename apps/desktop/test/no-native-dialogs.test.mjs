import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const roots = ["apps/desktop/src", "packages/ui/src", "apps/landing/src"];

function* sources(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sources(path);
    else if (/\.(ts|tsx)$/.test(name)) yield path;
  }
}

// T78: Orbit never shows the browser's own dialogs («localhost dice…»); it uses its own UI.
test("no window.confirm, alert or prompt anywhere in the app", () => {
  // The app has its own `confirm()` functions (AgentChain, doc.confirm); only the global ones count.
  const native = /(?:\b(?:window|globalThis|self)\.(?:confirm|alert|prompt)|(?<![.\w])alert)\s*\(/;
  const hits = [];
  for (const root of roots) {
    for (const file of sources(join(repo, root))) {
      readFileSync(file, "utf8").split("\n").forEach((line, i) => {
        const code = line.replace(/\/\/.*$/, "").replace(/^\s*\*.*$/, "");
        if (native.test(code)) hits.push(`${file.slice(repo.length)}:${i + 1}: ${line.trim()}`);
      });
    }
  }
  assert.deepEqual(hits, []);
});
