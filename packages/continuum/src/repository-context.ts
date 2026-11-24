import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { redactText } from "./redaction.js";
import type { RepositoryFile } from "./types.js";

const deniedDirectories = new Set([
  ".git",
  ".github",
  ".next",
  ".turbo",
  "build",
  "coverage",
  "dist",
  "node_modules"
]);
const allowedExtensions = new Set([".cjs", ".cts", ".js", ".json", ".mjs", ".mts", ".ts"]);

export interface RepositoryContextLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
}

const defaultLimits: RepositoryContextLimits = {
  maxFiles: 30,
  maxFileBytes: 20_000,
  maxTotalBytes: 80_000
};

function isDeniedFile(relativePath: string): boolean {
  const name = path.posix.basename(relativePath).toLowerCase();
  return (
    name === ".env" ||
    name.startsWith(".env.") ||
    name.endsWith(".pem") ||
    name.endsWith(".key") ||
    name.includes("credential") ||
    name.includes("secret")
  );
}

export async function collectRepositoryContext(
  repositoryRoot: string,
  limits: RepositoryContextLimits = defaultLimits
): Promise<RepositoryFile[]> {
  const files: RepositoryFile[] = [];
  let totalBytes = 0;

  async function visit(relativeDirectory: string): Promise<void> {
    const directory = path.join(repositoryRoot, relativeDirectory);
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const relativePath = path.posix.join(
        relativeDirectory.split(path.sep).join(path.posix.sep),
        entry.name
      );
      if (entry.isDirectory()) {
        if (!deniedDirectories.has(entry.name)) await visit(relativePath);
        continue;
      }
      if (!entry.isFile() || isDeniedFile(relativePath)) continue;
      if (!allowedExtensions.has(path.extname(entry.name).toLowerCase())) continue;
      if (files.length >= limits.maxFiles) {
        throw new Error(`Repository context exceeds ${limits.maxFiles} files`);
      }
      const absolutePath = path.resolve(repositoryRoot, relativePath);
      const metadata = await lstat(absolutePath);
      if (!metadata.isFile() || metadata.isSymbolicLink()) continue;
      if (metadata.size > limits.maxFileBytes) {
        throw new Error(`Repository context file exceeds ${limits.maxFileBytes} bytes: ${relativePath}`);
      }
      totalBytes += metadata.size;
      if (totalBytes > limits.maxTotalBytes) {
        throw new Error(`Repository context exceeds ${limits.maxTotalBytes} bytes`);
      }
      files.push({
        path: relativePath,
        content: redactText(await readFile(absolutePath, "utf8"))
      });
    }
  }

  await visit("");
  return files;
}
