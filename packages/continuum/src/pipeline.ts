import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { MigrationAgent, PatchAgentInput, PlanAgentInput } from "./agent.js";
import { analyzeRepository } from "./analysis.js";
import {
  validateChangeContract,
  validateMigrationPlanForRepository
} from "./contracts.js";
import { DeterministicPayKitAgent } from "./deterministic-agent.js";
import {
  deterministicBranchKey,
  migrationIdempotencyKey,
  stableUuid
} from "./identity.js";
import { LocalJsonContinuumStore } from "./local-store.js";
import { applyValidatedPatch, diffRepositoryFiles } from "./patch.js";
import { collectRepositoryContext } from "./repository-context.js";
import type { ContinuumStore } from "./store.js";
import type {
  CampaignRecord,
  MigrationRunRecord,
  RepositoryRecord,
  VerificationReceipt,
  VerticalSliceReceipt
} from "./types.js";
import { verifyDirectShop } from "./verification.js";

export interface VerticalSliceOptions {
  workspaceRoot: string;
  directShopRoot: string;
  changeContractPath: string;
  statePath: string;
  workRoot: string;
  evidenceRoot: string;
  currentSpecificationPath?: string;
  targetSpecificationPath?: string;
  migrationGuidePath?: string;
  store?: ContinuumStore;
  persistenceAdapter?: "local_json" | "cockroachdb";
  workerId?: string;
  leaseTtlMs?: number;
  tenantKey?: string;
  providerDisplayName?: string;
  agent?: MigrationAgent;
  maxRepairAttempts?: number;
  verificationRunner?: (
    repositoryRoot: string,
    workspaceRoot: string
  ) => Promise<VerificationReceipt>;
  clock?: () => Date;
}

export interface VerticalSliceResult {
  receipt: VerticalSliceReceipt;
  receiptPath: string;
  prPreviewPath: string;
  patchPath: string;
  statePath: string;
}

function prPreview(
  receipt: VerticalSliceReceipt,
  findingSummary: string,
  behavioralChanges: string[]
): string {
  const commands = receipt.verification.commands
    .map(
      (command) =>
        `- \`${command.command}\`: ${command.exitCode === 0 && !command.timedOut ? "passed" : "failed"}`
    )
    .join("\n");
  return `# PayKit v1 -> v2 migration for DirectShop

> Local preview only. No GitHub branch or pull request was created.

## Customer-specific impact

${findingSummary}

## Migration decisions

${behavioralChanges.map((change) => `- ${change}`).join("\n")}

## Files changed

${receipt.patch.files.map((file) => `- \`${file}\``).join("\n")}

## Verification

${commands}

## Memory

No historical migration was retrieved in this Milestone 1 slice.

## Review requirement

A human must review and merge this change. Continuum never auto-merges or
deploys customer code.
`;
}

function artifactDirectory(
  evidenceRoot: string,
  persistenceAdapter: "local_json" | "cockroachdb",
  campaignId: string,
  runId: string
): string {
  return persistenceAdapter === "local_json"
    ? path.join(evidenceRoot, campaignId, runId)
    : path.join(evidenceRoot, persistenceAdapter, campaignId, runId);
}

export async function runDirectShopVerticalSlice(
  options: VerticalSliceOptions
): Promise<VerticalSliceResult> {
  const clock = options.clock ?? (() => new Date());
  const now = clock().toISOString();
  const agent: MigrationAgent = options.agent ?? new DeterministicPayKitAgent();
  const verificationRunner = options.verificationRunner ?? verifyDirectShop;
  const maxRepairAttempts = options.maxRepairAttempts ?? (agent.repair ? 2 : 0);
  if (
    !Number.isInteger(maxRepairAttempts) ||
    maxRepairAttempts < 0 ||
    maxRepairAttempts > 2
  ) {
    throw new Error("Continuum repair attempts must be an integer between 0 and 2");
  }
  const contract = validateChangeContract(
    JSON.parse(await readFile(options.changeContractPath, "utf8"))
  );
  const currentSpecification = options.currentSpecificationPath
    ? (JSON.parse(await readFile(options.currentSpecificationPath, "utf8")) as Record<string, unknown>)
    : { provider: contract.provider, version: contract.currentVersion };
  const targetSpecification = options.targetSpecificationPath
    ? (JSON.parse(await readFile(options.targetSpecificationPath, "utf8")) as Record<string, unknown>)
    : { provider: contract.provider, version: contract.targetVersion };
  const migrationGuide = options.migrationGuidePath
    ? await readFile(options.migrationGuidePath, "utf8")
    : contract.behavioralChanges.join("\n");
  const persistenceAdapter = options.persistenceAdapter ?? "local_json";
  const tenantKey = options.tenantKey ?? "paykit";
  const providerDisplayName = options.providerDisplayName ?? "PayKit";
  const providerId = stableUuid("continuum-provider", tenantKey);
  const repositoryId = stableUuid("continuum-repository", `${providerId}:direct-shop`);
  const campaignId = stableUuid(
    "continuum-campaign",
    `${providerId}:${contract.currentVersion}:${contract.targetVersion}`
  );
  const runId = stableUuid("continuum-run", `${campaignId}:${repositoryId}`);
  const outputDirectory = artifactDirectory(
    options.evidenceRoot,
    persistenceAdapter,
    campaignId,
    runId
  );
  const receiptPath = path.join(outputDirectory, "receipt.json");
  const prPreviewPath = path.join(outputDirectory, "pr-preview.md");
  const patchPath = path.join(outputDirectory, "patch.diff");

  const store = options.store ?? (await LocalJsonContinuumStore.open(options.statePath, clock));
  const repository: RepositoryRecord = {
    id: repositoryId,
    providerId,
    name: "DirectShop",
    ownerName: "continuum-demo",
    path: "demo-repositories/direct-shop",
    authorized: true
  };
  const campaign: CampaignRecord = {
    id: campaignId,
    providerId,
    providerName: providerDisplayName,
    name: "PayKit v1 to v2 readiness",
    apiProduct: "PayKit",
    currentVersion: contract.currentVersion,
    targetVersion: contract.targetVersion,
    currentSpecification,
    targetSpecification,
    migrationGuide,
    verificationInstructions: contract.verificationRequirements,
    plannedReleaseDate: "2026-08-17",
    repositoryIds: [repositoryId],
    createdAt: now
  };
  const initialRun: MigrationRunRecord = {
    id: runId,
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
    createdAt: now,
    updatedAt: now
  };

  await store.ensureCampaign(campaign);
  await store.ensureRepository(repository);
  const run = await store.ensureRun(initialRun);
  let persistedInvocationCount = 0;
  const persistNewInvocationReceipts = async (): Promise<void> => {
    const receipts = agent.invocationReceipts();
    const currentRun = await store.getRun(run.id);
    const attemptNumber = currentRun?.attemptNumber ?? run.attemptNumber;
    while (persistedInvocationCount < receipts.length) {
      const receipt = receipts[persistedInvocationCount];
      if (!receipt) break;
      await store.saveCheckpoint(
        run.id,
        `model_invocation_${receipt.sequence}_${receipt.stage}`,
        attemptNumber,
        { receipt }
      );
      persistedInvocationCount += 1;
    }
  };
  const invokeAgent = async <T>(operation: () => T | Promise<T>): Promise<T> => {
    try {
      return await operation();
    } finally {
      await persistNewInvocationReceipts();
    }
  };
  if (run.state === "READY_TO_PUBLISH") {
    const existingReceipt = JSON.parse(
      await readFile(receiptPath, "utf8")
    ) as VerticalSliceReceipt;
    return {
      receipt: existingReceipt,
      receiptPath,
      prPreviewPath,
      patchPath,
      statePath: options.statePath
    };
  }
  if (!repository.authorized) throw new Error("DirectShop is not in the repository allowlist");
  if (run.state !== "QUEUED") {
    throw new Error(`Deterministic slice cannot resume from checkpoint ${run.checkpoint}`);
  }

  const workerId = options.workerId ?? "continuum-local-worker";
  if (persistenceAdapter === "cockroachdb") {
    const lease = await store.acquireLease(run.id, workerId, options.leaseTtlMs ?? 60_000);
    if (lease.kind === "busy") {
      throw new Error(`Run ${run.id} is leased by ${lease.owner}`);
    }
  }

  const workingRepository = path.join(options.workRoot, run.id, "repository");
  await rm(path.dirname(workingRepository), { recursive: true, force: true });
  await mkdir(path.dirname(workingRepository), { recursive: true });
  await cp(options.directShopRoot, workingRepository, { recursive: true });

  await store.transition(
    run.id,
    "ANALYZING",
    "ANALYSIS_STARTED",
    "analyzing_repository"
  );
  const finding = await analyzeRepository(workingRepository, contract);
  await store.saveFinding(run.id, finding);
  if (finding.classification !== "AFFECTED") {
    const nextState = finding.classification === "COMPATIBLE" ? "COMPATIBLE" : "NEEDS_REVIEW";
    await store.transition(
      run.id,
      nextState,
      "ANALYSIS_COMPLETED",
      finding.classification.toLowerCase(),
      { classification: finding.classification }
    );
    throw new Error(`DirectShop fixture classified as ${finding.classification}`);
  }
  await store.transition(run.id, "AFFECTED", "REPOSITORY_AFFECTED", "affected", {
    evidenceCount: finding.evidence.length
  });

  const repositoryFiles = await collectRepositoryContext(workingRepository);
  const planInput: PlanAgentInput = {
    repository: repository.name,
    contract,
    finding,
    migrationGuide,
    repositoryFiles
  };
  await store.transition(run.id, "PLANNING", "PLANNING_STARTED", "planning");
  const plan = validateMigrationPlanForRepository(
    await invokeAgent(() => agent.plan(planInput)),
    repositoryFiles
  );
  await store.savePlan(run.id, plan);

  await store.transition(run.id, "PATCHING", "PATCH_GENERATION_STARTED", "patching");
  const patchInput: PatchAgentInput = { ...planInput, plan };
  let proposal = await invokeAgent(() => agent.patch(patchInput));
  await applyValidatedPatch(workingRepository, proposal);
  await store.savePatchSummary(run.id, proposal.summary, "patch_summary_initial");

  await store.transition(run.id, "TESTING", "VERIFICATION_STARTED", "testing");
  let verification = await verificationRunner(workingRepository, options.workspaceRoot);
  await store.saveVerification(run.id, verification, "verification_initial");
  let repairAttempts = 0;
  while (!verification.passed && repairAttempts < maxRepairAttempts && agent.repair) {
    repairAttempts += 1;
    await store.transition(
      run.id,
      "REPAIRING",
      "REPAIR_STARTED",
      `repair_${repairAttempts}`,
      { repairAttempt: repairAttempts }
    );
    const repairInput = {
      ...patchInput,
      repositoryFiles: await collectRepositoryContext(workingRepository),
      failedVerification: verification,
      previousProposal: proposal,
      repairAttempt: repairAttempts
    };
    proposal = await invokeAgent(() => agent.repair!(repairInput));
    await store.savePatchSummary(
      run.id,
      proposal.summary,
      `patch_summary_repair_${repairAttempts}`
    );
    await store.transition(
      run.id,
      "PATCHING",
      "REPAIR_PATCH_GENERATED",
      `repair_patch_${repairAttempts}`,
      { repairAttempt: repairAttempts }
    );
    await applyValidatedPatch(workingRepository, proposal);
    await store.transition(
      run.id,
      "TESTING",
      "REPAIR_VERIFICATION_STARTED",
      `repair_verification_${repairAttempts}`,
      { repairAttempt: repairAttempts }
    );
    verification = await verificationRunner(workingRepository, options.workspaceRoot);
    await store.saveVerification(
      run.id,
      verification,
      `verification_repair_${repairAttempts}`
    );
  }
  if (!verification.passed) {
    await store.transition(
      run.id,
      "NEEDS_REVIEW",
      "VERIFICATION_FAILED",
      "verification_failed"
    );
    if (persistenceAdapter === "cockroachdb") {
      await store.releaseLease(run.id, workerId);
    }
    throw new Error("DirectShop verification failed; see persisted command evidence");
  }
  await store.transition(
    run.id,
    "READY_TO_PUBLISH",
    "VERIFICATION_PASSED",
    "ready_to_publish"
  );
  await store.markPublicationReady(run.id);
  if (persistenceAdapter === "cockroachdb") {
    await store.releaseLease(run.id, workerId);
  }

  const persistedRun = await store.readPersistedRun(run.id);
  const reloadedAfterWrite =
    persistedRun?.state === "READY_TO_PUBLISH" && persistedRun.verification?.passed === true;

  const applied = await diffRepositoryFiles(
    options.directShopRoot,
    workingRepository,
    plan.filesToModify
  );
  const receipt: VerticalSliceReceipt = {
    schemaVersion: 1,
    evidenceKind: agent.liveModelInvocation
      ? "bedrock_vertical_slice"
      : "deterministic_vertical_slice",
    campaign: {
      id: campaign.id,
      name: campaign.name,
      apiProduct: campaign.apiProduct,
      versionTransition: `${campaign.currentVersion} -> ${campaign.targetVersion}`
    },
    repository: {
      id: repository.id,
      name: repository.name,
      classification: finding.classification
    },
    run: {
      id: run.id,
      idempotencyKey: run.idempotencyKey,
      branchKey: run.branchKey,
      finalState: "READY_TO_PUBLISH",
      checkpoint: "ready_to_publish"
    },
    agent: {
      adapter: agent.adapter,
      liveModelInvocation: agent.liveModelInvocation,
      structuredOutputValidated: true,
      repairAttempts,
      invocations: [...agent.invocationReceipts()]
    },
    patch: {
      summary: proposal.summary,
      files: applied.files,
      diffBytes: applied.diffBytes
    },
    verification,
    persistence: {
      adapter: persistenceAdapter,
      reloadedAfterWrite,
      cockroachDbUsed: persistenceAdapter === "cockroachdb"
    },
    publication: {
      mode: "local_preview_only",
      githubMutationPerformed: false,
      humanReviewRequired: true
    }
  };

  await mkdir(outputDirectory, { recursive: true });
  await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
  await writeFile(patchPath, applied.diff, "utf8");
  await writeFile(
    prPreviewPath,
    prPreview(receipt, finding.summary, plan.behavioralChanges),
    "utf8"
  );
  return {
    receipt,
    receiptPath,
    prPreviewPath,
    patchPath,
    statePath: options.statePath
  };
}
