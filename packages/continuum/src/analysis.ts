import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type {
  AnalysisEvidence,
  AnalysisFinding,
  ChangeContract
} from "./types.js";

const sourceExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);
const ignoredDirectories = new Set([".git", "node_modules", "dist", "coverage"]);

async function sourceFiles(root: string, current = root): Promise<string[]> {
  const entries = await readdir(current, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) files.push(...(await sourceFiles(root, absolute)));
      continue;
    }
    if (entry.isFile() && sourceExtensions.has(path.extname(entry.name))) {
      files.push(path.relative(root, absolute).replaceAll("\\", "/"));
    }
  }
  return files;
}

function lineNumber(content: string, offset: number): number {
  return content.slice(0, offset).split("\n").length;
}

function evidence(
  file: string,
  content: string,
  pattern: RegExp,
  symbol: string,
  reason: string
): AnalysisEvidence | null {
  const match = pattern.exec(content);
  if (match?.index === undefined) return null;
  return { file, line: lineNumber(content, match.index), symbol, reason };
}

async function dependencyVersion(repositoryRoot: string): Promise<string | null> {
  const raw = await readFile(path.join(repositoryRoot, "package.json"), "utf8");
  const manifest = JSON.parse(raw) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  return manifest.dependencies?.["@paykit/sdk"] ?? manifest.devDependencies?.["@paykit/sdk"] ?? null;
}

export async function analyzeRepository(
  repositoryRoot: string,
  contract: ChangeContract
): Promise<AnalysisFinding> {
  if (contract.provider !== "PayKit") {
    throw new Error(`Deterministic analyzer does not support provider ${contract.provider}`);
  }
  const files = await sourceFiles(repositoryRoot);
  const affectedEvidence: AnalysisEvidence[] = [];
  const modernEvidence: AnalysisEvidence[] = [];
  let handlesRequiredAction = false;
  let mapsClientSecret = false;

  for (const file of files) {
    const content = await readFile(path.join(repositoryRoot, file), "utf8");
    const oldCall = evidence(
      file,
      content,
      /\bcharges\s*\.\s*create\s*\(/u,
      "charges.create",
      "Calls the PayKit v1 charge operation removed by the target version."
    );
    if (oldCall) affectedEvidence.push(oldCall);
    const modernCall = evidence(
      file,
      content,
      /\bpaymentIntents\s*\.\s*create\s*\(/u,
      "paymentIntents.create",
      "Calls the PayKit v2 payment-intent operation."
    );
    if (modernCall) modernEvidence.push(modernCall);
    handlesRequiredAction ||= /status\s*===\s*["']requires_action["']/u.test(content);
    mapsClientSecret ||= /\bclient_secret\b/u.test(content) && /\bclientSecret\b/u.test(content);
  }

  const version = await dependencyVersion(repositoryRoot);
  if (affectedEvidence.length > 0) {
    return {
      classification: "AFFECTED",
      summary:
        "Direct PayKit v1 charge usage will break on v2 and must adopt payment intents plus requires_action handling.",
      dependencyVersion: version,
      evidence: affectedEvidence
    };
  }
  if (modernEvidence.length > 0 && handlesRequiredAction && mapsClientSecret) {
    return {
      classification: "COMPATIBLE",
      summary:
        "The repository already creates payment intents and preserves the requires_action client secret.",
      dependencyVersion: version,
      evidence: modernEvidence
    };
  }
  return {
    classification: "UNRESOLVED",
    summary:
      "No conclusive PayKit v1 call or complete PayKit v2 behavioral implementation was found.",
    dependencyVersion: version,
    evidence: modernEvidence
  };
}
