# WriteGuard agent instructions

WriteGuard is a TypeScript execution guard for consequential external writes. It is a public
beta for sandbox and external evaluation, not a production-certified product.

Read `docs/ai/workspace.md` for branch state, recorded results and how to continue, and
`CONTRIBUTING.md` for contribution boundaries.

## Commands

- Setup: `bash scripts/agent-setup.sh` (Node.js 20+, pnpm 11.9.0, frozen lockfile)
- Quick check while iterating: `bash scripts/agent-check.sh --quick`
- Full credential-free check before handing off: `bash scripts/agent-check.sh`
- Single test file: `pnpm exec vitest run --configLoader runner tests/<name>.test.ts`

On Windows without Bash, run the same `pnpm` commands the scripts list, in order.

## Rules

- `master` is the default branch. Use one writer per branch and keep pull requests small.
- `backup/*` branches are preserved history. Do not merge, rebase, reset, push to or delete them.
  Continuum source exists only on `backup/local-2026-11-23`; see `docs/ai/workspace.md`.
- Build the three `@closure/*` packages before typechecking. The scripts do this.
- Keep the package manager, lockfile and `packageManager` value unless the task is an upgrade.
- Do not add credentials. Do not run `eval:openai-live`, `demo:stripe` or package publication
  unless the task asks for it.
- Label evidence accurately: simulated, test-mode and real-provider results are different claims.
- This repository is public. Keep private business, contact and financial context out of it.
