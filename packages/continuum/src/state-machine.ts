import type { MigrationState } from "./types.js";

export const legalMigrationTransitions: Readonly<
  Record<MigrationState, readonly MigrationState[]>
> = {
  QUEUED: ["ANALYZING"],
  ANALYZING: ["AFFECTED", "COMPATIBLE", "NEEDS_REVIEW", "FAILED"],
  COMPATIBLE: [],
  AFFECTED: ["PLANNING", "NEEDS_REVIEW", "FAILED"],
  PLANNING: ["PATCHING", "NEEDS_REVIEW", "FAILED"],
  PATCHING: ["TESTING", "NEEDS_REVIEW", "FAILED"],
  TESTING: ["REPAIRING", "READY_TO_PUBLISH", "NEEDS_REVIEW", "FAILED"],
  REPAIRING: ["PATCHING", "NEEDS_REVIEW", "FAILED"],
  READY_TO_PUBLISH: ["PR_CREATED", "NEEDS_REVIEW", "FAILED"],
  PR_CREATED: [],
  NEEDS_REVIEW: [],
  FAILED: []
};

export function canTransitionMigration(
  from: MigrationState,
  to: MigrationState
): boolean {
  return legalMigrationTransitions[from].includes(to);
}

export function assertMigrationTransition(
  from: MigrationState,
  to: MigrationState
): void {
  if (!canTransitionMigration(from, to)) {
    throw new Error(`Illegal Continuum migration transition ${from} -> ${to}`);
  }
}

export const migrationStateLabels: Readonly<Record<MigrationState, string>> = {
  QUEUED: "Waiting",
  ANALYZING: "Checking compatibility",
  COMPATIBLE: "Already compatible",
  AFFECTED: "Affected",
  PLANNING: "Preparing fix",
  PATCHING: "Preparing fix",
  TESTING: "Running tests",
  REPAIRING: "Repairing a failed verification",
  READY_TO_PUBLISH: "Pull request ready",
  PR_CREATED: "Pull request ready",
  NEEDS_REVIEW: "Needs human investigation",
  FAILED: "Failed"
};
