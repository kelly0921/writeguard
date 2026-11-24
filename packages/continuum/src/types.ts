export const migrationStates = [
  "QUEUED",
  "ANALYZING",
  "COMPATIBLE",
  "AFFECTED",
  "PLANNING",
  "PATCHING",
  "TESTING",
  "REPAIRING",
  "READY_TO_PUBLISH",
  "PR_CREATED",
  "NEEDS_REVIEW",
  "FAILED"
] as const;

export type MigrationState = (typeof migrationStates)[number];
export type RepositoryClassification = "AFFECTED" | "COMPATIBLE" | "UNRESOLVED";

export interface ChangeContract {
  schemaVersion: 1;
  provider: string;
  currentVersion: string;
  targetVersion: string;
  removedOperations: string[];
  addedOperations: string[];
  behavioralChanges: string[];
  searchSignatures: string[];
  verificationRequirements: string[];
}

export interface AnalysisEvidence {
  file: string;
  line: number;
  symbol: string;
  reason: string;
}

export interface AnalysisFinding {
  classification: RepositoryClassification;
  summary: string;
  dependencyVersion: string | null;
  evidence: AnalysisEvidence[];
}

export interface MigrationPlan {
  schemaVersion: 1;
  repository: string;
  provider: string;
  versionTransition: string;
  filesToModify: string[];
  behavioralChanges: string[];
  testsToUpdate: string[];
  retrievedMemoryIds: string[];
  expectedRisks: string[];
}

export interface FileEdit {
  path: string;
  content: string;
}

export interface PatchProposal {
  schemaVersion: 1;
  adapter: AgentAdapterKind;
  liveModelInvocation: boolean;
  summary: string;
  edits: FileEdit[];
}

export type AgentAdapterKind = "deterministic_fixture" | "bedrock_converse";

export type ModelInvocationStage = "planning" | "patch_generation" | "repair";

export interface ModelInvocationReceipt {
  sequence: number;
  stage: ModelInvocationStage;
  adapter: "bedrock_converse";
  modelId: string;
  region: string;
  schemaName: string;
  outcome: "succeeded" | "failed";
  outputValidated: boolean;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  latencyMs: number;
  stopReason: string | null;
  errorCode: string | null;
}

export interface RepositoryFile {
  path: string;
  content: string;
}

export interface CommandResult {
  command: string;
  exitCode: number | null;
  durationMs: number;
  timedOut: boolean;
  output: string;
}

export interface VerificationReceipt {
  passed: boolean;
  commands: CommandResult[];
}

export interface CampaignRecord {
  id: string;
  providerId: string;
  providerName: string;
  name: string;
  apiProduct: string;
  currentVersion: string;
  targetVersion: string;
  currentSpecification: Record<string, unknown>;
  targetSpecification: Record<string, unknown>;
  migrationGuide: string;
  verificationInstructions: string[];
  plannedReleaseDate: string;
  repositoryIds: string[];
  createdAt: string;
}

export interface RepositoryRecord {
  id: string;
  providerId: string;
  name: string;
  ownerName: string;
  path: string;
  authorized: boolean;
}

export interface RunEvent {
  id: string;
  runId: string;
  sequence: number;
  eventType: string;
  previousState: MigrationState | null;
  newState: MigrationState;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface MigrationRunRecord {
  id: string;
  campaignId: string;
  repositoryId: string;
  idempotencyKey: string;
  branchKey: string;
  state: MigrationState;
  checkpoint: string;
  attemptNumber: number;
  finding: AnalysisFinding | null;
  plan: MigrationPlan | null;
  patchSummary: string | null;
  verification: VerificationReceipt | null;
  prPublicationStatus: "NOT_REQUESTED" | "READY" | "CREATED";
  leaseOwner: string | null;
  leaseExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RunCheckpointRecord {
  id: string;
  runId: string;
  checkpoint: string;
  attemptNumber: number;
  payload: Record<string, unknown>;
  completedAt: string;
}

export type LeaseDecision =
  | {
      kind: "acquired";
      run: MigrationRunRecord;
      workerId: string;
      expiresAt: string;
      reclaimed: boolean;
    }
  | {
      kind: "busy";
      run: MigrationRunRecord;
      owner: string;
      expiresAt: string;
    };

export interface ContinuumLocalState {
  schemaVersion: 1;
  campaigns: CampaignRecord[];
  repositories: RepositoryRecord[];
  runs: MigrationRunRecord[];
  events: RunEvent[];
  checkpoints: RunCheckpointRecord[];
}

export interface VerticalSliceReceipt {
  schemaVersion: 1;
  evidenceKind: "deterministic_vertical_slice" | "bedrock_vertical_slice";
  campaign: {
    id: string;
    name: string;
    apiProduct: string;
    versionTransition: string;
  };
  repository: {
    id: string;
    name: string;
    classification: RepositoryClassification;
  };
  run: {
    id: string;
    idempotencyKey: string;
    branchKey: string;
    finalState: MigrationState;
    checkpoint: string;
  };
  agent: {
    adapter: AgentAdapterKind;
    liveModelInvocation: boolean;
    structuredOutputValidated: true;
    repairAttempts: number;
    invocations: ModelInvocationReceipt[];
  };
  patch: {
    summary: string;
    files: string[];
    diffBytes: number;
  };
  verification: VerificationReceipt;
  persistence: {
    adapter: "local_json" | "cockroachdb";
    reloadedAfterWrite: boolean;
    cockroachDbUsed: boolean;
  };
  publication: {
    mode: "local_preview_only";
    githubMutationPerformed: false;
    humanReviewRequired: true;
  };
}
