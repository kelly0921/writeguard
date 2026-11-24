import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  BedrockMigrationAgent,
  bedrockConfigurationFromEnvironment,
  runDirectShopVerticalSlice
} from "@continuum/core";
import { CockroachContinuumStore } from "@continuum/db";

const workspaceRoot = fileURLToPath(new URL("../../../", import.meta.url));
const evidenceRoot = path.join(
  workspaceRoot,
  "evidence",
  "continuum",
  "runtime"
);

const requestedAgent = process.env.CONTINUUM_AGENT_ADAPTER?.trim() || "deterministic";
if (requestedAgent !== "deterministic" && requestedAgent !== "bedrock") {
  throw new Error("CONTINUUM_AGENT_ADAPTER must be deterministic or bedrock");
}
const bedrockAgent =
  requestedAgent === "bedrock"
    ? new BedrockMigrationAgent(bedrockConfigurationFromEnvironment())
    : null;

console.log("Continuum: customer impact unknown");
console.log(
  `Running the ${bedrockAgent ? "live Bedrock" : "deterministic"} DirectShop vertical slice...`
);

const databaseUrl = process.env.DATABASE_URL?.trim();
const cockroachStore = databaseUrl ? new CockroachContinuumStore(databaseUrl) : null;
const paykitFixtureRoot = path.join(workspaceRoot, "fixtures", "continuum", "paykit");
const persistenceAdapter = cockroachStore ? "cockroachdb" : "local_json";

const result = await runDirectShopVerticalSlice({
  workspaceRoot,
  directShopRoot: path.join(workspaceRoot, "demo-repositories", "direct-shop"),
  changeContractPath: path.join(paykitFixtureRoot, "change-contract.json"),
  currentSpecificationPath: path.join(paykitFixtureRoot, "v1.openapi.json"),
  targetSpecificationPath: path.join(paykitFixtureRoot, "v2.openapi.json"),
  migrationGuidePath: path.join(paykitFixtureRoot, "migration-guide.md"),
  statePath: path.join(evidenceRoot, "state.json"),
  workRoot: path.join(workspaceRoot, ".tmp", "continuum"),
  evidenceRoot,
  persistenceAdapter,
  tenantKey: bedrockAgent ? "paykit-bedrock-live" : "paykit",
  ...(bedrockAgent
    ? {
        agent: bedrockAgent,
        statePath: path.join(evidenceRoot, "state-bedrock.json")
      }
    : {}),
  ...(cockroachStore ? { store: cockroachStore } : {})
}).finally(async () => {
  await cockroachStore?.close();
});

console.log(
  `Continuum: 1 repository assessed · 1 tested fix ready · ${result.receipt.repository.classification.toLowerCase()}`
);
console.log(
  result.receipt.agent.liveModelInvocation
    ? `Adapter: bedrock_converse (${result.receipt.agent.invocations.length} live invocations)`
    : "Adapter: deterministic_fixture (no Bedrock invocation)"
);
console.log(
  persistenceAdapter === "cockroachdb"
    ? "Persistence: CockroachDB (live SQL store)"
    : "Persistence: local_json (no CockroachDB claim)"
);
console.log("Publication: local preview only (no GitHub mutation)");
console.log(`Receipt: ${result.receiptPath}`);
console.log(`PR preview: ${result.prPreviewPath}`);
