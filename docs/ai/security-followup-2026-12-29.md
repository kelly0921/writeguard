# Dependency and history-scan follow-up

## Plan recorded before changes

Base: `afbfc95bf2d85484eacb46bb89b94079ea1757e3` on `master`, isolated branch `fix/security-baseline-2026-12-29`. Preserve all backup branches and their contents. No live providers, package publication or production changes.

1. Capture the production audit and reproduce the existing history-scan failure without printing candidate secrets.
2. Refresh compatible dependencies with the pinned pnpm 11.9.0; update direct major versions only where the patched release requires it, adapting validated schema calls rather than weakening validation.
3. Classify the history findings against their source. If they are deliberate redaction fixtures, accept only the exact reviewed path, immutable Git blob and full token fingerprint. Continue scanning every reachable commit. Never allow a whole branch, file path or token prefix.
4. Add regression checks proving unknown values, changed blobs and copied paths still fail. Keep diagnostics redacted and backup history untouched.
5. Run frozen install, existing credential-free checks, dependency/history scans, and the PostgreSQL pilot gate via hosted CI. Merge only with reviewed, passing current-revision evidence.

## Research

- [pnpm update](https://pnpm.io/cli/update) respects existing ranges unless a new version is requested. Preserve the package-manager pin and review the lockfile.
- [Zod 4 migration](https://zod.dev/v4/changelog) documents record/schema and error-format changes. Preserve acceptance behavior and test public contracts if a major upgrade is needed.
- [Gitleaks configuration](https://github.com/gitleaks/gitleaks/blob/master/README.md) supports tightly scoped false-positive handling. This project keeps its existing scanner and uses exact reviewed fixture identity, not broad exclusions.
- [Vitest 4 migration](https://v4.vitest.dev/guide/migration) removes the affected Tinypool dependency; existing Node 24 CI supports the patched 4.1 line.

## Baseline

`pnpm audit --prod`: 43 advisory findings (2 critical, 13 high, 24 moderate, 4 low); this counts advisories rather than unique exploitable application paths.

History scan: six matches across two commits, all in the same deliberate `tests/continuum-security.test.ts` redaction fixture. Values were inspected locally and are synthetic; no live credentials were used or printed. The future exception must be bound to the exact immutable fixture blob and full value fingerprints, with no history rewrite.

## Receipt

Dependency update: retain pnpm 11.9.0; refresh compatible ranges, migrate direct schemas to Zod 4.6.7 and test tooling to Vitest 4.1.12, and override only the legacy Drizzle loader child esbuild to 0.25.12. Zod records now declare string keys explicitly; transformed boolean defaults use `prefault` to preserve pre-parse behavior. No enforcement policy or database schema changes.

Validated so far with Node 24.24.0 and pnpm 11.9.0:

- Frozen install, three package builds, root build and typecheck pass.
- 179 unit tests pass (173 existing + six exact-fixture scanner regressions).
- Generated-artifact validation, generator package verification and OpenAI/core/generator boundaries pass.
- Source secret and documentation scans pass.
- Full dependency audit, including development dependencies: zero findings (production baseline was 43).
- All-reachable-history scan passes across 20 commits, reporting six recognized matches for two exact synthetic values in one reviewed blob. No backup branch changed or history rewritten.

The local consumer evaluation is still running; this container needs its existing trusted proxy CA configured for npm because that evaluator intentionally strips most environment variables. Hosted PostgreSQL pilot and Linux/Windows evaluation checks plus current-head review remain merge gates. No real-provider or production certification claim.
