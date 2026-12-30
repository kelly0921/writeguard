#!/usr/bin/env bash
# Credential-free checks, in the order .github/workflows/evaluation.yml runs them.
# --quick stops after the unit tests. The PostgreSQL pilot gate is not included.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

quick=false
case "${1:-}" in
  "") ;;
  --quick) quick=true ;;
  *) echo "usage: scripts/agent-check.sh [--quick]" >&2; exit 2 ;;
esac

# Never let a developer's own keys or databases reach these checks.
unset OPENAI_API_KEY STRIPE_SECRET_KEY DATABASE_URL TEST_DATABASE_URL PILOT_DATABASE_URL

step() { echo; echo "==> $*"; "$@"; }

step pnpm --filter @closure/writeguard build
step pnpm --filter @closure/writeguard-analyzer-openai build
step pnpm --filter @closure/writeguard-generator build
step pnpm typecheck
step pnpm build
step pnpm test:unit
if "$quick"; then echo; echo "Quick checks passed."; exit 0; fi

step pnpm validate:generated-artifacts
step pnpm package:verify-generator
step pnpm verify:core-openai-boundary
step pnpm verify:generator-boundary
step pnpm security:scan
step pnpm docs:scan

# evaluate:local installs packages with a reduced environment, so a CA bundle supplied only
# through NODE_EXTRA_CA_CERTS does not reach npm and the install retries until it times out.
if [[ -n "${NODE_EXTRA_CA_CERTS:-}" && "$(npm config get cafile)" == "null" ]]; then
  echo "Note: if evaluate:local times out in npm, run this once and retry:" >&2
  echo "  npm config set cafile \"\$NODE_EXTRA_CA_CERTS\"" >&2
fi
step pnpm evaluate:local

echo
echo "All credential-free checks passed."
