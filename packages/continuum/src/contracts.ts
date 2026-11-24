import type {
  AgentAdapterKind,
  ChangeContract,
  MigrationPlan,
  PatchProposal,
  RepositoryFile
} from "./types.js";

function object(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function exactKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  label: string
): void {
  const unknownKeys = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknownKeys.length > 0) {
    throw new Error(`${label} contains unknown fields: ${unknownKeys.join(", ")}`);
  }
}

function literal<T extends string | number>(
  value: unknown,
  expected: T,
  label: string
): T {
  if (value !== expected) throw new Error(`${label} must be ${String(expected)}`);
  return expected;
}

function string(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value;
}

function agentAdapter(value: unknown, label: string): AgentAdapterKind {
  if (value !== "deterministic_fixture" && value !== "bedrock_converse") {
    throw new Error(`${label} must be deterministic_fixture or bedrock_converse`);
  }
  return value;
}

function stringArray(
  value: unknown,
  label: string,
  options: { min: number; max: number }
): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  if (value.length < options.min || value.length > options.max) {
    throw new Error(`${label} must contain ${options.min}-${options.max} items`);
  }
  const parsed = value.map((item, index) => string(item, `${label}[${index}]`));
  if (new Set(parsed).size !== parsed.length) throw new Error(`${label} must not contain duplicates`);
  return parsed;
}

export function validateChangeContract(value: unknown): ChangeContract {
  const input = object(value, "change contract");
  exactKeys(
    input,
    [
      "schemaVersion",
      "provider",
      "currentVersion",
      "targetVersion",
      "removedOperations",
      "addedOperations",
      "behavioralChanges",
      "searchSignatures",
      "verificationRequirements"
    ],
    "change contract"
  );
  return {
    schemaVersion: literal(input.schemaVersion, 1, "change contract.schemaVersion"),
    provider: string(input.provider, "change contract.provider"),
    currentVersion: string(input.currentVersion, "change contract.currentVersion"),
    targetVersion: string(input.targetVersion, "change contract.targetVersion"),
    removedOperations: stringArray(input.removedOperations, "change contract.removedOperations", {
      min: 1,
      max: 20
    }),
    addedOperations: stringArray(input.addedOperations, "change contract.addedOperations", {
      min: 1,
      max: 20
    }),
    behavioralChanges: stringArray(input.behavioralChanges, "change contract.behavioralChanges", {
      min: 1,
      max: 20
    }),
    searchSignatures: stringArray(input.searchSignatures, "change contract.searchSignatures", {
      min: 1,
      max: 50
    }),
    verificationRequirements: stringArray(
      input.verificationRequirements,
      "change contract.verificationRequirements",
      { min: 1, max: 20 }
    )
  };
}

export function validateMigrationPlan(value: unknown): MigrationPlan {
  const input = object(value, "migration plan");
  exactKeys(
    input,
    [
      "schemaVersion",
      "repository",
      "provider",
      "versionTransition",
      "filesToModify",
      "behavioralChanges",
      "testsToUpdate",
      "retrievedMemoryIds",
      "expectedRisks"
    ],
    "migration plan"
  );
  return {
    schemaVersion: literal(input.schemaVersion, 1, "migration plan.schemaVersion"),
    repository: string(input.repository, "migration plan.repository"),
    provider: string(input.provider, "migration plan.provider"),
    versionTransition: string(input.versionTransition, "migration plan.versionTransition"),
    filesToModify: stringArray(input.filesToModify, "migration plan.filesToModify", {
      min: 1,
      max: 5
    }),
    behavioralChanges: stringArray(input.behavioralChanges, "migration plan.behavioralChanges", {
      min: 1,
      max: 10
    }),
    testsToUpdate: stringArray(input.testsToUpdate, "migration plan.testsToUpdate", {
      min: 1,
      max: 5
    }),
    retrievedMemoryIds: stringArray(input.retrievedMemoryIds, "migration plan.retrievedMemoryIds", {
      min: 0,
      max: 3
    }),
    expectedRisks: stringArray(input.expectedRisks, "migration plan.expectedRisks", {
      min: 1,
      max: 10
    })
  };
}

export function validateMigrationPlanForRepository(
  value: unknown,
  repositoryFiles: readonly RepositoryFile[]
): MigrationPlan {
  const plan = validateMigrationPlan(value);
  const availablePaths = new Set(repositoryFiles.map((file) => file.path));
  for (const filePath of [...plan.filesToModify, ...plan.testsToUpdate]) {
    if (!availablePaths.has(filePath)) {
      throw new Error(`migration plan references a file outside the supplied context: ${filePath}`);
    }
  }
  return plan;
}

export interface PatchLimits {
  allowedPaths: readonly string[];
  maxFiles: number;
  maxBytes: number;
}

export function validateModelPatchOutput(
  value: unknown,
  adapter: AgentAdapterKind,
  liveModelInvocation: boolean,
  limits: PatchLimits
): PatchProposal {
  const input = object(value, "model patch output");
  exactKeys(input, ["schemaVersion", "summary", "edits"], "model patch output");
  return validatePatchProposal(
    { ...input, adapter, liveModelInvocation },
    limits
  );
}

export function validatePatchProposal(value: unknown, limits: PatchLimits): PatchProposal {
  const input = object(value, "patch proposal");
  exactKeys(
    input,
    ["schemaVersion", "adapter", "liveModelInvocation", "summary", "edits"],
    "patch proposal"
  );
  literal(input.schemaVersion, 1, "patch proposal.schemaVersion");
  const adapter = agentAdapter(input.adapter, "patch proposal.adapter");
  if (typeof input.liveModelInvocation !== "boolean") {
    throw new Error("patch proposal.liveModelInvocation must be a boolean");
  }
  const liveModelInvocation = input.liveModelInvocation;
  if (
    (adapter === "deterministic_fixture" && liveModelInvocation) ||
    (adapter === "bedrock_converse" && !liveModelInvocation)
  ) {
    throw new Error("patch proposal adapter and liveModelInvocation do not agree");
  }
  if (!Array.isArray(input.edits) || input.edits.length === 0) {
    throw new Error("patch proposal.edits must be a non-empty array");
  }
  if (input.edits.length > limits.maxFiles) {
    throw new Error(`patch proposal exceeds ${limits.maxFiles} files`);
  }

  const edits = input.edits.map((rawEdit, index) => {
    const edit = object(rawEdit, `patch proposal.edits[${index}]`);
    exactKeys(edit, ["path", "content"], `patch proposal.edits[${index}]`);
    const path = string(edit.path, `patch proposal.edits[${index}].path`);
    const content = string(edit.content, `patch proposal.edits[${index}].content`);
    if (!limits.allowedPaths.includes(path)) {
      throw new Error(`patch proposal path is not allowed: ${path}`);
    }
    if (
      path.startsWith("/") ||
      path.startsWith("\\") ||
      /^[A-Za-z]:/.test(path) ||
      path.split(/[\\/]/u).includes("..")
    ) {
      throw new Error(`patch proposal path is unsafe: ${path}`);
    }
    return { path, content };
  });
  if (new Set(edits.map((edit) => edit.path)).size !== edits.length) {
    throw new Error("patch proposal contains duplicate file edits");
  }
  const byteCount = edits.reduce((sum, edit) => sum + Buffer.byteLength(edit.content), 0);
  if (byteCount > limits.maxBytes) {
    throw new Error(`patch proposal exceeds ${limits.maxBytes} bytes`);
  }
  return {
    schemaVersion: 1,
    adapter,
    liveModelInvocation,
    summary: string(input.summary, "patch proposal.summary"),
    edits
  };
}
