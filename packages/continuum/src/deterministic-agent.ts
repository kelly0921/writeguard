import { validateMigrationPlan, validatePatchProposal } from "./contracts.js";
import type { MigrationAgent, PatchAgentInput, PlanAgentInput } from "./agent.js";
import type {
  MigrationPlan,
  ModelInvocationReceipt,
  PatchProposal
} from "./types.js";

const migratedCheckout = `import type { PayKitV2Client } from "./paykit.js";

export type CheckoutResult =
  | { status: "requires_action"; clientSecret: string }
  | { status: "succeeded"; paymentId: string };

export async function createCheckout(
  paykit: PayKitV2Client,
  amount: number,
  paymentToken: string
): Promise<CheckoutResult> {
  const intent = await paykit.paymentIntents.create({
    amount,
    payment_method: paymentToken
  });

  if (intent.status === "requires_action") {
    if (intent.client_secret === null) {
      throw new Error("PayKit requires_action response is missing client_secret");
    }
    return {
      status: "requires_action",
      clientSecret: intent.client_secret
    };
  }

  return {
    status: "succeeded",
    paymentId: intent.id
  };
}
`;

const migratedTest = `import assert from "node:assert/strict";
import test from "node:test";
import { createCheckout } from "../dist/checkout.js";

test("returns a structured succeeded payment", async () => {
  const paykit = {
    paymentIntents: {
      async create(input) {
        assert.deepEqual(input, {
          amount: 2000,
          payment_method: "tok_demo"
        });
        return {
          id: "pi_direct_shop",
          status: "succeeded",
          client_secret: null
        };
      }
    }
  };

  assert.deepEqual(await createCheckout(paykit, 2000, "tok_demo"), {
    status: "succeeded",
    paymentId: "pi_direct_shop"
  });
});

test("returns clientSecret when customer action is required", async () => {
  const paykit = {
    paymentIntents: {
      async create() {
        return {
          id: "pi_action",
          status: "requires_action",
          client_secret: "secret_for_browser"
        };
      }
    }
  };

  assert.deepEqual(await createCheckout(paykit, 2000, "tok_demo"), {
    status: "requires_action",
    clientSecret: "secret_for_browser"
  });
});
`;

const migratedPackage = `{
  "name": "direct-shop",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "dependencies": {
    "@paykit/sdk": "2.0.0"
  },
  "scripts": {
    "test": "node --test test/checkout.test.mjs",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  }
}
`;

export class DeterministicPayKitAgent implements MigrationAgent {
  readonly adapter = "deterministic_fixture" as const;
  readonly liveModelInvocation = false as const;

  invocationReceipts(): readonly ModelInvocationReceipt[] {
    return [];
  }

  plan(input: PlanAgentInput): MigrationPlan {
    const { repository, contract, finding } = input;
    if (
      repository !== "DirectShop" ||
      contract.provider !== "PayKit" ||
      contract.currentVersion !== "1.0.0" ||
      contract.targetVersion !== "2.0.0" ||
      finding.classification !== "AFFECTED"
    ) {
      throw new Error("Deterministic PayKit fixture does not match this migration");
    }
    return validateMigrationPlan({
      schemaVersion: 1,
      repository,
      provider: contract.provider,
      versionTransition: `${contract.currentVersion} -> ${contract.targetVersion}`,
      filesToModify: ["package.json", "src/checkout.ts", "test/checkout.test.mjs"],
      behavioralChanges: [
        "Upgrade @paykit/sdk from 1.0.0 to 2.0.0.",
        "Replace charges.create with paymentIntents.create and rename source to payment_method.",
        "Return clientSecret when PayKit reports requires_action.",
        "Return a structured succeeded result with the payment intent ID."
      ],
      testsToUpdate: ["test/checkout.test.mjs"],
      retrievedMemoryIds: [],
      expectedRisks: [
        "Callers that expect a string must adopt the structured checkout result.",
        "A requires_action response without client_secret is rejected."
      ]
    });
  }

  patch(input: PatchAgentInput): PatchProposal {
    const { plan } = input;
    return validatePatchProposal(
      {
        schemaVersion: 1,
        adapter: this.adapter,
        liveModelInvocation: this.liveModelInvocation,
        summary:
          "Migrate DirectShop to PayKit payment intents and preserve the requires_action branch.",
        edits: [
          { path: "package.json", content: migratedPackage },
          { path: "src/checkout.ts", content: migratedCheckout },
          { path: "test/checkout.test.mjs", content: migratedTest }
        ]
      },
      {
        allowedPaths: plan.filesToModify,
        maxFiles: 3,
        maxBytes: 20_000
      }
    );
  }
}
