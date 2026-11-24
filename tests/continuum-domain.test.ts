import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeRepository,
  assertMigrationTransition,
  deterministicBranchKey,
  migrationIdempotencyKey,
  stableUuid,
  validateChangeContract,
  validateMigrationPlan
} from "../packages/continuum/src/index.js";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const contractPath = path.join(
  workspaceRoot,
  "fixtures",
  "continuum",
  "paykit",
  "change-contract.json"
);

describe("Continuum domain contracts", () => {
  it("validates the frozen PayKit behavioral change contract", async () => {
    const contract = validateChangeContract(
      JSON.parse(await readFile(contractPath, "utf8"))
    );
    expect(contract.behavioralChanges).toContain(
      "Handle requires_action by returning the client secret."
    );
    expect(contract.searchSignatures).toContain("charges.create(");
  });

  it("rejects unknown fields in structured agent plans", () => {
    expect(() =>
      validateMigrationPlan({
        schemaVersion: 1,
        repository: "DirectShop",
        provider: "PayKit",
        versionTransition: "1.0.0 -> 2.0.0",
        filesToModify: ["src/checkout.ts"],
        behavioralChanges: ["Handle requires_action."],
        testsToUpdate: ["test/checkout.test.mjs"],
        retrievedMemoryIds: [],
        expectedRisks: ["Caller return type changes."],
        hallucinatedApproval: true
      })
    ).toThrow(/unknown fields/u);
  });

  it("enforces legal migration state transitions", () => {
    expect(() => assertMigrationTransition("QUEUED", "ANALYZING")).not.toThrow();
    expect(() => assertMigrationTransition("QUEUED", "PR_CREATED")).toThrow(
      /Illegal Continuum migration transition/u
    );
  });

  it("derives stable run, idempotency, and branch identities", () => {
    const campaignId = stableUuid("campaign", "paykit-v2");
    const repositoryId = stableUuid("repository", "direct-shop");
    expect(stableUuid("campaign", "paykit-v2")).toBe(campaignId);
    expect(migrationIdempotencyKey(campaignId, repositoryId)).toMatch(
      /^continuum:run:[a-f0-9]{32}$/u
    );
    expect(deterministicBranchKey(campaignId, "DirectShop")).toMatch(
      /^continuum\/paykit-v2-directshop-[a-f0-9]{10}$/u
    );
  });

  it("deterministically classifies DirectShop as affected with source evidence", async () => {
    const contract = validateChangeContract(
      JSON.parse(await readFile(contractPath, "utf8"))
    );
    const finding = await analyzeRepository(
      path.join(workspaceRoot, "demo-repositories", "direct-shop"),
      contract
    );
    expect(finding.classification).toBe("AFFECTED");
    expect(finding.dependencyVersion).toBe("1.0.0");
    expect(finding.evidence).toEqual([
      expect.objectContaining({
        file: "src/checkout.ts",
        line: 8,
        symbol: "charges.create"
      })
    ]);
  });
});
