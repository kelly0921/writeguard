# Continuum implementation plan

This plan is subordinate to `continuum-codex-build-brief.md`.

## Completed now

1. Freeze the PayKit v1/v2 behavior and structured change contract.
2. Add the isolated Continuum domain, local persistence, and CockroachDB schema
   boundaries.
3. Prove the DirectShop slice:
   campaign -> analysis -> plan -> patch -> typecheck/tests -> persisted result.
4. Generate a redacted receipt and local PR preview without cloud credentials.
5. Apply the schema to CockroachDB v26.2 and verify the prefixed vector index.
6. Persist campaigns, unique runs, ordered events, immutable checkpoints,
   verification receipts, leases, and publication readiness in CockroachDB.
7. Prove concurrent claiming, expired-lease recovery, and an end-to-end
   CockroachDB-backed DirectShop run.
8. Add a configurable Bedrock Runtime `Converse` adapter using native structured
   outputs, metadata-only receipts, deterministic contract fixtures, and an
   opt-in live smoke-test boundary.
9. Add a persisted, maximum-two-attempt repair loop and prove a failed
   DirectShop typecheck is repaired and reverified without unrestricted command
   execution.

## Next ordered increments

1. Complete user-owned Bedrock account/model setup, run the opt-in live gate,
   and retain its redacted passing receipt. This credentialed gate is not yet
   claimed.
2. Add Titan embeddings, provider-scoped vector retrieval, and a previously
   accepted DirectShop memory.
3. Add WrappedCart and ModernStore and expose the three outcomes through the
   provider dashboard.
4. Add a repository-allowlisted GitHub adapter and exactly two real PRs.
5. Add crash-after-tests injection, replacement-worker orchestration, and
   exactly-one-PR publication tests on top of the completed lease/checkpoint store.
6. Deploy the worker on AWS and harden the demo/reset path.

## Quality gates

Each increment must pass:

- Continuum formatting check.
- Continuum architectural lint.
- Root TypeScript typecheck.
- Relevant unit and integration tests.
- Existing secret scan.
- Root build.
- The deterministic slice when cloud credentials are not required.

Live CockroachDB, Bedrock, GitHub, and AWS deployment gates are separate,
explicitly credentialed checks. Recorded fixtures never count as live evidence.
