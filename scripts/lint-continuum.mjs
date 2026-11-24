import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const roots = [
  "apps/continuum-cli",
  "packages/continuum",
  "packages/continuum-db",
  "tests"
];

async function collect(relativeRoot) {
  const absoluteRoot = path.join(workspaceRoot, relativeRoot);
  const entries = await readdir(absoluteRoot, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.join(relativeRoot, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collect(relative)));
    } else if (
      entry.isFile() &&
      entry.name.endsWith(".ts") &&
      (relativeRoot !== "tests" || entry.name.startsWith("continuum-"))
    ) {
      files.push(relative);
    }
  }
  return files;
}

const files = [];
for (const root of roots) files.push(...(await collect(root)));

const forbidden = [
  { pattern: /@ts-ignore/u, message: "TypeScript suppression is forbidden" },
  { pattern: /\bas\s+any\b/u, message: "unsafe any assertion is forbidden" },
  { pattern: /:\s*any\b/u, message: "explicit any is forbidden" },
  { pattern: /\beval\s*\(/u, message: "eval is forbidden" },
  { pattern: /\bexecSync\s*\(/u, message: "execSync is forbidden" },
  { pattern: /shell:\s*true/u, message: "shell execution is forbidden" },
  {
    pattern: /packages\/(?:core|writeguard)|@closure\/writeguard|@writeguard\//u,
    message: "Continuum must not import WriteGuard implementation code"
  }
];

const failures = [];
for (const relative of files.sort()) {
  const content = await readFile(path.join(workspaceRoot, relative), "utf8");
  const normalized = relative.replaceAll("\\", "/");
  for (const rule of forbidden) {
    if (rule.pattern.test(content)) failures.push(`${normalized}: ${rule.message}`);
  }
  if (
    content.includes('from "node:child_process"') &&
    normalized !== "packages/continuum/src/verification.ts"
  ) {
    failures.push(`${normalized}: child_process is only allowed in the verifier boundary`);
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Continuum architectural lint passed for ${files.length} TypeScript files.`);
}
