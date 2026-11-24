# Continuum Milestone 0: assessment and design freeze

Status: complete on 2026-07-28.

## Repository assessment

The repository is an existing TypeScript/pnpm monorepo for WriteGuard. It has a
coherent root TypeScript and Vitest setup, PostgreSQL support through `pg`, and
an existing secret scanner. Continuum is a different product and does not reuse
WriteGuard's private reliability implementation.

No `AGENTS.md` or instruction files exist under `.agents` or `.codex`.

The pre-existing working tree contained these unrelated untracked files, which
remain untouched:

- `docs/WRITEGUARD_PORTFOLIO_PROJECT.md`
- `docs/media/writeguard-demo.mp4`
- `docs/media/writeguard-terminal-demo.mp4`
- `docs/video-demo/`

Baseline results before Continuum edits:

- `pnpm typecheck`: passed.
- `pnpm test:unit`: 171 passed and 1 failed. The existing failure was an
  intermittent Windows/OneDrive `EPERM` while WriteGuard renamed a staged test
  directory; it is unrelated to Continuum.
- Docker CLI is installed, but Docker Desktop was not running.

## Frozen architecture

Continuum is isolated behind new `@continuum/*` packages and an
`apps/continuum-cli` entrypoint. The first slice is deliberately CLI-first:

```text
PayKit campaign fixture
        |
deterministic source analysis
        |
validated local agent fixture
        |
bounded whole-file edits in a temporary copy
        |
allowlisted typecheck and tests
        |
persisted local state + redacted evidence + PR preview
```

The local JSON store is a development adapter only. It proves orchestration and
reloadable persistence without credentials; it is not presented as
CockroachDB. The production system of record is CockroachDB through `pg`, with
the schema in `packages/continuum-db`.

Major boundaries:

- `packages/continuum`: domain state machine, deterministic analysis, validated
  agent contract, patch constraints, allowlisted verification, local store,
  and orchestration.
- `packages/continuum-db`: CockroachDB migration and database doctor.
- `apps/continuum-cli`: local PayKit slice and evidence output.
- `fixtures/continuum/paykit`: frozen specifications, guide, and change
  contract.
- `demo-repositories/direct-shop`: controlled customer fixture.

## Current vendor API decisions

### CockroachDB

- Target CockroachDB v26.2; the local image is pinned to `v26.2.3`.
- Connect with `node-postgres` over the PostgreSQL wire protocol and a
  `postgresql://...?...sslmode=verify-full` Cloud connection string.
- Semantic memory uses `VECTOR(1024)`.
- The vector index uses `provider_id` and `language` prefix columns and
  `vector_cosine_ops`, so tenant and language filters participate in index
  selection.
- Enable `feature.vector_index.enabled` before applying the vector-index
  migration.
- Use `ccloud auth login`, `ccloud cluster list`, and
  `ccloud cluster sql --connection-url <cluster>` for reproducible validation.
- CockroachDB Cloud Managed MCP is viable over the HTTP endpoint
  `https://cockroachlabs.cloud/mcp`, with OAuth preferred and optional
  cluster scoping. It remains an unclaimed later integration until the running
  Continuum agent actually invokes it.

Official sources:

- [CockroachDB v26.2.3 release and image](https://www.cockroachlabs.com/docs/releases/v26.2)
- [CockroachDB vector indexes](https://www.cockroachlabs.com/docs/v26.2/vector-indexes)
- [CockroachDB connection strings and drivers](https://www.cockroachlabs.com/docs/v26.2/connect-to-the-database)
- [`ccloud` command reference](https://www.cockroachlabs.com/docs/cockroachcloud/ccloud-reference)
- [CockroachDB Cloud Managed MCP setup](https://www.cockroachlabs.com/docs/cockroachcloud/connect-to-the-cockroachdb-cloud-mcp-server)

### Amazon Bedrock

- Planning and patch generation will use
  `@aws-sdk/client-bedrock-runtime` and `ConverseCommand`.
- `BEDROCK_MODEL_ID` is required configuration, not a hardcoded model.
- Prefer Bedrock JSON-schema structured output through `outputConfig`, then
  validate the response again in trusted domain code.
- Discover and confirm model availability in the selected AWS Region at setup
  time. A model ID or inference-profile ARN can be passed as `modelId`.
- Embeddings use `InvokeModel` with configurable
  `BEDROCK_EMBEDDING_MODEL_ID`; the tested design default is
  `amazon.titan-embed-text-v2:0` at 1,024 dimensions.

Official sources:

- [Bedrock structured output](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html)
- [Bedrock JavaScript v3 runtime examples](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_bedrock-runtime_code_examples.html)
- [Bedrock model discovery](https://docs.aws.amazon.com/bedrock/latest/userguide/models-get-info.html)
- [Titan Text Embeddings V2](https://docs.aws.amazon.com/bedrock/latest/userguide/titan-embedding-models.html)

## Design-freeze decisions

- TypeScript/Node only.
- Provider-scoped CockroachDB is the future system of record.
- Models never replace exact search, AST/package inspection, path validation,
  command allowlisting, or state-transition enforcement.
- All model-like outputs cross a runtime validator.
- The deterministic adapter is visibly labeled and makes no network call.
- Repository commands are fixed `spawn` calls with `shell: false`; package
  scripts are not executed.
- No real branch, PR, cloud resource, or model invocation occurs in the first
  slice.
- A human must review and merge every later PR.

No major architecture dependency is unresolved. Credentials and cloud resources
are integration gates, not design blockers.
