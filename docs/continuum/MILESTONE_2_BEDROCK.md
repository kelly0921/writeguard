# Milestone 2: Bedrock adapter status

Date: 2026-08-11

## Outcome

The real Amazon Bedrock Runtime adapter and bounded repair pipeline are
implemented. The credential-free contract gate and the opt-in live acceptance
gate are complete. A live US Claude Sonnet 4.6 plan and patch passed trusted
runtime validation and the fixed DirectShop verification commands.

The retained ignored runtime receipt records only redacted invocation metadata;
it does not retain prompts, source content, raw model output, or credentials.

## Implemented boundary

- Uses the AWS SDK for JavaScript v3 Bedrock Runtime client and the model-neutral
  `Converse` operation.
- Requires `AWS_REGION` and `BEDROCK_MODEL_ID`; no model identifier is hardcoded.
- Uses Bedrock native `outputConfig.textFormat` JSON-schema structured output
  for plans, patches, and repairs.
- Binds planning output to the requested repository, provider, exact version
  transition, and supplied repository paths in the Bedrock JSON schema before
  applying the trusted runtime validator.
- Revalidates every response in trusted domain code, including exact fields,
  repository/provider/version identity, known repository paths, file count,
  patch byte size, and path safety.
- Treats repository files as untrusted prompt data and supplies only a bounded
  source context that excludes dependency/build directories and credential-like
  files.
- Records only model/Region/schema, token counts, latency, stop reason, outcome,
  and sanitized error code. Prompts, source content, raw model output, and AWS
  credentials are absent from receipts.
- Uses fixed local verification commands. Repository content cannot supply a
  command.
- Permits at most two repair attempts. Each failed verification, repair patch,
  and repeated verification has a distinct immutable checkpoint.
- Keeps the deterministic adapter as the default. A live call requires the
  explicit `CONTINUUM_AGENT_ADAPTER=bedrock` selection or live-test command.

## Credential-free verification

- Bedrock configuration rejects missing Region/model values.
- Requests include the correct structured-output schema and bounded inference
  settings.
- Valid plan, patch, and repair fixtures produce validated metadata-only
  receipts.
- Hallucinated files and malformed outputs are rejected.
- Service error messages are not surfaced or stored; safe output-failure codes
  distinguish invalid JSON, unknown paths, identity mismatch, and general
  contract violations.
- A deliberately invalid DirectShop patch fails typecheck, enters `REPAIRING`,
  applies one bounded fixture repair, reruns the fixed commands, and reaches
  `READY_TO_PUBLISH`.

These fixtures prove the adapter contract and orchestration only. They do not
prove model quality, AWS authorization, model availability, cost, latency, or a
live Bedrock invocation.

## Verification executed

- `pnpm continuum:verify`: passed formatting, architectural lint, typecheck,
  17/17 Continuum tests, secret scan, build, and the credential-free demo.
- `pnpm continuum:verify:db`: database doctor and both checksum migrations
  passed; 3/3 live CockroachDB tests passed.
- `pnpm test:unit`: 187/187 repository unit tests passed.
- `git diff --check`: passed.
- `tests/continuum-bedrock.test.ts`: 3/3 targeted Bedrock contract tests passed
  after adding the repository-bounded planning schema.
- `tests/continuum-bedrock-live.integration.test.ts`: 1/1 passed against
  `us.anthropic.claude-sonnet-4-6` in `us-east-1` on 2026-08-11.
- The live receipt records two successful, validated invocations (planning and
  patch generation), 5,417 total tokens, zero repair attempts, and a final
  `READY_TO_PUBLISH` state after DirectShop typecheck, build, and two tests.

## Live acceptance gate

Follow `EXTERNAL_SETUP.md`, then run:

```powershell
$env:RUN_CONTINUUM_BEDROCK_LIVE = "1"
$env:AWS_REGION = "<your-region>"
$env:BEDROCK_MODEL_ID = "<your-structured-output-capable-model-or-profile>"
pnpm continuum:test:bedrock:live
```

The gate passes only when a fresh live plan and patch validate, the DirectShop
typecheck/build/tests pass, and a redacted receipt with `bedrock_converse` and
`liveModelInvocation: true` is retained. A skipped test is not evidence.

The successful local receipt is generated under the ignored
`evidence/continuum/runtime/bedrock-live-smoke/` tree. It is reproducible
evidence, not a committed model transcript.

## Remaining risks

- Structured Outputs support and nonzero applied quotas remain model- and
  account-specific; a different account, model, or Region must repeat setup.
- First use of a JSON schema can take longer while Bedrock compiles and caches
  the schema grammar.
- Model behavior remains probabilistic despite structured output and bounded
  repair.
- The current source-context boundary is appropriate for the controlled
  TypeScript fixtures, not arbitrary customer repositories.
- Bedrock Guardrails, CloudWatch invocation logging policy, and AWS deployment
  are not configured yet.
- Repository-wide typecheck was not rerun after the live gate because an
  unrelated BeautyProof dependency restore timed out; the targeted Bedrock
  contract and live integration gates passed independently.

Official API verification used:

- <https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html>
- <https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html>
- <https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/bedrock-runtime/>
- <https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html>
