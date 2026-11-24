import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const roots = [
  "apps/continuum-cli",
  "demo-repositories/direct-shop",
  "docs/continuum",
  "evidence/continuum",
  "fixtures/continuum",
  "packages/continuum",
  "packages/continuum-db"
];
const rootFiles = [
  ".env.example",
  "docker-compose.continuum.yml",
  "package.json",
  "README.md"
];
const textExtensions = new Set([
  ".json",
  ".md",
  ".mjs",
  ".sql",
  ".ts",
  ".yml"
]);

async function collect(relativeRoot) {
  const absoluteRoot = path.join(workspaceRoot, relativeRoot);
  const entries = await readdir(absoluteRoot, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.join(relativeRoot, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "runtime") files.push(...(await collect(relative)));
    } else if (entry.isFile() && textExtensions.has(path.extname(entry.name))) {
      files.push(relative);
    }
  }
  return files;
}

const files = [...rootFiles];
for (const root of roots) files.push(...(await collect(root)));

const failures = [];
for (const relative of files.sort()) {
  const content = await readFile(path.join(workspaceRoot, relative), "utf8");
  const normalized = relative.replaceAll("\\", "/");
  if (!content.endsWith("\n")) failures.push(`${normalized}: missing final newline`);
  if (content.includes("\t")) failures.push(`${normalized}: tab character`);
  const lines = content.split(/\r?\n/u);
  lines.forEach((line, index) => {
    if (/[ \t]+$/u.test(line)) {
      failures.push(`${normalized}:${index + 1}: trailing whitespace`);
    }
  });
  if (path.extname(relative) === ".json") {
    try {
      JSON.parse(content);
    } catch (error) {
      failures.push(`${normalized}: invalid JSON (${error.message})`);
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Continuum formatting check passed for ${files.length} files.`);
}
