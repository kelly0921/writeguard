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
- [Developer discussion of large instruction files](https://github.com/anthropics/claude-code/issues/995): keep detail in linked documents.
- [pnpm install](https://pnpm.io/cli/install): `--frozen-lockfile` fails instead of updating the lockfile.
