# Continuum CockroachDB operational validation

Date: 2026-08-03

## Outcome

The operational store and deterministic DirectShop pipeline now run against a
live local CockroachDB v26.2.3 node.

Verified behavior:

- The vector-index cluster capability is enabled.
- `continuum_migration_memories_embedding_idx` exists with the prefix
  `provider_id, language` followed by the 1,024-dimension embedding.
- Schema migrations `0000_continuum` and `0001_operational_store` are applied
  with checksums.
- Concurrent creation returns one logical run per campaign/repository.
- State changes lock the run, enforce the domain transition graph, and append
  ordered per-run events.
- Checkpoint writes are idempotent for identical payloads and reject conflicting
  rewrites.
- Verification commands are persisted as redacted test-result rows and as a
  recovery checkpoint.
- Two concurrent workers produce one lease owner and one busy decision.
- An expired lease is reclaimed by a replacement worker and increments the run
  attempt number.
- The full deterministic DirectShop patch passes typecheck/build/tests, reaches
  `READY_TO_PUBLISH`, releases its lease, and reloads from CockroachDB.
- Repeating the completed run creates no duplicate logical run or events.

## Commands and results

- `pnpm continuum:db:migrate`: passed; applied `0001_operational_store` after
  confirming `0000_continuum` was already applied.
- `pnpm continuum:verify:db`: database doctor and both checksum migrations
  passed; 3/3 live integration tests passed.
- `pnpm continuum:demo` with `DATABASE_URL`: passed and emitted a receipt whose
  persistence adapter is `cockroachdb`.
- `pnpm continuum:verify`: passed through the credential-free local fallback;
  formatting, architectural lint, typecheck, 12/12 tests, secret scan, build,
  and the deterministic demo all passed.
- `pnpm test:unit`: 183/183 repository unit tests passed.
- `git diff --check`: passed.

The first live lease test exposed CockroachDB parameter inference treating the
TTL parameter as an interval. The store now casts the parameter to `INT8`
before multiplying by a millisecond interval; the complete live suite passes.

## Evidence

Runtime evidence is ignored under:

```text
evidence/continuum/runtime/cockroachdb/
  3db68602-d01d-57a3-a6de-6297475ea2b2/
    389f5c91-29c9-5a21-a5ef-94318bd32053/
      receipt.json
      patch.diff
      pr-preview.md
```

The receipt explicitly records:

- `adapter: cockroachdb`
- `reloadedAfterWrite: true`
- `cockroachDbUsed: true`
- `githubMutationPerformed: false`
- `liveModelInvocation: false`

## Remaining risks

- This validates local CockroachDB, not CockroachDB Cloud networking, TLS, or
  service-account access.
- Semantic memory has a real vector index but no embedding has been inserted or
  retrieved yet.
- The worker lease/checkpoint primitives are complete, but the explicit
  crash-after-tests injection and replacement-worker publication path remain.
- Bedrock, GitHub publication, ECS/Fargate, and the dashboard are not yet live.
