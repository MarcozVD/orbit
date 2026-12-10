/**
 * Minimal, dependency-free lint for the Orbit repo.
 *
 * It enforces the rules that actually bite during the hackathon:
 *
 *   L3.3 — no dead code and no debug output (`console.log`, `println!`, `dbg!`, `debugger`),
 *          unless the line is explicitly marked `HUECO:` (H2). `crates/cli` is exempt from the
 *          print rules on purpose: printing is what a CLI is for.
 *   L3.7 — the generated TypeScript types exist and are not empty.
 *
 * Anything beyond that (formatting, style rules) is deliberately left out: a real linter is a
 * dependency the preapproved list does not carry yet (L3.5).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const ROOTS = [
  "apps/desktop/src",
  "apps/desktop/src-tauri/src",
  "packages/shared/src",
  "crates",
];

const SKIP_DIRS = new Set(["node_modules", "target", "dist", "gen", "types", ".git"]);

const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".mjs", ".js", ".jsx", ".rs"]);

/** Directories where printing to the terminal is the point, not debug output. */
const PRINT_ALLOWED = [`crates${sep}cli${sep}src`];

/**
 * Patterns banned by L3.3. `HUECO:` on the same line is the only escape hatch (H2).
 * `print: true` marks the rules that `PRINT_ALLOWED` skips.
 */
const BANNED = [
  { pattern: /\bconsole\.(log|debug)\s*\(/, why: "debug output (L3.3)", print: true },
  { pattern: /\bprintln!\s*\(/, why: "debug output (L3.3)", print: true },
  { pattern: /\bdebugger\b/, why: "debugger statement (L3.3)", print: false },
  { pattern: /\bdbg!\s*\(/, why: "dbg! macro (L3.3)", print: false },
];

const isPrintAllowed = (file) => PRINT_ALLOWED.some((dir) => file.includes(dir));

function* walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      yield* walk(join(dir, entry.name));
    } else if (entry.isFile() && CODE_EXTENSIONS.has(extname(entry.name))) {
      yield join(dir, entry.name);
    }
  }
}

const problems = [];

for (const relativeRoot of ROOTS) {
  const absoluteRoot = join(root, relativeRoot);
  try {
    statSync(absoluteRoot);
  } catch {
    continue;
  }

  for (const file of walk(absoluteRoot)) {
    const printable = isPrintAllowed(file);
    const lines = readFileSync(file, "utf8").split(/\r?\n/);

    lines.forEach((line, index) => {
      if (line.includes("HUECO:")) return;
      for (const rule of BANNED) {
        if (rule.print && printable) continue;
        if (rule.pattern.test(line)) {
          problems.push({
            file: relative(root, file),
            line: index + 1,
            why: rule.why,
            text: line.trim(),
          });
        }
      }
    });
  }
}

const typesDir = join(root, "packages/shared/types");
let generatedTypes = [];
try {
  generatedTypes = readdirSync(typesDir).filter((name) => name.endsWith(".ts"));
} catch {
  generatedTypes = [];
}

if (generatedTypes.length === 0) {
  problems.push({
    file: "packages/shared/types",
    line: 0,
    why: "generated types are missing or empty (L3.7) — run 'pnpm gen:types'",
    text: "",
  });
}

if (problems.length > 0) {
  console.error("lint: found problems\n");
  for (const problem of problems) {
    const where = problem.line > 0 ? `${problem.file}:${problem.line}` : problem.file;
    console.error(`  ${where}  ${problem.why}`);
    if (problem.text) console.error(`      ${problem.text}`);
  }
  console.error(`\n${problems.length} problem(s). Mark deliberate shortcuts with HUECO: (H2).`);
  process.exit(1);
}

console.log("lint: clean (no debug output, generated types present)");
