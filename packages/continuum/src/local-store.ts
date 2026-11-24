import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { stableUuid } from "./identity.js";
import { assertMigrationTransition } from "./state-machine.js";
import type {
  AnalysisFinding,
  CampaignRecord,
  ContinuumLocalState,
  LeaseDecision,
  MigrationPlan,
  MigrationRunRecord,
  MigrationState,
  RepositoryRecord,
  RunCheckpointRecord,
  RunEvent,
  VerificationReceipt
} from "./types.js";
import type { ContinuumStore } from "./store.js";

const emptyState = (): ContinuumLocalState => ({
  schemaVersion: 1,
  campaigns: [],
  repositories: [],
  runs: [],
  events: [],
  checkpoints: []
});

export class LocalJsonContinuumStore implements ContinuumStore {
  private constructor(
    private readonly statePath: string,
    private readonly state: ContinuumLocalState,
    private readonly clock: () => Date
  ) {}

  static async open(
    statePath: string,
    clock: () => Date = () => new Date()
  ): Promise<LocalJsonContinuumStore> {
    let state = emptyState();
    try {
      const parsed = JSON.parse(await readFile(statePath, "utf8")) as ContinuumLocalState;
      if (parsed.schemaVersion !== 1) throw new Error("Unsupported Continuum local state version");
      parsed.checkpoints ??= [];
      for (const repository of parsed.repositories) {
        repository.ownerName ??= "continuum-demo";
      }
      for (const run of parsed.runs) {
        run.leaseOwner ??= null;
        run.leaseExpiresAt ??= null;
      }
      state = parsed;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return new LocalJsonContinuumStore(statePath, state, clock);
  }

  private async flush(): Promise<void> {
    await mkdir(path.dirname(this.statePath), { recursive: true });
    await writeFile(this.statePath, `${JSON.stringify(this.state, null, 2)}\n`, "utf8");
  }

  private run(runId: string): MigrationRunRecord {
    const run = this.state.runs.find((candidate) => candidate.id === runId);
    if (!run) throw new Error(`Continuum run not found: ${runId}`);
    return run;
  }

  async ensureRepository(record: RepositoryRecord): Promise<RepositoryRecord> {
    const existing = this.state.repositories.find((item) => item.id === record.id);
    if (existing) {
      if (
        existing.providerId !== record.providerId ||
        existing.name !== record.name ||
        existing.ownerName !== record.ownerName ||
        existing.path !== record.path ||
        existing.authorized !== record.authorized
      ) {
        throw new Error(`Repository identity conflict: ${record.id}`);
      }
      return existing;
    }
    this.state.repositories.push(record);
    await this.flush();
    return record;
  }

  async ensureCampaign(record: CampaignRecord): Promise<CampaignRecord> {
    const existing = this.state.campaigns.find((item) => item.id === record.id);
    if (existing) return existing;
    this.state.campaigns.push(record);
    await this.flush();
    return record;
  }

  async ensureRun(record: MigrationRunRecord): Promise<MigrationRunRecord> {
    const logicalMatch = this.state.runs.find(
      (item) =>
        item.campaignId === record.campaignId && item.repositoryId === record.repositoryId
    );
    if (logicalMatch) {
      if (logicalMatch.idempotencyKey !== record.idempotencyKey) {
        throw new Error("Logical migration run has a different idempotency key");
      }
      return logicalMatch;
    }
    this.state.runs.push(record);
    this.state.events.push({
      id: stableUuid("continuum-event", `${record.id}:1`),
      runId: record.id,
      sequence: 1,
      eventType: "RUN_QUEUED",
      previousState: null,
      newState: "QUEUED",
      details: {},
      createdAt: record.createdAt
    });
    await this.flush();
    return record;
  }

  async transition(
    runId: string,
    nextState: MigrationState,
    eventType: string,
    checkpoint: string,
    details: Record<string, unknown> = {}
  ): Promise<MigrationRunRecord> {
    const run = this.run(runId);
    assertMigrationTransition(run.state, nextState);
    const now = this.clock().toISOString();
    const sequence =
      this.state.events.filter((event) => event.runId === runId).length + 1;
    const previousState = run.state;
    run.state = nextState;
    run.checkpoint = checkpoint;
    run.updatedAt = now;
    this.state.events.push({
      id: stableUuid("continuum-event", `${runId}:${sequence}`),
      runId,
      sequence,
      eventType,
      previousState,
      newState: nextState,
      details,
      createdAt: now
    });
    await this.flush();
    return run;
  }

  async saveFinding(runId: string, finding: AnalysisFinding): Promise<void> {
    this.run(runId).finding = finding;
    await this.flush();
  }

  async savePlan(runId: string, plan: MigrationPlan): Promise<void> {
    const run = this.run(runId);
    run.plan = plan;
    await this.saveCheckpoint(runId, "migration_plan", run.attemptNumber, { plan });
    await this.flush();
  }

  async savePatchSummary(
    runId: string,
    summary: string,
    checkpoint = "patch_summary"
  ): Promise<void> {
    const run = this.run(runId);
    run.patchSummary = summary;
    await this.saveCheckpoint(runId, checkpoint, run.attemptNumber, { summary });
    await this.flush();
  }

  async saveVerification(
    runId: string,
    verification: VerificationReceipt,
    checkpoint = "verification"
  ): Promise<void> {
    const run = this.run(runId);
    run.verification = verification;
    await this.saveCheckpoint(runId, checkpoint, run.attemptNumber, { verification });
    await this.flush();
  }

  async markPublicationReady(runId: string): Promise<void> {
    this.run(runId).prPublicationStatus = "READY";
    await this.flush();
  }

  async saveCheckpoint(
    runId: string,
    checkpoint: string,
    attemptNumber: number,
    payload: Record<string, unknown>
  ): Promise<RunCheckpointRecord> {
    const existing = this.state.checkpoints.find(
      (item) =>
        item.runId === runId &&
        item.checkpoint === checkpoint &&
        item.attemptNumber === attemptNumber
    );
    if (existing) {
      if (JSON.stringify(existing.payload) !== JSON.stringify(payload)) {
        throw new Error(`Checkpoint conflict for ${runId}:${checkpoint}:${attemptNumber}`);
      }
      return existing;
    }
    const record: RunCheckpointRecord = {
      id: stableUuid("continuum-checkpoint", `${runId}:${checkpoint}:${attemptNumber}`),
      runId,
      checkpoint,
      attemptNumber,
      payload,
      completedAt: this.clock().toISOString()
    };
    this.state.checkpoints.push(record);
    await this.flush();
    return record;
  }

  async getLatestCheckpoint(
    runId: string,
    checkpoint: string
  ): Promise<RunCheckpointRecord | null> {
    return (
      this.state.checkpoints
        .filter((item) => item.runId === runId && item.checkpoint === checkpoint)
        .sort((left, right) => right.attemptNumber - left.attemptNumber)[0] ?? null
    );
  }

  async acquireLease(
    runId: string,
    workerId: string,
    ttlMs: number
  ): Promise<LeaseDecision> {
    if (!Number.isInteger(ttlMs) || ttlMs < 1) throw new Error("Lease TTL must be positive");
    const run = this.run(runId);
    const now = this.clock();
    if (
      run.leaseOwner !== null &&
      run.leaseOwner !== workerId &&
      run.leaseExpiresAt !== null &&
      new Date(run.leaseExpiresAt).getTime() > now.getTime()
    ) {
      return {
        kind: "busy",
        run: structuredClone(run),
        owner: run.leaseOwner,
        expiresAt: run.leaseExpiresAt
      };
    }
    const reclaimed = run.leaseOwner !== null && run.leaseOwner !== workerId;
    if (reclaimed) run.attemptNumber += 1;
    run.leaseOwner = workerId;
    run.leaseExpiresAt = new Date(now.getTime() + ttlMs).toISOString();
    run.updatedAt = now.toISOString();
    await this.appendSameStateEvent(
      run,
      reclaimed ? "LEASE_RECLAIMED" : "LEASE_ACQUIRED",
      { workerId, ttlMs }
    );
    await this.flush();
    return {
      kind: "acquired",
      run: structuredClone(run),
      workerId,
      expiresAt: run.leaseExpiresAt,
      reclaimed
    };
  }

  async releaseLease(runId: string, workerId: string): Promise<void> {
    const run = this.run(runId);
    if (run.leaseOwner === null) return;
    if (run.leaseOwner !== workerId) {
      throw new Error(`Worker ${workerId} does not own run ${runId}`);
    }
    run.leaseOwner = null;
    run.leaseExpiresAt = null;
    run.updatedAt = this.clock().toISOString();
    await this.appendSameStateEvent(run, "LEASE_RELEASED", { workerId });
    await this.flush();
  }

  private async appendSameStateEvent(
    run: MigrationRunRecord,
    eventType: string,
    details: Record<string, unknown>
  ): Promise<void> {
    const sequence = this.state.events.filter((event) => event.runId === run.id).length + 1;
    this.state.events.push({
      id: stableUuid("continuum-event", `${run.id}:${sequence}`),
      runId: run.id,
      sequence,
      eventType,
      previousState: run.state,
      newState: run.state,
      details,
      createdAt: this.clock().toISOString()
    });
  }

  async getRun(runId: string): Promise<MigrationRunRecord | null> {
    const run = this.state.runs.find((candidate) => candidate.id === runId);
    return run ? structuredClone(run) : null;
  }

  async readPersistedRun(runId: string): Promise<MigrationRunRecord | null> {
    const reloaded = await LocalJsonContinuumStore.open(this.statePath, this.clock);
    return reloaded.getRun(runId);
  }

  async getEvents(runId: string): Promise<RunEvent[]> {
    return structuredClone(
      this.state.events
        .filter((event) => event.runId === runId)
        .sort((left, right) => left.sequence - right.sequence)
    );
  }

  async close(): Promise<void> {}

  snapshot(): ContinuumLocalState {
    return structuredClone(this.state);
  }
}
