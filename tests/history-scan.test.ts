import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const scanner = fileURLToPath(new URL("../scripts/scan-git-history-secrets.mjs", import.meta.url));
const token = ["ghp", "a".repeat(28)].join("_");

function fixture(run: (root: string, git: (...args: string[]) => string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), "writeguard-history-"));
  const git = (...args: string[]) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`fixture git failed: ${result.stderr}`);
    return result.stdout.trim();
  };
  try {
    git("init", "--quiet");
    git("config", "user.name", "Fixture");
    git("config", "user.email", "fixture@example.test");
    mkdirSync(path.join(root, "scripts"));
    mkdirSync(path.join(root, "config"));
    copyFileSync(scanner, path.join(root, "scripts/scan-git-history-secrets.mjs"));
    writeFileSync(path.join(root, "example.txt"), `synthetic=${token}\n`);
    const blob = git("hash-object", "example.txt");
    writeFileSync(path.join(root, "config/history-scan-fixtures.json"), JSON.stringify({ version: 1, fixtures: [{
      name: "GitHub token", path: "example.txt", blob,
      sha256: createHash("sha256").update(token).digest("hex"), reason: "Synthetic unit-test fixture"
    }] }));
    git("add", "."); git("commit", "--quiet", "-m", "synthetic fixture");
    run(root, git);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

function scan(root: string) {
  return spawnSync(process.execPath, [path.join(root, "scripts/scan-git-history-secrets.mjs")], {
    cwd: root, encoding: "utf8", timeout: 15_000
  });
}

function rejects(root: string) {
  const result = scan(root);
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Potential credential-shaped values");
  expect(result.stderr).not.toContain(token);
}

describe("history scan reviewed fixtures", () => {
  it("recognizes only the exact path, blob and full value digest", () => fixture(root => {
    const result = scan(root);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("1 exact reviewed synthetic fixture matches");
  }));
  it("rejects the same value after the file changes", () => fixture((root, git) => {
    writeFileSync(path.join(root, "example.txt"), `changed context\nsynthetic=${token}\n`);
    git("add", "."); git("commit", "--quiet", "-m", "changed blob"); rejects(root);
  }));
  it("rejects an identical blob copied to another path", () => fixture((root, git) => {
    copyFileSync(path.join(root, "example.txt"), path.join(root, "copied.txt"));
    git("add", "."); git("commit", "--quiet", "-m", "copied fixture"); rejects(root);
  }));
  it("scans other branches and rejects unknown values", () => fixture((root, git) => {
    const main = git("rev-parse", "--abbrev-ref", "HEAD");
    git("checkout", "--quiet", "-b", "other");
    writeFileSync(path.join(root, "unknown.txt"), ["ghp", "b".repeat(28)].join("_"));
    git("add", "."); git("commit", "--quiet", "-m", "unknown value");
    git("checkout", "--quiet", main); rejects(root);
  }));
  it("rejects a wrong full digest even when the path and blob match", () => fixture(root => {
    const configPath = path.join(root, "config/history-scan-fixtures.json");
    const config = JSON.parse(readFileSync(configPath, "utf8"));
    config.fixtures[0].sha256 = "0".repeat(64);
    writeFileSync(configPath, JSON.stringify(config)); rejects(root);
  }));
  it("fails closed on invalid exception configuration", () => fixture(root => {
    writeFileSync(path.join(root, "config/history-scan-fixtures.json"), '{"version":1,"fixtures":[{}]}');
    const result = scan(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Invalid history-scan fixture configuration");
    expect(result.stderr).not.toContain(token);
  }));
});
