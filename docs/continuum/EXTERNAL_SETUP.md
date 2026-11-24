# Continuum external setup checklist

Do not put any credential in chat, a command argument, source control, or a
committed `.env` file.

## Needed for the local CockroachDB integration gate

Status: completed locally on 2026-08-03 against CockroachDB v26.2.3. Keep these
commands as the reproducible reset/setup path.

- Start Docker Desktop.
- Run `docker compose -f docker-compose.continuum.yml up -d`.
- Set only the current shell:

  ```powershell
  $env:DATABASE_URL = "postgresql://root@localhost:26257/defaultdb?sslmode=disable"
  ```

- Enable vector indexes once:

  ```powershell
  docker exec continuum-cockroach cockroach sql --insecure --execute "SET CLUSTER SETTING feature.vector_index.enabled = true"
  ```

- Run `pnpm continuum:db:doctor`, `pnpm continuum:db:migrate`, and
  `pnpm continuum:test:db`.

## Needed for CockroachDB Cloud

- Create or select a CockroachDB Cloud v26.2 cluster in an account you control.
- Install `ccloud`, run `ccloud auth login`, and confirm the intended
  organization with `ccloud auth whoami`.
- Use `ccloud cluster list` to record the cluster plan and version.
- Create a least-privilege SQL user/database for Continuum.
- Obtain the TLS-verified connection URL with
  `ccloud cluster sql --connection-url <cluster-name>`.
- Put that value in a local, ignored `.env` as `DATABASE_URL`.
- Confirm `feature.vector_index.enabled` and apply the Continuum migration.
- If Managed MCP will be demonstrated, use the Cloud Connect dialog to create a
  cluster-scoped OAuth connection to `https://cockroachlabs.cloud/mcp`. Do not
  claim the capability until a runtime receipt proves an invocation.

## Needed for Amazon Bedrock

Status: the opt-in gate passed locally on 2026-08-11 using
`us.anthropic.claude-sonnet-4-6` from `us-east-1`. Repeat these checks for any
new AWS account, Region, or model.

- Choose the AWS account and deployment Region. Confirm the AWS CLI identity
  without copying its output into chat:

  ```powershell
  aws --version
  aws sts get-caller-identity
  $env:AWS_REGION = "<your-region>"
  ```

- List text models in that Region, then check the Bedrock **Models at a glance**
  page and select a model that supports both Converse and Structured Outputs:

  ```powershell
  aws bedrock list-foundation-models `
    --region $env:AWS_REGION `
    --by-output-modality TEXT `
    --query "modelSummaries[].{name:modelName,id:modelId,provider:providerName}" `
    --output table
  $env:BEDROCK_MODEL_ID = "<selected-model-or-inference-profile-id>"
  ```

- Current AWS documentation says commercial Regions enable model access by
  default when the required IAM and Marketplace prerequisites are present.
  Third-party models can require Marketplace permissions, a valid payment
  method, and provider-specific first-use steps. Anthropic models require the
  first-time-use form. Do not accept a third-party EULA without reviewing it.
- Model/profile discovery and agreement availability do not prove that the
  account has usable inference capacity. Check the selected model's applied
  cross-Region TPM and RPM quotas in Service Quotas. A value of zero blocks
  every invocation even when model access is `AVAILABLE`:

  ```powershell
  aws service-quotas get-service-quota `
    --region $env:AWS_REGION `
    --service-code bedrock `
    --quota-code L-15B8E632 `
    --query "Quota.{Name:QuotaName,Value:Value}" `
    --output table

  aws service-quotas get-service-quota `
    --region $env:AWS_REGION `
    --service-code bedrock `
    --quota-code L-00FF3314 `
    --query "Quota.{Name:QuotaName,Value:Value}" `
    --output table
  ```

  These quota codes are specific to Claude Sonnet 4.6. Discover the matching
  codes instead of reusing them for another model. If applied values are zero,
  request activation through Service Quotas/AWS Support and wait for approval
  before running the live gate.
- Confirm `amazon.titan-embed-text-v2:0` is available, or set another tested
  embedding model and update the database dimension before inserting vectors.
- Give the runtime principal `bedrock:InvokeModel` only for the selected model
  or inference-profile resources. Add read/list or Marketplace permissions only
  to the separate setup identity if they are actually needed. Validate the
  policy with IAM Access Analyzer.
- Configure AWS credentials through the normal AWS credential chain; do not
  add access keys to repository files.
- Run the real, opt-in test. It resets only ignored Bedrock smoke evidence and
  retains the new metadata-only receipt under
  `evidence/continuum/runtime/bedrock-live-smoke/`:

  ```powershell
  $env:RUN_CONTINUUM_BEDROCK_LIVE = "1"
  pnpm continuum:test:bedrock:live
  Remove-Item Env:RUN_CONTINUUM_BEDROCK_LIVE
  ```

- To exercise the normal CLI with the live adapter, explicitly select it. Add
  `DATABASE_URL` in the same shell only if the result should also use the live
  CockroachDB store:

  ```powershell
  $env:CONTINUUM_AGENT_ADAPTER = "bedrock"
  pnpm continuum:demo
  Remove-Item Env:CONTINUUM_AGENT_ADAPTER, Env:AWS_REGION, Env:BEDROCK_MODEL_ID
  ```

Official references: [structured outputs](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html),
[Converse](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html),
[model access](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html),
and [IAM examples](https://docs.aws.amazon.com/bedrock/latest/userguide/security_iam_id-based-policy-examples.html).

## Needed for GitHub

- Create three controlled public repositories: DirectShop, WrappedCart, and
  ModernStore.
- Push only the corresponding sanitized demo fixtures.
- Register a GitHub App with repository-scoped installation.
- Grant minimum required permissions: Contents read/write and Pull requests
  read/write. Add Checks/Actions read only if verification later uses them.
- Install the app only on the three controlled repositories.
- Put the app ID, installation ID, and private key in ignored local/runtime
  secrets.
- Set `GITHUB_ALLOWED_REPOSITORIES` to the exact `owner/name` allowlist.
- For a temporary demo-token adapter, use a fine-grained token limited to the
  same repositories; do not use a classic broad token.

## Needed for AWS deployment

- Select the AWS service used for the public dashboard and worker. The preferred
  worker path is ECS/Fargate.
- Create a task role with only Bedrock, log, and scoped secret permissions.
- Store runtime credentials in AWS Secrets Manager or an equivalent managed
  secret store.
- Configure an ephemeral workspace and one-job-at-a-time worker concurrency.
- Record the real service, Region, task definition, and deployment URL in the
  submission evidence.

## Submission accounts and media

- Make the source repository public only after the public-cleanup and secret
  gates pass.
- Create the Devpost submission in the user's account.
- Record and publish a demonstration video under three minutes.
- Clearly label local adapters, recorded fixtures, and any feature that was not
  exercised live.
