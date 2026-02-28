#!/usr/bin/env bash
set -e

BACKEND_URL="${ARCHE_URL:-http://localhost:7080}"
BACKEND_DIR="/private/tmp/cfl-main-merge/demo-collab"

echo "Checking Arche backend at ${BACKEND_URL}..."

# Check if backend is already running
if curl -s "${BACKEND_URL}/sessions" 2>/dev/null | grep -q '"ok"'; then
  echo "✅ Arche backend already running at ${BACKEND_URL}"
else
  echo "Starting Arche backend..."

  if [ ! -d "$BACKEND_DIR" ]; then
    echo "❌ Backend directory not found: ${BACKEND_DIR}"
    exit 1
  fi

  cd "$BACKEND_DIR" && bun run server.ts &
  BACKEND_PID=$!

  # Wait for backend to become ready
  for i in {1..10}; do
    sleep 1
    if curl -s "${BACKEND_URL}/sessions" 2>/dev/null | grep -q '"ok"'; then
      echo "✅ Arche backend started (PID ${BACKEND_PID})"
      break
    fi
    if [ "$i" -eq 10 ]; then
      echo "❌ Backend failed to start within 10s"
      exit 1
    fi
  done
fi
