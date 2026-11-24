import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  LocalJsonContinuumStore,
  runDirectShopVerticalSlice
} from "../packages/continuum/src/index.js";

const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const temporaryRoots: string[] = [];

afterEach(async () => {
  for (const root of temporaryRoots.splice(0)) {
    await rm(root, { recursive: true, force: true });
  }
});

describe("Continuum deterministic vertical slice", () => {
  it("persists campaign -> analysis -> plan -> patch -> tests -> ready evidence", async () => {
    const temporaryRoot = await mkdtemp(path.join(tmpdir(), "continuum-slice-"));
    temporaryRoots.push(temporaryRoot);
    const statePath = path.join(temporaryRoot, "state.json");
    const options = {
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
      clock: () => new Date("2026-07-28T16:00:00.000Z")
    };

    const result = await runDirectShopVerticalSlice(options);
    expect(result.receipt.repository.classification).toBe("AFFECTED");
    expect(result.receipt.run.finalState).toBe("READY_TO_PUBLISH");
    expect(result.receipt.agent).toEqual({
      adapter: "deterministic_fixture",
      liveModelInvocation: false,
      structuredOutputValidated: true,
      repairAttempts: 0,
      invocations: []
    });
    expect(result.receipt.patch.files).toEqual([
      "package.json",
      "src/checkout.ts",
      "test/checkout.test.mjs"
    ]);
    expect(result.receipt.verification.passed).toBe(true);
    expect(result.receipt.persistence).toEqual({
      adapter: "local_json",
      reloadedAfterWrite: true,
      cockroachDbUsed: false
    });
    expect(result.receipt.publication).toEqual({
      mode: "local_preview_only",
      githubMutationPerformed: false,
      humanReviewRequired: true
    });

    const reloaded = await LocalJsonContinuumStore.open(statePath);
    const state = reloaded.snapshot();
    expect(state.campaigns).toHaveLength(1);
    expect(state.runs).toHaveLength(1);
    expect(state.runs[0]?.state).toBe("READY_TO_PUBLISH");
    expect(state.events.map((event) => event.newState)).toEqual([
      "QUEUED",
      "ANALYZING",
      "AFFECTED",
      "PLANNING",
      "PATCHING",
      "TESTING",
      "READY_TO_PUBLISH"
    ]);
    expect(state.events.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const preview = await readFile(result.prPreviewPath, "utf8");
    expect(preview).toContain("Local preview only. No GitHub branch or pull request was created.");
    expect(preview).toContain("A human must review and merge this change.");
    expect(await readFile(result.patchPath, "utf8")).toContain(
      '+  if (intent.status === "requires_action") {'
    );

    const canonicalSource = await readFile(
      path.join(workspaceRoot, "demo-repositories", "direct-shop", "src", "checkout.ts"),
      "utf8"
    );
    expect(canonicalSource).toContain("paykit.charges.create");

    const repeated = await runDirectShopVerticalSlice(options);
    expect(repeated.receipt.run.id).toBe(result.receipt.run.id);
    const afterRepeat = (await LocalJsonContinuumStore.open(statePath)).snapshot();
    expect(afterRepeat.runs).toHaveLength(1);
    expect(afterRepeat.events).toHaveLength(7);
  }, 30_000);
});
