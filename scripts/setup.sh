#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(dirname "$SCRIPT_DIR")"

echo "Setting up Arche MCP skill..."

# Check mcporter
if ! which mcporter &>/dev/null; then
  echo "❌ mcporter not found. Install: npm i -g mcporter"
  exit 1
fi

# Register (idempotent — mcporter config add is safe to re-run)
mcporter config add arche \
  --command "bun run ${REPO_DIR}/src/index.ts" \
  --env ARCHE_URL=http://localhost:7080 2>/dev/null || true

# Verify
if mcporter list 2>/dev/null | grep -q "arche"; then
  echo "✅ Arche MCP registered with mcporter"
else
  echo "⚠️  Registration may have failed — run: mcporter list"
fi
