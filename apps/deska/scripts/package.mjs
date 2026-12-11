import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const files = readdirSync(dist).sort();
const output = join(root, "orbit-lite.zip");
const staging = mkdtempSync(join(root, ".orbit-package-"));
const archive = join(staging, "orbit-lite.zip");

try {
  // Windows ships bsdtar with ZIP support. GNU tar does not write ZIP archives.
  const windows = process.platform === "win32";
  const command = windows ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "zip";
  const args = windows ? ["-caf", archive, "--"] : ["-qr", archive];
  execFileSync(command, [...args, ...files], { cwd: dist, stdio: "inherit" });
  renameSync(archive, output);
  console.info(`Package written to ${output}`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
