#!/usr/bin/env bash
# Credential-free setup for agent sessions. Installs exactly what the lockfile records.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

command -v node >/dev/null || { echo "Node.js 20 or newer is required." >&2; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' \
  || { echo "Node.js 20 or newer is required; found $(node --version)." >&2; exit 1; }
command -v pnpm >/dev/null \
  || { echo "pnpm is required; see packageManager in package.json for the version." >&2; exit 1; }

echo "node $(node --version), pnpm $(pnpm --version)"
pnpm install --frozen-lockfile
