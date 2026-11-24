import type {
  AgentAdapterKind,
  AnalysisFinding,
  ChangeContract,
  MigrationPlan,
  ModelInvocationReceipt,
  PatchProposal,
  RepositoryFile,
  VerificationReceipt
} from "./types.js";

export interface PlanAgentInput {
  repository: string;
  contract: ChangeContract;
  finding: AnalysisFinding;
  migrationGuide: string;
  repositoryFiles: readonly RepositoryFile[];
}

export interface PatchAgentInput extends PlanAgentInput {
  plan: MigrationPlan;
}

export interface RepairAgentInput extends PatchAgentInput {
  failedVerification: VerificationReceipt;
  previousProposal: PatchProposal;
  repairAttempt: number;
}

export interface MigrationAgent {
  readonly adapter: AgentAdapterKind;
  readonly liveModelInvocation: boolean;
  plan(input: PlanAgentInput): MigrationPlan | Promise<MigrationPlan>;
  patch(input: PatchAgentInput): PatchProposal | Promise<PatchProposal>;
  repair?(input: RepairAgentInput): PatchProposal | Promise<PatchProposal>;
  invocationReceipts(): readonly ModelInvocationReceipt[];
}
