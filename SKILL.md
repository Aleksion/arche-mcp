---
name: arche
description: "Interact with the Arche/CFL compute engine via MCP tools. Use when: building financial models, reading/editing CFL docs, committing model changes, or querying the model catalog. Requires the Arche backend running locally."
homepage: https://github.com/Aleksion/arche-mcp
metadata:
  {
    "openclaw":
      {
        "emoji": "🏗️",
        "requires": { "bins": ["mcporter", "bun"] },
        "install":
          [
            {
              "id": "node",
              "kind": "node",
              "package": "mcporter",
              "bins": ["mcporter"],
              "label": "Install mcporter (npm)",
            },
          ],
      },
  }
---

# Arche CFL Compute

Interact with the Arche/CFL compute engine via MCP tools.

## When to Use

- Building or editing CFL financial models
- Committing model changes to the Arche DB
- Reading current model state for a session
- Querying the model catalog (list models, inspect fields)

## Setup (one-time)

Register the Arche MCP server with mcporter:

```bash
# Register Arche MCP with mcporter (uses stdio transport)
mcporter config add arche \
  --command "bun run /Users/thealeks/clawd-engineer/projects/arche-mcp/src/index.ts" \
  --env ARCHE_URL=http://localhost:7080

# Verify registration
mcporter list
```

Or run the setup script:

```bash
bash /Users/thealeks/clawd-engineer/projects/arche-mcp/scripts/setup.sh
```

## Backend Requirements

The Arche backend must be running at `http://localhost:7080`:

```bash
# Check if running
curl -s http://localhost:7080/sessions 2>/dev/null | jq '.ok' 2>/dev/null || echo "NOT RUNNING"

# Start it (if not running)
cd /private/tmp/cfl-main-merge/demo-collab && bun run server.ts &
sleep 3
curl -s http://localhost:7080/sessions | jq '.ok'
```

## Tools

Note: tool names contain dots, so use mcporter's function-call syntax.

### `doc.read`

Read the current CFL document for a session.

```bash
mcporter call "arche.doc.read(sessionId: \"default\")"
```

### `doc.validate`

Validate a candidate CFL document (returns hash for commit).

```bash
mcporter call "arche.doc.validate(sessionId: \"default\", content: \"| Model | ... |\")"
# Returns: { ok: true, validated_doc_hash: "abc123", changes: 3 }
```

### `doc.commit`

Apply validated changes to the Arche DB.

```bash
mcporter call "arche.doc.commit(sessionId: \"default\", validatedDocHash: \"abc123\", content: \"| Model | ... |\")"
# Returns: { ok: true, applied: true, changes: 3 }
```

### `catalog.list`

List all models in the session.

```bash
mcporter call "arche.catalog.list(sessionId: \"default\")"
```

### `catalog.get`

Get detailed model view.

```bash
mcporter call "arche.catalog.get(sessionId: \"default\")"
```

### `session.create`

Create a new session.

```bash
mcporter call "arche.session.create(sessionId: \"my-session\")"
```

### `session.list`

List all sessions.

```bash
mcporter call "arche.session.list()"
```

## Full Workflow Example

```bash
# 1. Create session
mcporter call "arche.session.create(sessionId: \"my-model\")"

# 2. Read current doc
mcporter call "arche.doc.read(sessionId: \"my-model\")"

# 3. Validate proposed changes
mcporter call "arche.doc.validate(sessionId: \"my-model\", content: \"...\")"

# 4. Commit (use hash from step 3)
mcporter call "arche.doc.commit(sessionId: \"my-model\", validatedDocHash: \"<hash>\", content: \"...\")"

# 5. Verify
mcporter call "arche.catalog.list(sessionId: \"my-model\")"
```
