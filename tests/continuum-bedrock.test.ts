import { describe, expect, it } from "vitest";
import {
  BedrockMigrationAgent,
  bedrockConfigurationFromEnvironment,
  type BedrockConverseTransport,
  type PatchAgentInput,
  type PlanAgentInput
} from "../packages/continuum/src/index.js";

type ConverseCommandInput = Parameters<BedrockConverseTransport["converse"]>[0];
type ConverseCommandOutput = Awaited<ReturnType<BedrockConverseTransport["converse"]>>;

const planOutput = {
  schemaVersion: 1,
  repository: "DirectShop",
  provider: "PayKit",
  versionTransition: "1.0.0 -> 2.0.0",
  filesToModify: ["package.json", "src/checkout.ts", "test/checkout.test.mjs"],
  behavioralChanges: ["Handle requires_action as a distinct result."],
  testsToUpdate: ["test/checkout.test.mjs"],
  retrievedMemoryIds: [],
  expectedRisks: ["Callers must handle a structured result."]
};

const patchOutput = {
  schemaVersion: 1,
  summary: "Apply the PayKit v2 payment-intent behavior.",
  edits: [
    {
      path: "src/checkout.ts",
      content: "export const migrated = true;\n"
    }
  ]
};

const planInput: PlanAgentInput = {
  repository: "DirectShop",
  contract: {
    schemaVersion: 1,
    provider: "PayKit",
    currentVersion: "1.0.0",
    targetVersion: "2.0.0",
    removedOperations: ["charges.create"],
    addedOperations: ["paymentIntents.create"],
    behavioralChanges: ["Handle requires_action."],
    searchSignatures: ["charges.create("],
    verificationRequirements: ["Run tests."]
  },
  finding: {
    classification: "AFFECTED",
    summary: "Direct charge creation is affected.",
    dependencyVersion: "1.0.0",
    evidence: [
      {
        file: "src/checkout.ts",
        line: 1,
        symbol: "charges.create",
        reason: "Removed operation"
      }
    ]
  },
  migrationGuide: "Use payment intents and preserve requires_action.",
  repositoryFiles: [
    { path: "package.json", content: "{}\n" },
    { path: "src/checkout.ts", content: "paykit.charges.create({});\n" },
    { path: "test/checkout.test.mjs", content: "// existing test\n" }
  ]
};

function response(value: unknown): ConverseCommandOutput {
  return {
    output: {
      message: {
        role: "assistant",
        content: [{ text: JSON.stringify(value) }]
      }
    },
    stopReason: "end_turn",
    usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
    metrics: { latencyMs: 5 },
    $metadata: {}
  };
}

class QueueTransport implements BedrockConverseTransport {
  readonly inputs: ConverseCommandInput[] = [];

  constructor(private readonly responses: Array<ConverseCommandOutput | Error>) {}

  async converse(input: ConverseCommandInput): Promise<ConverseCommandOutput> {
    this.inputs.push(input);
    const next = this.responses.shift();
    if (!next) throw new Error("UnexpectedConverseCall");
    if (next instanceof Error) throw next;
    return next;
  }
}

describe("Continuum Bedrock agent contract", () => {
  it("requires explicit region and model configuration", () => {
    expect(() => bedrockConfigurationFromEnvironment({})).toThrow(/AWS_REGION/u);
    expect(() =>
      bedrockConfigurationFromEnvironment({ AWS_REGION: "us-east-1" })
    ).toThrow(/BEDROCK_MODEL_ID/u);
    expect(
      bedrockConfigurationFromEnvironment({
        AWS_REGION: "us-east-1",
        BEDROCK_MODEL_ID: "configured-model"
      })
    ).toEqual({ region: "us-east-1", modelId: "configured-model" });
  });

  it("uses Converse JSON schemas and emits metadata-only validated receipts", async () => {
    const transport = new QueueTransport([
      response(planOutput),
      response(patchOutput),
      response({ ...patchOutput, summary: "Repair the failed typecheck." })
    ]);
    const agent = new BedrockMigrationAgent({
      region: "us-east-1",
      modelId: "configured-model",
      transport
    });

    const plan = await agent.plan(planInput);
    const patchInput: PatchAgentInput = { ...planInput, plan };
    const patch = await agent.patch(patchInput);
    const repair = await agent.repair({
      ...patchInput,
      failedVerification: {
        passed: false,
        commands: [
          {
            command: "typecheck",
            exitCode: 2,
            durationMs: 5,
            timedOut: false,
            output: "redacted compiler output"
          }
        ]
      },
      previousProposal: patch,
      repairAttempt: 1
    });

    expect(plan).toEqual(planOutput);
    expect(patch).toEqual({
      ...patchOutput,
      adapter: "bedrock_converse",
      liveModelInvocation: true
    });
    expect(repair.summary).toBe("Repair the failed typecheck.");
    expect(transport.inputs).toHaveLength(3);
    for (const input of transport.inputs) {
      expect(input.modelId).toBe("configured-model");
      expect(input.inferenceConfig).toEqual({ maxTokens: 4096, temperature: 0 });
      expect(input.outputConfig?.textFormat?.type).toBe("json_schema");
      const schema = input.outputConfig?.textFormat?.structure?.jsonSchema?.schema;
      expect(() => JSON.parse(schema ?? "")).not.toThrow();
      expect(input.requestMetadata).toEqual(
        expect.objectContaining({ application: "continuum" })
      );
    }
    expect(agent.invocationReceipts().map((receipt) => receipt.stage)).toEqual([
      "planning",
      "patch_generation",
      "repair"
    ]);
    expect(agent.invocationReceipts()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          outcome: "succeeded",
          outputValidated: true,
          inputTokens: 100,
          totalTokens: 150
        })
      ])
    );
    expect(JSON.stringify(agent.invocationReceipts())).not.toContain("charges.create");
    expect(JSON.stringify(agent.invocationReceipts())).not.toContain("compiler output");

    const planSchema = JSON.parse(
      transport.inputs[0]?.outputConfig?.textFormat?.structure?.jsonSchema?.schema ?? ""
    ) as {
      properties: Record<string, { const?: unknown; items?: { enum?: string[] } }>;
    };
    expect(planSchema.properties.repository?.const).toBe("DirectShop");
    expect(planSchema.properties.provider?.const).toBe("PayKit");
    expect(planSchema.properties.versionTransition?.const).toBe("1.0.0 -> 2.0.0");
    expect(planSchema.properties.filesToModify?.items?.enum).toEqual(
      planInput.repositoryFiles.map((file) => file.path)
    );
  });

  it("rejects hallucinated files and does not leak service error messages", async () => {
    const hallucinated = new QueueTransport([
      response({ ...planOutput, filesToModify: ["src/not-real.ts"] })
    ]);
    const agent = new BedrockMigrationAgent({
      region: "us-east-1",
      modelId: "configured-model",
      transport: hallucinated
    });
    await expect(agent.plan(planInput)).rejects.toThrow(
      "Bedrock invocation failed during planning: BedrockOutputUnknownPath"
    );
    expect(agent.invocationReceipts()[0]).toEqual(
      expect.objectContaining({ outcome: "failed", outputValidated: false })
    );

    const denied = new Error("credential-value-that-must-not-leak was rejected");
    denied.name = "AccessDeniedException";
    const deniedAgent = new BedrockMigrationAgent({
      region: "us-east-1",
      modelId: "configured-model",
      transport: new QueueTransport([denied])
    });
    const surfaced = await deniedAgent.plan(planInput).then(
      () => null,
      (error: unknown) => error
    );
    expect(surfaced).toBeInstanceOf(Error);
    expect((surfaced as Error).message).toContain("AccessDeniedException");
    expect((surfaced as Error).message).not.toContain("must-not-leak");
  });
});
