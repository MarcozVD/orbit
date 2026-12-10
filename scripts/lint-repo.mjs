/**
 * The two repo checks ESLint cannot make. The JS/TS/TSX side lives in `eslint.config.mjs`;
 * `pnpm lint` runs ESLint first, then this. Nothing here overlaps with ESLint (D26).
 *
 *   L3.3 — no Rust debug output (`println!`) unless the line is marked `HUECO:` (H2).
 *          `crates/cli` is exempt on purpose: printing is what a CLI is for. `dbg!` is already a
 *          `-D warnings` clippy failure, and `debugger`/`console.*` are ESLint's job, so this only
 *          polices `println!` in Rust.
 *   L3.7 — the generated TypeScript types exist and are not empty.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const RUST_ROOTS = ["apps/desktop/src-tauri/src", "crates"];
const SKIP_DIRS = new Set(["node_modules", "target", "dist", "gen", "types", ".git"]);

/** Directories where printing to the terminal is the point, not debug output. */
const PRINT_ALLOWED = [`crates${sep}cli${sep}src`];

const BANNED = [{ pattern: /\bprintln!\s*\(/, why: "debug output (L3.3)" }];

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
    } else if (entry.isFile() && extname(entry.name) === ".rs") {
      yield join(dir, entry.name);
    }
  }
}

const problems = [];

for (const relativeRoot of RUST_ROOTS) {
  const absoluteRoot = join(root, relativeRoot);
  try {
    statSync(absoluteRoot);
  } catch {
    continue;
  }

  for (const file of walk(absoluteRoot)) {
    if (isPrintAllowed(file)) continue;
    const lines = readFileSync(file, "utf8").split(/\r?\n/);

    lines.forEach((line, index) => {
      if (line.includes("HUECO:")) return;
      for (const rule of BANNED) {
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
  console.error("lint-repo: found problems\n");
  for (const problem of problems) {
    const where = problem.line > 0 ? `${problem.file}:${problem.line}` : problem.file;
    console.error(`  ${where}  ${problem.why}`);
    if (problem.text) console.error(`      ${problem.text}`);
  }
  console.error(`\n${problems.length} problem(s). Mark deliberate shortcuts with HUECO: (H2).`);
  process.exit(1);
}

console.log("lint-repo: clean (no Rust debug output, generated types present)");
