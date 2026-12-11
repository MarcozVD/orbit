/**
 * Smoke test for Inicio (T34): the page must paint and stay responsive with the API connected.
 *
 * Catches the class of bug QA hit: `#root` empty and the renderer frozen (no answer to a script
 * injection). Not part of `check.sh` because it needs a running app and Playwright:
 *
 *   pnpm --filter desktop dev            # or the Tauri window
 *   npx playwright install chromium      # once
 *   node scripts/smoke-home.mjs http://localhost:1420
 *
 * Optional: `ORBIT_SMOKE_PROFILE=profile:student` and, in a machine where 1420 is taken by
 * another process, `ORBIT_SMOKE_MAP=127.0.0.2`.
 */

import { chromium } from "playwright";

const url = process.argv[2] ?? "http://localhost:1420";
const profile = process.env.ORBIT_SMOKE_PROFILE ?? "profile:lawyer";
const map = process.env.ORBIT_SMOKE_MAP;

const args = map ? ["--disable-ipv6", `--host-resolver-rules=MAP localhost ${map}`] : [];
const executablePath = process.env.ORBIT_SMOKE_CHROMIUM || undefined;
const browser = await chromium.launch({ headless: true, args, ...(executablePath ? { executablePath } : {}) });
let failed = false;

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((id) => window.localStorage.setItem("orbit.profile", id), profile);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const started = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
  console.log(`domcontentloaded in ${Date.now() - started} ms`);

  await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 15_000 });
  console.log(`Inicio painted in ${Date.now() - started} ms: ${await page.getByRole("heading", { level: 1 }).innerText()}`);

  // A frozen renderer never answers this; that was the symptom QA reported.
  const alive = await Promise.race([
    page.evaluate(() => ({ root: document.getElementById("root")?.childElementCount ?? 0 })),
    new Promise((resolve) => setTimeout(() => resolve(null), 3_000)),
  ]);
  if (!alive || alive.root === 0) {
    failed = true;
    console.error("FAIL: the page did not answer within 3 s (renderer frozen or root empty)");
  } else {
    console.log(`responsive: root has ${alive.root} children`);
  }
  if (errors.length > 0) {
    failed = true;
    console.error("FAIL: page errors", errors);
  }
  await context.close();
} catch (error) {
  failed = true;
  console.error("FAIL:", error.message);
} finally {
  await browser.close();
}

if (failed) process.exit(1);
console.log("smoke-home: OK");
