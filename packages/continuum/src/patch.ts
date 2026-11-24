import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PatchProposal } from "./types.js";

export interface AppliedPatch {
  files: string[];
  diff: string;
  diffBytes: number;
}

function wholeFileDiff(relativePath: string, before: string, after: string): string {
  const beforeLines = before.replace(/\r\n/gu, "\n").split("\n");
  const afterLines = after.replace(/\r\n/gu, "\n").split("\n");
  return [
    `diff --git a/${relativePath} b/${relativePath}`,
    `--- a/${relativePath}`,
    `+++ b/${relativePath}`,
    `@@ -1,${beforeLines.length} +1,${afterLines.length} @@`,
    ...beforeLines.map((line) => `-${line}`),
    ...afterLines.map((line) => `+${line}`)
  ].join("\n");
}

function safeTarget(repositoryRoot: string, relativePath: string): string {
  const root = path.resolve(repositoryRoot);
  const target = path.resolve(root, relativePath);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Patch target escapes repository root: ${relativePath}`);
  }
  return target;
}

export async function applyValidatedPatch(
  repositoryRoot: string,
  proposal: PatchProposal
): Promise<AppliedPatch> {
  const canonicalRoot = await realpath(repositoryRoot);
  const prepared: Array<{
    relativePath: string;
    target: string;
    before: string;
    after: string;
  }> = [];
  for (const edit of proposal.edits) {
    const target = safeTarget(repositoryRoot, edit.path);
    const metadata = await lstat(target);
    const canonicalTarget = await realpath(target);
    if (
      !metadata.isFile() ||
      metadata.isSymbolicLink() ||
      !canonicalTarget.startsWith(`${canonicalRoot}${path.sep}`)
    ) {
      throw new Error(`Patch target must be a regular in-repository file: ${edit.path}`);
    }
    prepared.push({
      relativePath: edit.path,
      target,
      before: await readFile(target, "utf8"),
      after: edit.content
    });
  }

  const diffs: string[] = [];
  for (const edit of prepared) {
    diffs.push(wholeFileDiff(edit.relativePath, edit.before, edit.after));
    await writeFile(edit.target, edit.after, "utf8");
  }
  const diff = `${diffs.join("\n")}\n`;
  return {
    files: proposal.edits.map((edit) => edit.path),
    diff,
    diffBytes: Buffer.byteLength(diff)
  };
}

export async function diffRepositoryFiles(
  beforeRoot: string,
  afterRoot: string,
  relativePaths: readonly string[]
): Promise<AppliedPatch> {
  const diffs: string[] = [];
  const files: string[] = [];
  for (const relativePath of relativePaths) {
    const beforeTarget = safeTarget(beforeRoot, relativePath);
    const afterTarget = safeTarget(afterRoot, relativePath);
    const [beforeMetadata, afterMetadata] = await Promise.all([
      lstat(beforeTarget),
      lstat(afterTarget)
    ]);
    if (
      !beforeMetadata.isFile() ||
      beforeMetadata.isSymbolicLink() ||
      !afterMetadata.isFile() ||
      afterMetadata.isSymbolicLink()
    ) {
      throw new Error(`Diff target must be a regular file: ${relativePath}`);
    }
    const [before, after] = await Promise.all([
      readFile(beforeTarget, "utf8"),
      readFile(afterTarget, "utf8")
    ]);
    if (before === after) continue;
    files.push(relativePath);
    diffs.push(wholeFileDiff(relativePath, before, after));
  }
  const diff = diffs.length === 0 ? "" : `${diffs.join("\n")}\n`;
  return { files, diff, diffBytes: Buffer.byteLength(diff) };
}
