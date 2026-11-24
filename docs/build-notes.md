# BeautyProof build notes

## Existing repository state

BeautyProof was added to an existing pnpm TypeScript monorepo that primarily contains unrelated WriteGuard and Continuum packages. The worktree already contained modified and untracked user work before implementation began. BeautyProof is therefore isolated in `apps/beautyproof`; unrelated application code, packages, tests, and configuration are preserved.

## Decisions

- Next.js App Router application with strict TypeScript and Tailwind CSS.
- Local repository/service boundary with deterministic demo data when Supabase is not configured.
- Live YouCam requests are server-only. A sanitized cached-real v2.1 baseline/follow-up pair powers the default demo without credentials.
- All calculations use `raw_score`; cached `ui_score` values are retained only as parser coverage and never used in evidence logic.
- `DEMO_SEED=20260804` produces 32 deterministic synthetic ProofReceipts.
- Formula, claim, consent, evidence policy, and data origin are enforced before aggregation or similarity ranking.
- Evidence quality uses five explainable 20-point dimensions. Verdict thresholds are prototype heuristics, not medical or clinical standards.

## Completed phases

- Repository and specification review.
- Foundation, domain model, product configuration, deterministic seed data, and evidence engines.
- Claim Compiler and the premium fictional product experience.
- Guided live/upload/preloaded analysis choices with explicit consent and polished failure guidance.
- Personalized ProofMap with explainable comparable-start matching and current-formula filtering.
- Formula Reset with historical evidence preserved and excluded by default.
- ProofWindow setup, quick check-in, return deadline, and labeled demo time jump.
- Cached-real follow-up, evidence-quality scoring, conservative verdict engine, and signature ProofReceipt.
- Explicit aggregate consent, visible network increment, and compact Proof Coverage view.
- Server-only YouCam v2.1 file/upload/task/poll boundary, Zod-validated internal APIs, CameraKit adapter, fixture fallback, migration, CI, README, and demo script.
- Functional scan controls wired to the server routes: the live upload and CameraKit paths invoke YouCam without silent fallback, while the reliable preloaded path remains visibly cached-real.
- Fully live Proof Loop: baseline and follow-up analyses receive stored IDs and provider task provenance; the server persists the ProofWindow and check-in, computes the receipt from both stored raw-score vectors, and validates that the receipt exists before aggregate consent.
- Restart-safe persistence iteration: async repository contract, Supabase server adapter using the current secret-key model, strict environment selection, RLS-protected seeded migration, `/api/health`, setup checker, and memory fallback for zero-credential local judging.
- Devpost requirements and judging rubric audited against the live hackathon data; submission copy, custom-question drafts, rubric evidence map, licensing, video plan, and five required screenshots prepared.
- Responsive and accessibility polish with desktop and 390×844 mobile browser inspection.

## Verification

- `npm run lint` — passed with zero warnings.
- `npm run typecheck` — passed in strict mode.
- `npm test` — 15 unit/integration tests passed, including the persisted API Proof Loop, live-credential/fallback boundary, and persistence configuration selection.
- `npm run seed` — 32 deterministic synthetic ProofReceipts generated from seed `20260804`.
- `npm run build` — passed; all required UI and API routes generated.
- `npm run test:e2e` — passed against an isolated production server; the complete nine-click stored-ID Edge path finished in 5.2 seconds.
- Manual in-app browser inspection — landing, desktop ProofReceipt, mobile landing, and mobile ProofReceipt rendered without clipping, overlap, or horizontal overflow.

## Known limitations

- Live YouCam analysis requires `YOUCAM_API_KEY` and a qualifying HD image. The complete cached-real fixture path is available without credentials.
- Supabase is optional for the prototype; demo state persists in the browser and the route-handler repository for the active server process.
- Durable Supabase behavior cannot be externally verified until `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are configured and the migration is applied. The unconfigured and partial-configuration paths are verified locally.
- CameraKit requires its licensed SDK configuration and HTTPS outside localhost; upload and preloaded paths remain available.
- The attached Word strategy file could be structurally extracted but not visually rendered in this environment because LibreOffice is not installed. No document artifact was modified or delivered.
- Production deployment is externally blocked: the workspace has no Vercel CLI, project link, or deployment credentials. Create/link a Vercel project with `apps/beautyproof` as the root, add the desired environment variables, deploy, and run the same nine-click path against the production URL.
- `npm audit --omit=dev` currently reports three high-severity transitive advisories in Next.js-bundled PostCSS and Sharp. npm proposes forcing Next 16.3.0, but the official Next.js release channel still identifies 16.2.11 as Active LTS and 16.3 as Preview, so no preview/force upgrade was applied. Recheck the official Next.js security release channel immediately before deployment.

## Demo instructions

From `apps/beautyproof`, run `npm install --workspaces=false && npm run dev`, open `http://localhost:3026/demo`, choose a scenario, and follow the single primary action. Use “Reset demo” at any time to restore the seeded state.
