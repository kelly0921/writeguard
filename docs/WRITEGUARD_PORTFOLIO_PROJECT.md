# WriteGuard Project Portfolio Intake

Updated: August 27, 2026

Use this file as the source handoff for the WriteGuard entry in Kelly's portfolio. The language intentionally distinguishes simulated evidence, packaged-consumer validation, and real-provider validation. WriteGuard is an OpenAI Build Week MVP; it is not production-certified.

## 1. Project Name

**WriteGuard**

Public descriptor: **Execution safety for consequential AI actions**

## 2. One-Line Summary

WriteGuard is a TypeScript developer-infrastructure layer that helps agent teams turn consequential MCP tools into explicitly approved, deterministically generated, and independently verified integrations.

## 3. Problem

The next step for AI is not only getting agents to reason. It is trusting them to act.

Consider a refund: the payment provider succeeds, but its response is lost. The agent sees a timeout, retries, and refunds the customer again. The model may have reasoned correctly both times; the failure happened after the decision, at the boundary between a probabilistic agent and an external system with an uncertain outcome.

Permission checks can decide whether an agent should act. They cannot tell the application whether a timed-out action already happened. As agents gain access to payments, communications, orders, infrastructure, and systems of record, that missing execution knowledge can turn one intended action into multiple real-world effects.

WriteGuard supplies that missing execution memory. It binds attempts to a durable business operation, preserves uncertain outcomes, and requires reconciliation before another consequential attempt where the approved provider strategy supports it.

## 4. Target Users

- Developers building AI agents and MCP tools that can change external systems
- Backend and platform engineers integrating provider APIs
- Reliability and infrastructure teams responsible for retries, recovery, and auditability
- Teams evaluating whether an agent can safely progress from recommendations to consequential actions

## 5. My Role

I served as the **founder, product architect, and founding engineer**.

I:

- defined the product thesis around transaction uncertainty and stable business-operation identity;
- designed the separation between GPT-5.6 recommendations, developer approval, deterministic generation, verification, and runtime enforcement;
- made the product and security decisions governing safe defaults, provider boundaries, redaction, and evidence claims;
- directed the architecture, implementation sequence, validation strategy, external-consumer pilots, and Build Week submission;
- used Codex as an engineering and validation collaborator to implement, test, document, and debug the system across bounded iterations;
- reviewed the generated work, approved product policies, and retained responsibility for architecture and final decisions.

## 6. Core Features

### Design-time analysis

- Normalizes MCP-style tools into deterministic, runtime-validated contracts.
- Uses optional GPT-5.6 structured analysis to recommend consequential-write classification, candidate identity fields, reconciliation constraints, sensitive fields, and failure scenarios.
- Keeps every model result recommendation-only; the model cannot approve its own output.

### Explicit policy approval

- Separates review from approval.
- Binds the approved operation identity, redaction fields, reconciliation strategy, and supported failure behavior to validated source artifacts.
- Prevents generation when required information remains unresolved or the review is unapproved.

### Deterministic generation

- Generates typed wrappers, provider boundaries, manifests, content digests, and failure tests.
- Makes zero OpenAI calls during standard generation.
- Uses only public WriteGuard package surfaces in generated integrations.

### Independent verification

- Verifies artifact inventory, digests, provenance bindings, supported contract versions, imports, compilation, and provider-boundary completeness.
- Performs static verification by default without executing generated JavaScript.
- Requires explicit opt-in before running controlled generated failure tests.
- Produces machine-readable receipts that distinguish `passed`, `failed`, `passed_with_limitations`, and `not_run` evidence.

### Durable execution coordination

- Gives retries and concurrent calls a stable business-operation identity instead of relying on transient agent call IDs.
- Persists explicit `UNKNOWN` outcomes when a provider may have acted but the response is uncertain.
- Reconciles before retrying where the approved provider strategy supports reconciliation.
- Verifies postconditions and records redacted, reviewable evidence.

### Credential-free evaluation

- Demonstrates unsafe retry creating two simulated effects while guarded execution creates one simulated effect under the documented assumptions.
- Includes separate simulated refund and email-delivery pilots to show that the architecture is not payment-specific.
- Runs from packed public packages without an OpenAI key, provider key, PostgreSQL, or Docker.

## 7. Technical Details

### Stack

- TypeScript and Node.js
- PostgreSQL for durable runtime state
- OpenAI Responses API with GPT-5.6 for optional design-time analysis
- MCP TypeScript SDK
- Zod runtime validation
- Vitest
- pnpm workspaces and packed-package consumer validation
- GitHub Actions on Windows and Ubuntu

### Package architecture

- `@closure/writeguard`: execution coordination, PostgreSQL storage, explicit uncertainty, reconciliation, verification, receipts, shared contracts, CLI, and public adapter testing
- `@closure/writeguard-analyzer-openai`: optional Node-only GPT-5.6 analyzer
- `@closure/writeguard-generator`: deterministic integration generation, manifest verification, controlled compilation and test execution, and verification receipts

### Product flow

`Tool -> Analyze -> Review -> Approve -> Generate -> Verify -> Integrate`

The probabilistic model is isolated to recommendation-only design-time analysis. Trusted deterministic code owns approval validation, artifact generation, verification, and runtime enforcement. Generated runtime code has no OpenAI dependency.

### Runtime model

1. Bind repeated calls to one logical business operation.
2. Coordinate concurrent attempts through durable state.
3. Preserve uncertainty instead of treating a timeout as failure.
4. Reconcile with the provider before another consequential attempt when supported.
5. Verify the result and close the operation with redacted evidence or escalation.

WriteGuard complements provider-native idempotency. Provider keys are useful only when the application chooses and durably reuses the correct logical identity; WriteGuard coordinates that identity and recovery across agent retries, crashes, and provider uncertainty.

### Before and during Build Week

WriteGuard entered Build Week with a TypeScript SDK foundation for guarded execution, durable redacted tracing, PostgreSQL storage, MCP integration, reconciliation, concurrency and crash recovery, shadow mode, adapter conformance, a fake provider, a Stripe test-mode adapter path, and 46 repository tests.

During Build Week, I turned that runtime foundation into a complete developer product: deterministic MCP normalization, optional GPT-5.6 analysis, explicit review and approval, typed generation, independent verification, packed refund and email pilots, a credential-free evaluation, CI receipt policy, and judge-facing documentation. The repository's `BUILD_WEEK.md`, validation reports, commits, and annotated tags preserve that distinction.

### Verified development evidence

- 172 unit tests across 24 files
- 20 PostgreSQL, MCP, and concurrency integration tests
- 5 generated failure scenarios
- 6 public adapter-conformance scenarios
- 6 packed-pilot-specific tests
- Separate simulated refund and email pilots
- Sanitized GPT-5.6 live analyzer evaluation: 9 of 9 cases passed
- Credential-free evaluation workflow passed on Windows and Ubuntu at private commit `e50048c9bb97b3aa439cd856ed5ce0320443c43f`
- Packed public packages used with no workspace aliases or private imports
- Generation, verification, adapter conformance, and guarded runtime enforcement make zero OpenAI calls
- Secret scanning passed

### How GPT-5.6 was used

GPT-5.6 interprets semantic risks that cannot be inferred safely from a tool schema alone. Through the OpenAI Responses API and strict structured output, it recommends likely consequential effects, operation-identity candidates, retry and timeout risks, reconciliation constraints, sensitive fields, failure scenarios, confidence, and missing information. The live analyzer gate passed 9 of 9 sanitized cases, including ambiguity, missing identity, unsupported reconciliation, sensitive fields, read-only tools, and prompt-injection-shaped metadata. The canonical evaluator uses a validated recorded fixture, labels it as recorded, and makes no live model call.

### How Codex was used

Codex served as an engineering and validation collaborator across the Build Week iterations. It helped audit the architecture; implement versioned analysis, approval, generation, verification, adapter-conformance, and CI-policy contracts; build CLI workflows; add tests and documentation; diagnose concurrency, packaging, Windows, and Linux issues; and exercise clean packed-package consumers. Codex accelerated implementation and validation, while product judgment, developer approval, architecture, evidence claims, and final decisions remained human responsibilities.

## 8. Product Thinking

### Focus on execution uncertainty

WriteGuard does not try to become a general agent framework or another permission layer. It focuses on the moment after an agent decides to act, when external-system uncertainty can turn one intent into repeated effects.

### Separate recommendation from authority

GPT-5.6 can help a developer understand an unfamiliar tool, but its output should not silently become executable policy. The developer explicitly approves the business identity, reconciliation strategy, redaction fields, and supported failures before deterministic code can generate the integration.

### Use business identity, not call identity

A regenerated tool-call ID does not represent the customer's intended operation. Stable, application-defined identity lets retries, restarts, and concurrent workers coordinate around the same refund, message, order, deployment, or account change.

### Design evidence for trust

Static verification executes no generated JavaScript. Opt-in tests use fixed arguments, bounded output, and a timeout, but the child process is not described as a security sandbox. Digests establish integrity and binding rather than authorship; compilation establishes public API compatibility rather than provider correctness; simulations establish only the behavior exercised under their declared assumptions.

### Keep provider semantics explicit

Generated scaffolding does not guess whether a provider can reconcile an uncertain action. Unsupported behavior remains visible, and real-provider status stays `not_run` until a provider-specific conformance test actually runs.

### Apply the layer to agentic commerce

Commerce is a concrete application of this boundary. Scoped payment credentials, provider idempotency, and payment processing solve authorization and provider-level concerns; WriteGuard addresses the cross-system operation that may span a support ticket, approval, idempotency key, refund or purchase, webhook events, and customer notification. If execution becomes uncertain, those identifiers must be reconciled before another consequential attempt.

The planned commerce work is a guarded Stripe MCP refund pilot and a Link CLI test-mode purchase pilot. Both remain future integrations, not evidence from the current Build Week evaluation.

### Sequence the product deliberately

A dashboard, hosted control plane, billing, and team workflows were deferred until the integration workflow is tested with external developers. The long-term opportunity is for WriteGuard to become the provider-agnostic execution-safety layer beneath agent platforms: the point where agent intent becomes a durable, reviewable, and verifiable real-world operation.

## 9. Current Status

**OpenAI Build Week MVP; private repository; external validation is the next milestone.**

The credential-free judge workflow currently passes on Windows and Ubuntu. From a prepared checkout, the supported commands are:

```powershell
pnpm install --frozen-lockfile
pnpm evaluate:local
```

The command completes the full packaged journey without an API key, Stripe credential, PostgreSQL database, authentication, or workspace-only dependency. The canonical run makes no live OpenAI, Stripe, or other-provider request. The latest local artifact records 71.481 seconds of automated execution, including 19.438 seconds for installation; that is command time, not new-developer onboarding time.

On August 27, 2026, the previously documented `@hono/node-server` advisory was remediated together with newly disclosed advisories in the MCP dependency path by advancing the affected transitive packages to their patched versions. A clean WriteGuard checkpoint accepted the frozen lockfile, passed all 172 unit tests, completed an MCP client/server round-trip, and passed the credential-free packaged evaluator in 42.7 seconds. That timing is automated command execution, not new-developer onboarding time.

Real Stripe, email, and other provider semantics remain unverified in the canonical evaluation. The required pilots are deterministic simulations and are labeled as such.

Next, the project should validate onboarding with unaffiliated agent and backend developers and run provider-specific test-mode conformance with freshly supplied credentials. Broader schema support or a Studio should follow observed developer demand rather than precede it.

## 10. What I Learned

The hardest design decision was deciding where AI should stop. Allowing a model recommendation to become trusted runtime policy would have made the demo simpler, but weakened the safety boundary. Treating schemas and model output as untrusted design-time inputs led to a stronger sequence: validate, bind provenance, review, approve, generate deterministically, and verify independently.

The second challenge was communicating evidence honestly. A reassuring green check can hide important differences between compilation, simulated behavior, provider correctness, and production readiness. WriteGuard's receipts preserve those distinctions.

The broader lessons were:

- Agent reliability is an execution-semantics problem as well as a model-reasoning problem.
- Provider idempotency works only when the application chooses and durably reuses the correct logical operation identity.
- GPT-5.6 is most useful here as a design-time analyst; authority should remain explicit and deterministic.
- Cross-platform, packed-package, and clean-consumer validation reveal integration problems that workspace-only tests miss.
- External developer feedback is now more valuable than speculative platform expansion.

## 11. Portfolio-Friendly Case Study

### Overview

WriteGuard is a TypeScript execution-safety layer for consequential actions performed by AI agents. It gives applications the execution memory needed to carry one intent across retries, concurrency, crashes, and uncertain provider outcomes.

### Problem

An agent may issue a refund, lose the provider response, and retry even though the first refund succeeded. Permission systems can answer whether the action was allowed; they cannot answer whether the timed-out action already happened. That gap grows more consequential as agents gain access to payments, communications, orders, infrastructure, and systems of record.

### Approach

I designed WriteGuard around a clear handoff from probabilistic reasoning to deterministic execution. GPT-5.6 analyzes tool semantics; a developer approves the identity and safeguards; trusted code generates and verifies the integration; durable runtime state coordinates the provider call. Unsupported provider behavior remains explicit rather than being invented by the model or generator.

The result is a complete journey:

`Tool -> Analyze -> Review -> Approve -> Generate -> Verify -> Integrate`

### My Role

As founder, product architect, and founding engineer, I defined the execution-safety thesis, product boundaries, contracts, validation plan, and evidence standards. I used Codex to accelerate implementation and testing across bounded Build Week iterations while retaining responsibility for architecture, approval, product judgment, and final claims.

### Technical Highlights

- Recommendation-only GPT-5.6 structured analysis followed by explicit digest-bound developer approval
- Deterministic typed integration generation and safe-by-default independent verification
- PostgreSQL-backed durable operation state with explicit `UNKNOWN`, reconciliation, and redacted receipts
- Packed simulated refund and email pilots proving the public-package integration path
- Windows and Ubuntu credential-free evaluation backed by 192 repository tests plus generated, adapter-conformance, and pilot scenarios

### Current Status

WriteGuard is a working Build Week MVP in a private repository. The packaged, credential-free simulated journey is validated on Windows and Ubuntu, and the previously documented MCP dependency advisory has been remediated and revalidated. The project is not production-certified: external onboarding remains unmeasured and real-provider conformance is `not_run` in the canonical evaluation.

### What I Learned

The hardest part of agent reliability is often preserving the meaning and outcome of a correct decision across uncertain external systems. AI is valuable for semantic interpretation, but trust comes from the surrounding system's ability to preserve intent, explain its evidence, and continue conservatively when the result is unknown.

## 12. Short Card Copy

**Title:** WriteGuard

**Description:** A TypeScript execution-safety layer that helps developers analyze, approve, generate, verify, and coordinate consequential AI-agent actions across retries and uncertain provider outcomes.

**Tags:**

- AI Infrastructure
- TypeScript
- GPT-5.6
- MCP
- PostgreSQL

**Best CTA label:** `View Case Study`

Optional secondary CTA: `Watch Demo`

Optional evaluation CTA: `Evaluate WriteGuard`

Evaluation link: `mailto:kellychenmeiyi@gmail.com?subject=WriteGuard%20external%20evaluation`

## 13. Visual Assets

### Logo or icon direction

Use the existing WriteGuard mark: a precise, technical shield or guarded-transaction motif with dark developer-tool styling and restrained electric-blue or violet accents. It should feel like infrastructure and verification, not consumer security software.

### Recommended portfolio visuals

1. **Project thumbnail and hero:** `docs/media/writeguard-thumbnail.png`  
   Use as a 3:2 project-card image and wide case-study opener.

2. **Core problem and outcome:** `docs/media/unsafe-vs-guarded.png`  
   Show the contrast between two effects from unsafe simulated retry and one effect from guarded simulated execution. Keep the simulation label visible.

3. **Product and trust journey:** `docs/media/product-journey.png` and `docs/media/verification-receipt.png`  
   Present the lifecycle and the receipt limitations together on the full case-study page.

### Demo

- Local source: `docs/media/writeguard-terminal-demo.mp4`
- Phone-viewable copy: `https://drive.google.com/file/d/1872qjbUBbyZ1tifOpQ0uvWiPesabtdjU/view?usp=drivesdk`

The demo should be embedded or linked as a terminal-led product walkthrough with captions and founder voiceover.

### Preferred display format

- Project card: 3:2 image
- Case-study hero: wide developer-tool visual
- Technical story: full-width product diagrams
- Proof: terminal demo plus verification-receipt detail

### Asset gaps

- Copy the selected assets into the portfolio repository so the portfolio does not depend on Closure-local paths.
- Create accessible alt text for each published image.
- Confirm whether the Google Drive video should remain the public demo destination or be moved to a more permanent portfolio-friendly host.
- Re-capture the updated dependency and evaluator evidence if a current validation screenshot will be shown.

## 14. Missing Information

The following items are still missing or intentionally unverified:

- A completed evaluation by an unaffiliated external developer
- External-developer onboarding time; automated runtime is not customer onboarding time
- Current real-provider conformance evidence for Stripe, email, or another provider
- Results from the planned Stripe MCP refund, Link CLI purchase, and Agentic Commerce Protocol conformance work
- A final decision on whether the public card should prioritize the case study, demo, or evaluator recruitment
- A durable public demo-video destination, if Google Drive is not the final host
- Any official Build Week placement, award, or judge feedback; none should be implied without confirmation
- A public repository or package-publication link; the repository and packages remain private/unpublished

None of these gaps prevents publishing an accurately scoped Build Week MVP case study. They should remain visible in the status and should not be converted into stronger claims.
