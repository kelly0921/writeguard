import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  deterministicBranchKey,
  migrationIdempotencyKey,
  runDirectShopVerticalSlice,
  stableUuid,
  type CampaignRecord,
  type MigrationPlan,
  type MigrationRunRecord,
  type RepositoryRecord
} from "../packages/continuum/src/index.js";
import { CockroachContinuumStore } from "../packages/continuum-db/src/index.js";
import pg from "pg";
import { afterEach, describe, expect, it } from "vitest";

const { Pool } = pg;
const workspaceRoot = fileURLToPath(new URL("../", import.meta.url));
const databaseUrl =
  process.env.TEST_CONTINUUM_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
const describeDatabase = databaseUrl ? describe : describe.skip;
const providerIds: string[] = [];
const temporaryRoots: string[] = [];

interface StoreFixture {
  providerId: string;
  campaign: CampaignRecord;
  repository: RepositoryRecord;
  run: MigrationRunRecord;
}

function createStoreFixture(label: string): StoreFixture {
  const token = `${label}-${randomUUID()}`;
  const providerId = stableUuid("continuum-test-provider", token);
  const campaignId = stableUuid("continuum-test-campaign", token);
  const repositoryId = stableUuid("continuum-test-repository", token);
  const createdAt = new Date().toISOString();
  providerIds.push(providerId);
  const campaign: CampaignRecord = {
    id: campaignId,
    providerId,
    providerName: `PayKit Test ${token}`,
    name: `PayKit operational test ${token}`,
    apiProduct: "PayKit",
    currentVersion: "1.0.0",
    targetVersion: "2.0.0",
    currentSpecification: { version: "1.0.0" },
    targetSpecification: { version: "2.0.0" },
    migrationGuide: "Use payment intents and handle requires_action.",
    verificationInstructions: ["Run typecheck", "Run tests"],
    plannedReleaseDate: "2026-08-17",
    repositoryIds: [repositoryId],
    createdAt
  };
  const repository: RepositoryRecord = {
    id: repositoryId,
    providerId,
    name: "DirectShop",
    ownerName: "continuum-tests",
    path: `continuum-tests/${token}`,
    authorized: true
  };
  const run: MigrationRunRecord = {
    id: stableUuid("continuum-test-run", token),
    campaignId,
    repositoryId,
    idempotencyKey: migrationIdempotencyKey(campaignId, repositoryId),
    branchKey: deterministicBranchKey(campaignId, repository.name),
    state: "QUEUED",
    checkpoint: "queued",
    attemptNumber: 1,
    finding: null,
    plan: null,
    patchSummary: null,
    verification: null,
    prPublicationStatus: "NOT_REQUESTED",
    leaseOwner: null,
    leaseExpiresAt: null,
    createdAt,
    updatedAt: createdAt
  };
  return { providerId, campaign, repository, run };
}

async function seedFixture(
  store: CockroachContinuumStore,
  fixture: StoreFixture
): Promise<void> {
  await store.ensureCampaign(fixture.campaign);
  await store.ensureRepository(fixture.repository);
}

async function cleanupProvider(providerId: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    const runScope = `SELECT run.id FROM continuum_migration_runs AS run
      JOIN continuum_migration_campaigns AS campaign ON campaign.id = run.campaign_id
      WHERE campaign.provider_id = $1`;
    for (const table of [
      "continuum_pull_requests",
      "continuum_test_results",
      "continuum_analysis_findings",
      "continuum_run_checkpoints",
      "continuum_run_events"
    ]) {
      await pool.query(`DELETE FROM ${table} WHERE run_id IN (${runScope})`, [providerId]);
    }
    await pool.query(
      `DELETE FROM continuum_migration_runs WHERE campaign_id IN
       (SELECT id FROM continuum_migration_campaigns WHERE provider_id = $1)`,
      [providerId]
    );
    await pool.query("DELETE FROM continuum_migration_campaigns WHERE provider_id = $1", [
      providerId
    ]);
    await pool.query("DELETE FROM continuum_repositories WHERE provider_id = $1", [providerId]);
    await pool.query(
      `DELETE FROM continuum_api_versions WHERE api_product_id IN
       (SELECT id FROM continuum_api_products WHERE provider_id = $1)`,
      [providerId]
    );
    await pool.query("DELETE FROM continuum_api_products WHERE provider_id = $1", [providerId]);
    await pool.query("DELETE FROM continuum_providers WHERE id = $1", [providerId]);
  } finally {
    await pool.end();
  }
}

afterEach(async () => {
  for (const providerId of providerIds.splice(0)) await cleanupProvider(providerId);
  for (const root of temporaryRoots.splice(0)) await rm(root, { recursive: true, force: true });
});

describeDatabase("Continuum CockroachDB operational store", () => {
  it("creates one logical run and persists ordered transitions and immutable checkpoints", async () => {
    const store = new CockroachContinuumStore(databaseUrl);
    const fixture = createStoreFixture("ordered-events");
    try {
      await seedFixture(store, fixture);
      const [first, second] = await Promise.all([
        store.ensureRun(fixture.run),
        store.ensureRun(fixture.run)
      ]);
      expect(first.id).toBe(fixture.run.id);
      expect(second.id).toBe(fixture.run.id);

      await store.transition(
        fixture.run.id,
        "ANALYZING",
        "ANALYSIS_STARTED",
        "analyzing_repository"
      );
      await store.saveFinding(fixture.run.id, {
        classification: "AFFECTED",
        summary: "Direct v1 call found.",
        dependencyVersion: "1.0.0",
        evidence: [
          { file: "src/checkout.ts", line: 8, symbol: "charges.create", reason: "v1 call" }
        ]
      });
      await store.transition(
        fixture.run.id,
        "AFFECTED",
        "REPOSITORY_AFFECTED",
        "affected"
      );
      const plan: MigrationPlan = {
        schemaVersion: 1,
        repository: "DirectShop",
        provider: "PayKit",
        versionTransition: "1.0.0 -> 2.0.0",
        filesToModify: ["src/checkout.ts"],
        behavioralChanges: ["Handle requires_action."],
        testsToUpdate: ["test/checkout.test.mjs"],
        retrievedMemoryIds: [],
        expectedRisks: ["Return type changes."]
      };
      await store.savePlan(fixture.run.id, plan);
      await store.savePlan(fixture.run.id, plan);

      const persisted = await store.readPersistedRun(fixture.run.id);
      expect(persisted?.finding?.classification).toBe("AFFECTED");
      expect(persisted?.plan).toEqual(plan);
      expect(await store.getLatestCheckpoint(fixture.run.id, "migration_plan")).toEqual(
        expect.objectContaining({ attemptNumber: 1, payload: { plan } })
      );
      const events = await store.getEvents(fixture.run.id);
      expect(events.map((event) => event.sequence)).toEqual([1, 2, 3]);
      expect(events.map((event) => event.newState)).toEqual([
        "QUEUED",
        "ANALYZING",
        "AFFECTED"
      ]);
      await expect(
        store.saveCheckpoint(fixture.run.id, "migration_plan", 1, { plan: { changed: true } })
      ).rejects.toThrow(/Checkpoint conflict/u);
    } finally {
      await store.close();
    }
  });

  it("allows one concurrent lease owner and reclaims an expired lease", async () => {
    const firstStore = new CockroachContinuumStore(databaseUrl);
    const secondStore = new CockroachContinuumStore(databaseUrl);
    const fixture = createStoreFixture("leases");
    try {
      await seedFixture(firstStore, fixture);
      await firstStore.ensureRun(fixture.run);
      const decisions = await Promise.all([
        firstStore.acquireLease(fixture.run.id, "worker-a", 60_000),
        secondStore.acquireLease(fixture.run.id, "worker-b", 60_000)
      ]);
      const acquired = decisions.filter((decision) => decision.kind === "acquired");
      const busy = decisions.filter((decision) => decision.kind === "busy");
      expect(acquired).toHaveLength(1);
      expect(busy).toHaveLength(1);

      const firstOwner = acquired[0]?.kind === "acquired" ? acquired[0].workerId : "";
      const replacement = firstOwner === "worker-a" ? "worker-b" : "worker-a";
      const expiryPool = new Pool({ connectionString: databaseUrl, max: 1 });
      try {
        await expiryPool.query(
          `UPDATE continuum_migration_runs
           SET lease_expires_at = now() - interval '1 second'
           WHERE id = $1`,
          [fixture.run.id]
        );
      } finally {
        await expiryPool.end();
      }
      const replacementStore = replacement === "worker-a" ? firstStore : secondStore;
      const reclaimed = await replacementStore.acquireLease(fixture.run.id, replacement, 1_000);
      expect(reclaimed).toEqual(
        expect.objectContaining({ kind: "acquired", reclaimed: true, workerId: replacement })
      );
      if (reclaimed.kind === "acquired") expect(reclaimed.run.attemptNumber).toBe(2);
      await expect(
        replacementStore.releaseLease(fixture.run.id, firstOwner)
      ).rejects.toThrow(/does not own/u);
      await replacementStore.releaseLease(fixture.run.id, replacement);

      const events = await firstStore.getEvents(fixture.run.id);
      expect(events.map((event) => event.sequence)).toEqual([1, 2, 3, 4]);
      expect(events.map((event) => event.eventType)).toEqual([
        "RUN_QUEUED",
        "LEASE_ACQUIRED",
        "LEASE_RECLAIMED",
        "LEASE_RELEASED"
      ]);
    } finally {
      await firstStore.close();
      await secondStore.close();
    }
  });

  it("runs the deterministic migration with CockroachDB as the persisted system of record", async () => {
    const store = new CockroachContinuumStore(databaseUrl);
    const temporaryRoot = await mkdtemp(path.join(tmpdir(), "continuum-cockroach-slice-"));
    temporaryRoots.push(temporaryRoot);
    const tenantKey = `pipeline-${randomUUID()}`;
    const providerId = stableUuid("continuum-provider", tenantKey);
    providerIds.push(providerId);
    const fixtureRoot = path.join(workspaceRoot, "fixtures", "continuum", "paykit");
    const options = {
      workspaceRoot,
      directShopRoot: path.join(workspaceRoot, "demo-repositories", "direct-shop"),
      changeContractPath: path.join(fixtureRoot, "change-contract.json"),
      currentSpecificationPath: path.join(fixtureRoot, "v1.openapi.json"),
      targetSpecificationPath: path.join(fixtureRoot, "v2.openapi.json"),
      migrationGuidePath: path.join(fixtureRoot, "migration-guide.md"),
      statePath: path.join(temporaryRoot, "unused-local-state.json"),
      workRoot: path.join(temporaryRoot, "work"),
      evidenceRoot: path.join(temporaryRoot, "evidence"),
      store,
      persistenceAdapter: "cockroachdb" as const,
      tenantKey,
      providerDisplayName: `PayKit Pipeline Test ${tenantKey}`,
      workerId: "pipeline-worker",
      leaseTtlMs: 60_000
    };
    try {
      const result = await runDirectShopVerticalSlice(options);
      expect(result.receipt.persistence).toEqual({
        adapter: "cockroachdb",
        reloadedAfterWrite: true,
        cockroachDbUsed: true
      });
      expect(result.receipt.run.finalState).toBe("READY_TO_PUBLISH");
      expect(result.receipt.verification.passed).toBe(true);

      const persisted = await store.getRun(result.receipt.run.id);
      expect(persisted?.verification?.passed).toBe(true);
      expect(persisted?.prPublicationStatus).toBe("READY");
      expect(persisted?.leaseOwner).toBeNull();
      const events = await store.getEvents(result.receipt.run.id);
      expect(events.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(events.map((event) => event.eventType)).toEqual([
        "RUN_QUEUED",
        "LEASE_ACQUIRED",
        "ANALYSIS_STARTED",
        "REPOSITORY_AFFECTED",
        "PLANNING_STARTED",
        "PATCH_GENERATION_STARTED",
        "VERIFICATION_STARTED",
        "VERIFICATION_PASSED",
        "LEASE_RELEASED"
      ]);

      const repeated = await runDirectShopVerticalSlice(options);
      expect(repeated.receipt.run.id).toBe(result.receipt.run.id);
      expect(await store.getEvents(result.receipt.run.id)).toHaveLength(9);
    } finally {
      await store.close();
    }
  });
});
