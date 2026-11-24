import { isDeepStrictEqual } from "node:util";
import {
  assertMigrationTransition,
  stableUuid,
  type AnalysisFinding,
  type CampaignRecord,
  type ContinuumStore,
  type LeaseDecision,
  type MigrationPlan,
  type MigrationRunRecord,
  type MigrationState,
  type RepositoryRecord,
  type RunCheckpointRecord,
  type RunEvent,
  type VerificationReceipt
} from "@continuum/core";
import pg from "pg";

const { Pool } = pg;
type PoolType = InstanceType<typeof Pool>;
type Client = pg.PoolClient;
type Row = Record<string, unknown>;

function jsonObject(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === "string") return JSON.parse(value) as Record<string, unknown>;
  return {};
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(value as string).toISOString();
}

function runCoreFromRow(row: Row): MigrationRunRecord {
  return {
    id: row.id as string,
    campaignId: row.campaign_id as string,
    repositoryId: row.repository_id as string,
    idempotencyKey: row.idempotency_key as string,
    branchKey: row.branch_key as string,
    state: row.state as MigrationState,
    checkpoint: row.current_checkpoint as string,
    attemptNumber: row.attempt_number as number,
    finding: null,
    plan: null,
    patchSummary: null,
    verification: null,
    prPublicationStatus: row.pr_publication_status as MigrationRunRecord["prPublicationStatus"],
    leaseOwner: (row.lease_owner as string | null) ?? null,
    leaseExpiresAt: row.lease_expires_at ? iso(row.lease_expires_at) : null,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at)
  };
}

function checkpointFromRow(row: Row): RunCheckpointRecord {
  return {
    id: row.id as string,
    runId: row.run_id as string,
    checkpoint: row.checkpoint as string,
    attemptNumber: row.attempt_number as number,
    payload: jsonObject(row.payload),
    completedAt: iso(row.completed_at)
  };
}

function eventFromRow(row: Row): RunEvent {
  return {
    id: row.id as string,
    runId: row.run_id as string,
    sequence: row.run_sequence as number,
    eventType: row.event_type as string,
    previousState: (row.previous_state as MigrationState | null) ?? null,
    newState: row.new_state as MigrationState,
    details: jsonObject(row.details),
    createdAt: iso(row.created_at)
  };
}

function isRetryable(error: unknown): boolean {
  return (error as { code?: string }).code === "40001";
}

export class CockroachContinuumStore implements ContinuumStore {
  private readonly pool: PoolType;
  private readonly ownsPool: boolean;

  constructor(poolOrUrl: PoolType | string) {
    if (typeof poolOrUrl === "string") {
      this.pool = new Pool({ connectionString: poolOrUrl, max: 10 });
      this.ownsPool = true;
    } else {
      this.pool = poolOrUrl;
      this.ownsPool = false;
    }
  }

  async close(): Promise<void> {
    if (this.ownsPool) await this.pool.end();
  }

  private async transaction<T>(operation: (client: Client) => Promise<T>): Promise<T> {
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const client = await this.pool.connect();
      try {
        await client.query("BEGIN");
        const result = await operation(client);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        if (!isRetryable(error) || attempt === 4) throw error;
      } finally {
        client.release();
      }
    }
    throw new Error("CockroachDB transaction retry loop exhausted");
  }

  private async ensureProvider(
    client: Client,
    providerId: string,
    providerName: string
  ): Promise<void> {
    await client.query(
      `INSERT INTO continuum_providers (id, name)
       VALUES ($1, $2)
       ON CONFLICT (id) DO NOTHING`,
      [providerId, providerName]
    );
    const selected = await client.query<{ name: string }>(
      "SELECT name FROM continuum_providers WHERE id = $1",
      [providerId]
    );
    if (selected.rowCount !== 1 || selected.rows[0]?.name !== providerName) {
      throw new Error(`Provider identity conflict: ${providerId}`);
    }
  }

  async ensureCampaign(record: CampaignRecord): Promise<CampaignRecord> {
    return this.transaction(async (client) => {
      await this.ensureProvider(client, record.providerId, record.providerName);
      const productId = stableUuid(
        "continuum-api-product",
        `${record.providerId}:${record.apiProduct}`
      );
      const currentVersionId = stableUuid(
        "continuum-api-version",
        `${productId}:${record.currentVersion}`
      );
      const targetVersionId = stableUuid(
        "continuum-api-version",
        `${productId}:${record.targetVersion}`
      );
      await client.query(
        `INSERT INTO continuum_api_products (id, provider_id, name)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [productId, record.providerId, record.apiProduct]
      );
      for (const version of [
        { id: currentVersionId, value: record.currentVersion, specification: record.currentSpecification },
        { id: targetVersionId, value: record.targetVersion, specification: record.targetSpecification }
      ]) {
        await client.query(
          `INSERT INTO continuum_api_versions (id, api_product_id, version, specification)
           VALUES ($1, $2, $3, $4::JSONB)
           ON CONFLICT (id) DO NOTHING`,
          [version.id, productId, version.value, JSON.stringify(version.specification)]
        );
      }
      await client.query(
        `INSERT INTO continuum_migration_campaigns
          (id, provider_id, api_product_id, current_version_id, target_version_id,
           name, planned_release_date, migration_guide, verification_instructions, status,
           created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::DATE, $8, $9::JSONB, 'ACTIVE', $10, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          record.id,
          record.providerId,
          productId,
          currentVersionId,
          targetVersionId,
          record.name,
          record.plannedReleaseDate,
          record.migrationGuide,
          JSON.stringify(record.verificationInstructions),
          record.createdAt
        ]
      );
      const selected = await client.query<{ provider_id: string }>(
        "SELECT provider_id FROM continuum_migration_campaigns WHERE id = $1",
        [record.id]
      );
      if (selected.rowCount !== 1 || selected.rows[0]?.provider_id !== record.providerId) {
        throw new Error(`Campaign identity conflict: ${record.id}`);
      }
      return record;
    });
  }

  async ensureRepository(record: RepositoryRecord): Promise<RepositoryRecord> {
    return this.transaction(async (client) => {
      const provider = await client.query("SELECT id FROM continuum_providers WHERE id = $1", [
        record.providerId
      ]);
      if (provider.rowCount !== 1) {
        throw new Error(`Provider must exist before repository: ${record.providerId}`);
      }
      await client.query(
        `INSERT INTO continuum_repositories
          (id, provider_id, external_repository_id, owner_name, repository_name, authorized)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO NOTHING`,
        [record.id, record.providerId, record.path, record.ownerName, record.name, record.authorized]
      );
      const selected = await client.query<Row>(
        "SELECT * FROM continuum_repositories WHERE id = $1",
        [record.id]
      );
      const row = selected.rows[0];
      if (
        selected.rowCount !== 1 ||
        row?.provider_id !== record.providerId ||
        row.owner_name !== record.ownerName ||
        row.repository_name !== record.name ||
        row.authorized !== record.authorized
      ) {
        throw new Error(`Repository identity conflict: ${record.id}`);
      }
      return record;
    });
  }

  private async appendEvent(
    client: Client,
    run: MigrationRunRecord,
    eventType: string,
    previousState: MigrationState | null,
    newState: MigrationState,
    details: Record<string, unknown>
  ): Promise<void> {
    const provider = await client.query<{ provider_id: string }>(
      `SELECT campaign.provider_id
       FROM continuum_migration_runs AS run
       JOIN continuum_migration_campaigns AS campaign ON campaign.id = run.campaign_id
       WHERE run.id = $1`,
      [run.id]
    );
    const providerId = provider.rows[0]?.provider_id;
    if (!providerId) throw new Error(`Provider not found for run ${run.id}`);
    const sequenceResult = await client.query<{ sequence: number }>(
      `SELECT COALESCE(MAX(run_sequence), 0)::INT4 + 1 AS sequence
       FROM continuum_run_events WHERE run_id = $1`,
      [run.id]
    );
    const sequence = sequenceResult.rows[0]?.sequence ?? 1;
    await client.query(
      `INSERT INTO continuum_run_events
        (id, provider_id, run_id, run_sequence, event_type, previous_state, new_state, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::JSONB)`,
      [
        stableUuid("continuum-event", `${run.id}:${sequence}`),
        providerId,
        run.id,
        sequence,
        eventType,
        previousState,
        newState,
        JSON.stringify(details)
      ]
    );
  }

  async ensureRun(record: MigrationRunRecord): Promise<MigrationRunRecord> {
    return this.transaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO continuum_migration_runs
          (id, campaign_id, repository_id, state, current_checkpoint, attempt_number,
           idempotency_key, branch_key, pr_publication_status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
         ON CONFLICT (campaign_id, repository_id) DO NOTHING
         RETURNING id`,
        [
          record.id,
          record.campaignId,
          record.repositoryId,
          record.state,
          record.checkpoint,
          record.attemptNumber,
          record.idempotencyKey,
          record.branchKey,
          record.prPublicationStatus,
          record.createdAt
        ]
      );
      const selected = await client.query<Row>(
        `SELECT * FROM continuum_migration_runs
         WHERE campaign_id = $1 AND repository_id = $2
         FOR UPDATE`,
        [record.campaignId, record.repositoryId]
      );
      if (selected.rowCount !== 1) throw new Error("Logical run insert/select did not resolve");
      const run = runCoreFromRow(selected.rows[0] as Row);
      if (run.idempotencyKey !== record.idempotencyKey || run.branchKey !== record.branchKey) {
        throw new Error("Logical migration run identity conflict");
      }
      if (inserted.rowCount === 1) {
        await this.appendEvent(client, run, "RUN_QUEUED", null, "QUEUED", {});
      }
      return this.hydrateRun(client, run);
    });
  }

  private async hydrateRun(client: Client | PoolType, run: MigrationRunRecord): Promise<MigrationRunRecord> {
    const [findingResult, checkpointResult] = await Promise.all([
      client.query<Row>(
        `SELECT * FROM continuum_analysis_findings
         WHERE run_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [run.id]
      ),
      client.query<Row>(
        `SELECT * FROM continuum_run_checkpoints
         WHERE run_id = $1 ORDER BY attempt_number DESC, completed_at DESC`,
        [run.id]
      )
    ]);
    const findingRow = findingResult.rows[0];
    if (findingRow) {
      const evidencePayload = jsonObject(findingRow.evidence);
      run.finding = {
        classification: findingRow.classification as AnalysisFinding["classification"],
        summary: findingRow.summary as string,
        dependencyVersion: (evidencePayload.dependencyVersion as string | null) ?? null,
        evidence: (evidencePayload.evidence as AnalysisFinding["evidence"]) ?? []
      };
    }
    for (const row of checkpointResult.rows) {
      const checkpoint = checkpointFromRow(row);
      if (checkpoint.checkpoint === "migration_plan" && run.plan === null) {
        run.plan = checkpoint.payload.plan as unknown as MigrationPlan;
      }
      if (checkpoint.checkpoint.startsWith("patch_summary") && run.patchSummary === null) {
        run.patchSummary = checkpoint.payload.summary as string;
      }
      if (checkpoint.checkpoint.startsWith("verification") && run.verification === null) {
        run.verification = checkpoint.payload.verification as unknown as VerificationReceipt;
      }
    }
    return run;
  }

  async transition(
    runId: string,
    nextState: MigrationState,
    eventType: string,
    checkpoint: string,
    details: Record<string, unknown> = {}
  ): Promise<MigrationRunRecord> {
    return this.transaction(async (client) => {
      const selected = await client.query<Row>(
        "SELECT * FROM continuum_migration_runs WHERE id = $1 FOR UPDATE",
        [runId]
      );
      if (selected.rowCount !== 1) throw new Error(`Continuum run not found: ${runId}`);
      const run = runCoreFromRow(selected.rows[0] as Row);
      assertMigrationTransition(run.state, nextState);
      const updated = await client.query<Row>(
        `UPDATE continuum_migration_runs
         SET state = $2, current_checkpoint = $3, updated_at = now()
         WHERE id = $1 RETURNING *`,
        [runId, nextState, checkpoint]
      );
      await this.appendEvent(client, run, eventType, run.state, nextState, details);
      return this.hydrateRun(client, runCoreFromRow(updated.rows[0] as Row));
    });
  }

  async saveFinding(runId: string, finding: AnalysisFinding): Promise<void> {
    await this.transaction(async (client) => {
      const id = stableUuid("continuum-finding", runId);
      await client.query(
        `INSERT INTO continuum_analysis_findings
          (id, run_id, classification, summary, evidence)
         VALUES ($1, $2, $3, $4, $5::JSONB)
         ON CONFLICT (run_id) DO NOTHING`,
        [
          id,
          runId,
          finding.classification,
          finding.summary,
          JSON.stringify({ dependencyVersion: finding.dependencyVersion, evidence: finding.evidence })
        ]
      );
      const selected = await client.query<Row>(
        "SELECT classification, summary, evidence FROM continuum_analysis_findings WHERE run_id = $1",
        [runId]
      );
      const row = selected.rows[0];
      const actual = row
        ? {
            classification: row.classification,
            summary: row.summary,
            ...jsonObject(row.evidence)
          }
        : null;
      const expected = {
        classification: finding.classification,
        summary: finding.summary,
        dependencyVersion: finding.dependencyVersion,
        evidence: finding.evidence
      };
      if (!isDeepStrictEqual(actual, expected)) throw new Error(`Finding conflict for run ${runId}`);
    });
  }

  async saveCheckpoint(
    runId: string,
    checkpoint: string,
    attemptNumber: number,
    payload: Record<string, unknown>
  ): Promise<RunCheckpointRecord> {
    return this.transaction(async (client) => {
      const id = stableUuid("continuum-checkpoint", `${runId}:${checkpoint}:${attemptNumber}`);
      await client.query(
        `INSERT INTO continuum_run_checkpoints
          (id, run_id, checkpoint, attempt_number, payload)
         VALUES ($1, $2, $3, $4, $5::JSONB)
         ON CONFLICT (run_id, checkpoint, attempt_number) DO NOTHING`,
        [id, runId, checkpoint, attemptNumber, JSON.stringify(payload)]
      );
      const selected = await client.query<Row>(
        `SELECT * FROM continuum_run_checkpoints
         WHERE run_id = $1 AND checkpoint = $2 AND attempt_number = $3`,
        [runId, checkpoint, attemptNumber]
      );
      if (selected.rowCount !== 1) throw new Error(`Checkpoint insert/select failed: ${checkpoint}`);
      const record = checkpointFromRow(selected.rows[0] as Row);
      if (!isDeepStrictEqual(record.payload, payload)) {
        throw new Error(`Checkpoint conflict for ${runId}:${checkpoint}:${attemptNumber}`);
      }
      return record;
    });
  }

  async getLatestCheckpoint(
    runId: string,
    checkpoint: string
  ): Promise<RunCheckpointRecord | null> {
    const result = await this.pool.query<Row>(
      `SELECT * FROM continuum_run_checkpoints
       WHERE run_id = $1 AND checkpoint = $2
       ORDER BY attempt_number DESC, completed_at DESC LIMIT 1`,
      [runId, checkpoint]
    );
    return result.rowCount === 1 ? checkpointFromRow(result.rows[0] as Row) : null;
  }

  async savePlan(runId: string, plan: MigrationPlan): Promise<void> {
    const run = await this.requiredRun(runId);
    await this.saveCheckpoint(runId, "migration_plan", run.attemptNumber, { plan });
  }

  async savePatchSummary(
    runId: string,
    summary: string,
    checkpoint = "patch_summary"
  ): Promise<void> {
    const run = await this.requiredRun(runId);
    await this.saveCheckpoint(runId, checkpoint, run.attemptNumber, { summary });
  }

  async saveVerification(
    runId: string,
    verification: VerificationReceipt,
    checkpoint = "verification"
  ): Promise<void> {
    const run = await this.requiredRun(runId);
    await this.saveCheckpoint(runId, checkpoint, run.attemptNumber, { verification });
    await this.transaction(async (client) => {
      for (const command of verification.commands) {
        await client.query(
          `INSERT INTO continuum_test_results
            (id, run_id, attempt_number, command_name, exit_code, duration_ms,
             timed_out, redacted_output)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (run_id, attempt_number, command_name) DO NOTHING`,
          [
            stableUuid(
              "continuum-test-result",
              `${runId}:${run.attemptNumber}:${checkpoint}:${command.command}`
            ),
            runId,
            run.attemptNumber,
            `${checkpoint}:${command.command}`,
            command.exitCode,
            command.durationMs,
            command.timedOut,
            command.output
          ]
        );
      }
    });
  }

  async markPublicationReady(runId: string): Promise<void> {
    const result = await this.pool.query(
      `UPDATE continuum_migration_runs
       SET pr_publication_status = 'READY', updated_at = now()
       WHERE id = $1 AND state = 'READY_TO_PUBLISH'`,
      [runId]
    );
    if (result.rowCount !== 1) throw new Error(`Run is not ready to publish: ${runId}`);
  }

  async acquireLease(runId: string, workerId: string, ttlMs: number): Promise<LeaseDecision> {
    if (!Number.isInteger(ttlMs) || ttlMs < 1) throw new Error("Lease TTL must be positive");
    return this.transaction(async (client) => {
      const selected = await client.query<Row>(
        "SELECT * FROM continuum_migration_runs WHERE id = $1 FOR UPDATE",
        [runId]
      );
      if (selected.rowCount !== 1) throw new Error(`Continuum run not found: ${runId}`);
      const run = runCoreFromRow(selected.rows[0] as Row);
      const nowResult = await client.query<{ current_time: Date }>("SELECT now() AS current_time");
      const now = nowResult.rows[0]?.current_time ?? new Date();
      const active =
        run.leaseOwner !== null &&
        run.leaseExpiresAt !== null &&
        new Date(run.leaseExpiresAt).getTime() > now.getTime();
      if (active && run.leaseOwner !== workerId) {
        return {
          kind: "busy",
          run: await this.hydrateRun(client, run),
          owner: run.leaseOwner as string,
          expiresAt: run.leaseExpiresAt as string
        };
      }
      const reclaimed = run.leaseOwner !== null && run.leaseOwner !== workerId;
      const updated = await client.query<Row>(
        `UPDATE continuum_migration_runs
         SET lease_owner = $2,
             lease_expires_at = now() + ($3::INT8 * interval '1 millisecond'),
             attempt_number = attempt_number + $4,
             updated_at = now()
         WHERE id = $1 RETURNING *`,
        [runId, workerId, ttlMs, reclaimed ? 1 : 0]
      );
      const current = runCoreFromRow(updated.rows[0] as Row);
      await this.appendEvent(
        client,
        current,
        reclaimed ? "LEASE_RECLAIMED" : "LEASE_ACQUIRED",
        current.state,
        current.state,
        { workerId, ttlMs }
      );
      return {
        kind: "acquired",
        run: await this.hydrateRun(client, current),
        workerId,
        expiresAt: current.leaseExpiresAt as string,
        reclaimed
      };
    });
  }

  async releaseLease(runId: string, workerId: string): Promise<void> {
    await this.transaction(async (client) => {
      const selected = await client.query<Row>(
        "SELECT * FROM continuum_migration_runs WHERE id = $1 FOR UPDATE",
        [runId]
      );
      if (selected.rowCount !== 1) throw new Error(`Continuum run not found: ${runId}`);
      const run = runCoreFromRow(selected.rows[0] as Row);
      if (run.leaseOwner === null) return;
      if (run.leaseOwner !== workerId) throw new Error(`Worker ${workerId} does not own run ${runId}`);
      await client.query(
        `UPDATE continuum_migration_runs
         SET lease_owner = NULL, lease_expires_at = NULL, updated_at = now()
         WHERE id = $1`,
        [runId]
      );
      await this.appendEvent(client, run, "LEASE_RELEASED", run.state, run.state, { workerId });
    });
  }

  private async requiredRun(runId: string): Promise<MigrationRunRecord> {
    const run = await this.getRun(runId);
    if (!run) throw new Error(`Continuum run not found: ${runId}`);
    return run;
  }

  async getRun(runId: string): Promise<MigrationRunRecord | null> {
    const result = await this.pool.query<Row>(
      "SELECT * FROM continuum_migration_runs WHERE id = $1",
      [runId]
    );
    if (result.rowCount !== 1) return null;
    return this.hydrateRun(this.pool, runCoreFromRow(result.rows[0] as Row));
  }

  async readPersistedRun(runId: string): Promise<MigrationRunRecord | null> {
    return this.getRun(runId);
  }

  async getEvents(runId: string): Promise<RunEvent[]> {
    const result = await this.pool.query<Row>(
      `SELECT * FROM continuum_run_events
       WHERE run_id = $1 ORDER BY run_sequence`,
      [runId]
    );
    return result.rows.map(eventFromRow);
  }
}
