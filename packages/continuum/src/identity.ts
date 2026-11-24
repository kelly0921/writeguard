import { createHash } from "node:crypto";

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function stableUuid(namespace: string, value: string): string {
  const hex = digest(`${namespace}:${value}`).slice(0, 32).split("");
  hex[12] = "5";
  hex[16] = "a";
  const joined = hex.join("");
  return [
    joined.slice(0, 8),
    joined.slice(8, 12),
    joined.slice(12, 16),
    joined.slice(16, 20),
    joined.slice(20)
  ].join("-");
}

export function migrationIdempotencyKey(campaignId: string, repositoryId: string): string {
  return `continuum:run:${digest(`${campaignId}:${repositoryId}`).slice(0, 32)}`;
}

export function deterministicBranchKey(
  campaignId: string,
  repositoryName: string
): string {
  const slug = repositoryName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "");
  return `continuum/paykit-v2-${slug}-${digest(`${campaignId}:${repositoryName}`).slice(0, 10)}`;
}
