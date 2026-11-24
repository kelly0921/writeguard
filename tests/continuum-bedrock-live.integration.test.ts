import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  BedrockMigrationAgent,
  bedrockConfigurationFromEnvironment,
  runDirectShopVerticalSlice
} from "../packages/continuum/src/index.js";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const liveEnabled = process.env.RUN_CONTINUUM_BEDROCK_LIVE === "1";
const temporaryRoots: string[] = [];

afterAll(async () => {
  for (const root of temporaryRoots) await rm(root, { recursive: true, force: true });
});

describe.skipIf(!liveEnabled)("Continuum live Bedrock smoke test", () => {
  it("generates a validated DirectShop patch that passes the fixed verification gate", async () => {
    const temporaryRoot = await mkdtemp(path.join(tmpdir(), "continuum-bedrock-live-"));
    temporaryRoots.push(temporaryRoot);
    const evidenceRoot = path.join(
      workspaceRoot,
      "evidence",
      "continuum",
      "runtime",
      "bedrock-live-smoke"
    );
    await rm(evidenceRoot, { recursive: true, force: true });
    const fixtureRoot = path.join(workspaceRoot, "fixtures", "continuum", "paykit");
    const agent = new BedrockMigrationAgent(bedrockConfigurationFromEnvironment());
    const result = await runDirectShopVerticalSlice({
      workspaceRoot,
      directShopRoot: path.join(workspaceRoot, "demo-repositories", "direct-shop"),
      changeContractPath: path.join(fixtureRoot, "change-contract.json"),
      currentSpecificationPath: path.join(fixtureRoot, "v1.openapi.json"),
      targetSpecificationPath: path.join(fixtureRoot, "v2.openapi.json"),
      migrationGuidePath: path.join(fixtureRoot, "migration-guide.md"),
      statePath: path.join(evidenceRoot, "state.json"),
      workRoot: path.join(temporaryRoot, "work"),
      evidenceRoot,
      tenantKey: "paykit-bedrock-live-smoke",
      agent,
      maxRepairAttempts: 2
    });

    expect(result.receipt.evidenceKind).toBe("bedrock_vertical_slice");
    expect(result.receipt.agent.adapter).toBe("bedrock_converse");
    expect(result.receipt.agent.liveModelInvocation).toBe(true);
    expect(result.receipt.agent.invocations.length).toBeGreaterThanOrEqual(2);
    expect(result.receipt.agent.invocations.every((item) => item.outputValidated)).toBe(true);
    expect(result.receipt.verification.passed).toBe(true);
    console.log(`Redacted Bedrock receipt: ${result.receiptPath}`);
  }, 300_000);
});
