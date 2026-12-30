# Shared agent workspace

Working notes for Claude Code and Codex. Migration date: 2026-12-29 (America/Chicago).
This file covers how to continue the work. Product documentation stays in `README.md`,
`CONTRIBUTING.md` and the rest of `docs/`.

## Migration plan (written before any other edit)

Scope: make the repository resumable by either agent without changing the product.

1. Base the change on `master` at `9b13be628244d694606ffefda0dba1b3e20157d1`, the newest WriteGuard commit.
2. Add a short root `AGENTS.md`, and a `CLAUDE.md` that only imports it. No instruction files existed at the root before.
3. Add `scripts/agent-setup.sh` and `scripts/agent-check.sh`, which only call the existing pnpm scripts in the order hosted CI uses.
4. Keep the existing package manager (`pnpm@11.9.0`), lockfile, manifests, workflows, sources and docs unchanged. Add no root runtime pin.
5. Run setup and checks without credentials, then record the results and limits here.
6. Inspect `backup/local-2026-11-23` read-only and document how to reach the Continuum source on it.

Out of scope: application fixes, dependency upgrades, package publication, live model or provider calls, and merging or rebasing the backup branch.

## Research basis

- [Claude Code best practices](https://code.claude.com/docs/en/best-practices): keep the instruction file short and give the agent a pass/fail check to run.
- [Claude Code memory](https://code.claude.com/docs/en/memory): a `CLAUDE.md` can import a shared `AGENTS.md`.
- [Developer discussion of instruction file names](https://github.com/anthropics/claude-code/issues/995): teams using several agents share one `AGENTS.md` and import it from `CLAUDE.md`.
- [pnpm install](https://pnpm.io/cli/install): `--frozen-lockfile` fails instead of updating the lockfile.

## Branches

| Branch | Commit | Contents |
| --- | --- | --- |
| `master` | `9b13be628244d694606ffefda0dba1b3e20157d1` | Default branch and public beta. Continue WriteGuard here. |
| `backup/ai-workspace-2026-12-29` | same as `master` | Copy of the default branch only. |
| `backup/local-2026-11-23` | `ac30bd8b134bd4e9611d9d38ad20d542631ea5ec` | One snapshot commit with Continuum and other local work. |

`backup/local-2026-11-23` shares history with `master`. They split at
`e50048c9bb97b3aa439cd856ed5ce0320443c43f`; the backup is 1 commit ahead and 2 behind. Four files
changed on both sides: `README.md`, `docs/DEPENDENCY_AUDIT.md`, `package.json` and `pnpm-lock.yaml`.
The snapshot predates the public-beta release and mixes several unrelated projects, so bring work
over by path on a new branch. Do not merge it.

## Recorded results

Run on 2026-12-29 (America/Chicago) on Linux with Node.js 22.24.0 and pnpm 11.9.0, without credentials.

| Command | Result |
| --- | --- |
| `bash scripts/agent-setup.sh` | Passed. Warnings about a missing `writeguard` bin are expected before the first build. |
| `bash scripts/agent-check.sh` | Passed: package builds, typecheck, 173 unit tests, generated artifacts, boundary checks, scans and `evaluate:local`. |
| `pnpm validate:pilot-ci` against a local PostgreSQL 16 | Failed at the dependency audit. Everything before it passed, including 20 integration tests. |
| Pilot steps after the audit, run one by one | Passed: setup, shadow and enforced validation, export, redaction, doctor, report and secret scan. |

Limits:

- `pnpm security:audit` reports published advisories against the locked dependencies, so the hosted
  `pilot-ready` job is expected to fail on any branch until a separate dependency update. This
  migration changes no dependency.
- `pnpm security:scan-history` fails, and so does the hosted `Repository history safety` job on any branch.
  It scans every fetched branch and matches made-up tokens in a redaction test on
  `backup/local-2026-11-23` (`tests/continuum-security.test.ts`, lines 45, 46 and 51). The history of
  `master` has no matches. Clearing it means changing the scanner or that branch, so it is left for a decision.
- `evaluate:local` needs access to the npm registry. Behind a TLS-inspecting proxy, npm also needs its
  `cafile` setting, because the evaluator passes on only a short list of environment variables.
- Not run: Windows, macOS, Docker Compose, live OpenAI, Stripe test mode and package publication.

## Continue WriteGuard

```bash
git switch master && git pull --ff-only
git switch -c <type>/<topic>
bash scripts/agent-setup.sh
bash scripts/agent-check.sh
```

The product's next step is in the "Recommended next build" section of `docs/ROADMAP.md`.

## Continue Continuum

Continuum is a separate project stored on `backup/local-2026-11-23`. It is not on `master`.

- Source: `apps/continuum-cli`, `packages/continuum`, `packages/continuum-db`, `demo-repositories/direct-shop`, `fixtures/continuum`
- Tests and tooling: `tests/continuum-*.test.ts`, `scripts/*continuum*.mjs`, `docker-compose.continuum.yml`
- Status and next steps: `docs/continuum/IMPLEMENTATION_PLAN.md`

The branch README's plain `pnpm install --frozen-lockfile` fails, because that lockfile has no entry
for `apps/learning-library`. Leaving out the two unrelated apps makes the frozen install work without
changing the lockfile. The three package builds are also required before the typecheck:

```bash
git fetch origin
git worktree add --detach ../continuum origin/backup/local-2026-11-23
cd ../continuum
git sparse-checkout set --no-cone '/*' '!/apps/learning-library/' '!/apps/mobile/'
pnpm install --frozen-lockfile
pnpm --filter @closure/writeguard build
pnpm --filter @closure/writeguard-analyzer-openai build
pnpm --filter @closure/writeguard-generator build
pnpm continuum:verify
```

Result on 2026-12-29: passed, with 17 tests and the deterministic DirectShop run. That run uses a
recorded agent, local JSON storage and a local pull request preview. CockroachDB, Bedrock, GitHub
publication and AWS were not exercised. To develop, create a new branch in that worktree first.
