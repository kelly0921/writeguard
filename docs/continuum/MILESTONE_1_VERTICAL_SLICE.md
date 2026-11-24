# Continuum deterministic vertical-slice validation

Date: 2026-07-28

## Outcome

The credential-free DirectShop slice passes:

```text
campaign
  -> deterministic repository analysis
  -> validated migration plan
  -> bounded patch in an isolated copy
  -> allowlisted typecheck/build/tests
  -> persisted READY_TO_PUBLISH result
  -> local PR preview
```

Observed result:

> 1 repository assessed · 1 tested fix ready · affected

This is not the Milestone 4 three-repository outcome.

## Files delivered

- `apps/continuum-cli`: runnable local slice.
- `packages/continuum`: contracts, state machine, analysis, deterministic
  adapter, patch constraints, redaction, verification, local persistence, and
  pipeline.
- `packages/continuum-db`: CockroachDB schema, doctor, and migration runner.
- `demo-repositories/direct-shop`: controlled PayKit v1 customer repository.
- `fixtures/continuum/paykit`: frozen v1/v2 specs, guide, and change contract.
- `tests/continuum-*`: domain, security, schema, and vertical-slice coverage.
- `scripts/check-continuum-format.mjs` and
  `scripts/lint-continuum.mjs`: scoped quality controls.

## Commands and results

- `pnpm install`: passed and refreshed workspace links/lockfile.
- `pnpm continuum:verify`: passed.
  - Formatting: 39 files passed.
  - Architectural lint: 20 TypeScript files passed.
  - Root typecheck: passed.
  - Continuum tests: 11/11 passed across 4 files.
  - Secret scan: passed.
  - Root build: passed.
  - Deterministic demo: passed.
- `pnpm test:unit`: 182/182 tests passed across 27 files.
- Follow-up on 2026-08-03: the local CockroachDB doctor and both checksum-tracked
  migrations passed; 3/3 live store integration tests passed.

The pre-change baseline had one transient WriteGuard test failure caused by a
Windows/OneDrive rename `EPERM`. The post-change full unit rerun passed.

## Evidence produced

The ignored `evidence/continuum/runtime/` tree contains:

- A reloadable `state.json` with one campaign, one unique run, and seven ordered
  append-only state events.
- A redacted `receipt.json` with an affected classification, validated fixture
  adapter identity, three modified files, three passing verification commands,
  and explicit no-cloud/no-GitHub flags.
- `patch.diff` showing the SDK upgrade, payment-intent call, and
  `requires_action` branch.
- `pr-preview.md` with customer impact, migration decisions, verification, no
  memory claim, and the human-review warning.

The integration test also reruns the same campaign/repository and proves the
local store retains one logical run and seven events.

## Remaining risks

- Local JSON remains a credential-free development fallback. The production
  store boundary now has live local CockroachDB coverage; CockroachDB Cloud is
  still untested.
- The deterministic fixture is not Bedrock.
- No embedding or vector query has run.
- No GitHub branch or PR was created.
- Only DirectShop exists; WrappedCart, ModernStore, bounded repair, recovery,
  and the provider dashboard remain later milestones.
- Command isolation is a fixed non-shell process boundary, not ECS/Fargate.

## Required user action

The local CockroachDB gate is complete. Cloud, Bedrock, GitHub, and deployment
setup remain deferred and must use accounts and credentials controlled by the
user.
