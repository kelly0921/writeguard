import type {
  AnalysisFinding,
  CampaignRecord,
  LeaseDecision,
  MigrationPlan,
  MigrationRunRecord,
  MigrationState,
  RepositoryRecord,
  RunCheckpointRecord,
  RunEvent,
  VerificationReceipt
} from "./types.js";

export interface ContinuumStore {
  ensureRepository(record: RepositoryRecord): Promise<RepositoryRecord>;
  ensureCampaign(record: CampaignRecord): Promise<CampaignRecord>;
  ensureRun(record: MigrationRunRecord): Promise<MigrationRunRecord>;
  transition(
    runId: string,
    nextState: MigrationState,
    eventType: string,
    checkpoint: string,
    details?: Record<string, unknown>
  ): Promise<MigrationRunRecord>;
  saveFinding(runId: string, finding: AnalysisFinding): Promise<void>;
  savePlan(runId: string, plan: MigrationPlan): Promise<void>;
  savePatchSummary(runId: string, summary: string, checkpoint?: string): Promise<void>;
  saveVerification(
    runId: string,
    verification: VerificationReceipt,
    checkpoint?: string
  ): Promise<void>;
  saveCheckpoint(
    runId: string,
    checkpoint: string,
    attemptNumber: number,
    payload: Record<string, unknown>
  ): Promise<RunCheckpointRecord>;
  getLatestCheckpoint(
    runId: string,
    checkpoint: string
  ): Promise<RunCheckpointRecord | null>;
  markPublicationReady(runId: string): Promise<void>;
  acquireLease(runId: string, workerId: string, ttlMs: number): Promise<LeaseDecision>;
  releaseLease(runId: string, workerId: string): Promise<void>;
  getRun(runId: string): Promise<MigrationRunRecord | null>;
  readPersistedRun(runId: string): Promise<MigrationRunRecord | null>;
  getEvents(runId: string): Promise<RunEvent[]>;
  close(): Promise<void>;
}
