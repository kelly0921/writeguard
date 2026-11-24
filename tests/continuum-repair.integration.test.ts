import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DeterministicPayKitAgent,
  LocalJsonContinuumStore,
  runDirectShopVerticalSlice,
  validatePatchProposal,
  type MigrationAgent,
  type ModelInvocationReceipt,
  type PatchAgentInput,
  type PlanAgentInput,
  type RepairAgentInput
} from "../packages/continuum/src/index.js";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const temporaryRoots: string[] = [];

class RepairingFixtureAgent implements MigrationAgent {
  readonly adapter = "deterministic_fixture" as const;
  readonly liveModelInvocation = false as const;
  private readonly delegate = new DeterministicPayKitAgent();

  invocationReceipts(): readonly ModelInvocationReceipt[] {
    return [];
  }

  plan(input: PlanAgentInput) {
    return this.delegate.plan(input);
  }

  patch(input: PatchAgentInput) {
    return validatePatchProposal(
      {
        schemaVersion: 1,
        adapter: this.adapter,
        liveModelInvocation: this.liveModelInvocation,
        summary: "Recorded fixture with a deliberate TypeScript failure.",
        edits: [{ path: "src/checkout.ts", content: "export const broken: = true;\n" }]
      },
      { allowedPaths: input.plan.filesToModify, maxFiles: 5, maxBytes: 20_000 }
    );
  }

  repair(input: RepairAgentInput) {
    return this.delegate.patch(input);
  }
}

afterEach(async () => {
  for (const root of temporaryRoots.splice(0)) {
    await rm(root, { recursive: true, force: true });
  }
});

describe("Continuum bounded repair", () => {
  it("persists a failed verification and performs one bounded repair", async () => {
    const temporaryRoot = await mkdtemp(path.join(tmpdir(), "continuum-repair-"));
    temporaryRoots.push(temporaryRoot);
    const statePath = path.join(temporaryRoot, "state.json");
    const result = await runDirectShopVerticalSlice({
      workspaceRoot,
      directShopRoot: path.join(workspaceRoot, "demo-repositories", "direct-shop"),
      changeContractPath: path.join(
        workspaceRoot,
        "fixtures",
        "continuum",
        "paykit",
        "change-contract.json"
      ),
      statePath,
      workRoot: path.join(temporaryRoot, "work"),
      evidenceRoot: path.join(temporaryRoot, "evidence"),
      agent: new RepairingFixtureAgent(),
      maxRepairAttempts: 2
    });

    expect(result.receipt.verification.passed).toBe(true);
    expect(result.receipt.agent.repairAttempts).toBe(1);
    const state = (await LocalJsonContinuumStore.open(statePath)).snapshot();
    expect(state.events.map((event) => event.newState)).toEqual([
      "QUEUED",
      "ANALYZING",
      "AFFECTED",
      "PLANNING",
      "PATCHING",
      "TESTING",
      "REPAIRING",
      "PATCHING",
      "TESTING",
      "READY_TO_PUBLISH"
    ]);
    expect(state.checkpoints.map((checkpoint) => checkpoint.checkpoint)).toEqual(
      expect.arrayContaining([
        "verification_initial",
        "patch_summary_repair_1",
        "verification_repair_1"
      ])
    );
    expect(
      state.checkpoints.find((checkpoint) => checkpoint.checkpoint === "verification_initial")
        ?.payload
    ).toEqual(expect.objectContaining({ verification: expect.objectContaining({ passed: false }) }));
  }, 60_000);
});
