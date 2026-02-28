# TASK: Build Arche MCP Server (Phase 1)

**Linear**: PREC-3176
**Linear URL**: https://linear.app/precurion/issue/PREC-3176/arche-mcp-server-openclaw-skill-agent-native-interface-to-cfl-compute
**Discord Thread**: channel:1476041589628338336 / message 1477178793171882078

---

## What You're Building

An MCP (Model Context Protocol) server that exposes the Arche/CFL compute engine as agent-callable tools. This is a **stdio** MCP server written in Bun/TypeScript. It wraps the existing CFL demo-collab HTTP API.

The CFL demo server runs at `http://localhost:7080` (or configurable via env).

---

## Phase 1 Scope

Build and test the core MCP server. Phase 2 (OpenClaw skill packaging) comes after.

### Deliverables

1. **`arche-mcp/` package** — Bun/TS stdio MCP server
2. **8 tools** working and tested against the local CFL server
3. **README** with usage instructions

---

## Directory Structure to Create

```
~/clawd-engineer/projects/arche-mcp/
  package.json
  tsconfig.json
  README.md
  src/
    index.ts          # Main stdio MCP server entry point
    client.ts         # HTTP client for Arche backend
    config.ts         # Config (ARCHE_URL, ARCHE_MODE, ARCHE_API_KEY)
    tools/
      doc.ts          # doc.read, doc.edit, doc.dry_run, doc.commit
      catalog.ts      # catalog.list, catalog.get
      session.ts      # session.create, session.list
  tests/
    integration.test.ts   # Integration tests against local CFL server
```

---

## Tools to Implement

Use `@modelcontextprotocol/sdk` for the MCP server.

### `doc.read`
- **Input**: `{ sessionId: string }`
- **Calls**: `GET http://localhost:7080/sessions/:sessionId/doc`
- **Returns**: current doc content as markdown text

### `doc.validate` (formerly doc.edit + doc.dry_run combined)
- **Input**: `{ sessionId: string, content: string }`
- **Calls**: `POST http://localhost:7080/sessions/:sessionId/doc/validate` with `{ candidate: content }`
- **Returns**: `{ ok: boolean, validated_doc_hash: string, changes: number, errors: string[] }`
- This is the "stage + validate" step — use the returned hash to commit

### `doc.commit`
- **Input**: `{ sessionId: string, validatedDocHash: string, content: string }`
- **Calls**: `POST http://localhost:7080/sessions/:sessionId/doc/apply` with `{ validated_doc_hash: validatedDocHash, candidate: content }`
- **Returns**: `{ ok: true, applied: boolean, changes: number }`
- NOTE: Rust binary handles semantic diff/apply. Must pass the hash returned by doc.validate.

### `catalog.list`
- **Input**: `{ sessionId: string }`
- **Calls**: `GET http://localhost:7080/sessions/:sessionId/snapshot`
- **Returns**: parse the snapshot response to extract model/instance summary
- (No dedicated catalog endpoint exists yet — snapshot is the closest read)

### `catalog.get`
- **Input**: `{ sessionId: string }`
- **Calls**: `GET http://localhost:7080/sessions/:sessionId/doc`
- **Returns**: full doc content (parsed as structured summary)
- (No per-model endpoint — return the full doc for now)

### `session.create`
- **Input**: `{ sessionId?: string }` (defaults to uuid if not provided)
- **Calls**: `POST http://localhost:7080/sessions` with `{ id: sessionId }`
- **Returns**: `{ sessionId: string, created: true }`

### `session.list`
- **Input**: `{}`
- **Calls**: `GET http://localhost:7080/sessions`
- **Returns**: array of session objects

---

## Config

Read from environment variables:
```
ARCHE_MODE=local|managed          (default: local)
ARCHE_URL=http://localhost:7080   (default for local mode)
ARCHE_API_KEY=                    (required for managed mode)
```

---

## The CFL Backend

The existing HTTP server lives at `/private/tmp/cfl-main-merge/demo-collab/server.ts`.

**IMPORTANT**: Before testing, check if it's running:
```bash
curl -s http://localhost:7080/sessions 2>/dev/null | head -20
```

If not running:
```bash
cd /private/tmp/cfl-main-merge && cargo build --release --bin cfl-server 2>&1 | tail -5
cd /private/tmp/cfl-main-merge/demo-collab && bun run server.ts &
sleep 3 && curl -s http://localhost:7080/sessions
```

**Check the actual routes** by reading `server.ts` to get the exact API surface:
```bash
grep -n "app\.\(get\|post\|put\|delete\)" /private/tmp/cfl-main-merge/demo-collab/server.ts | head -40
```

Adapt tool implementations to match actual routes if they differ from what's listed above.

---

## Implementation Notes

1. `@modelcontextprotocol/sdk` is **already installed** — `node_modules/` exists, do NOT run `bun install`
2. Use Bun for runtime — NOT Node
3. All tool errors must be returned as MCP tool errors (not exceptions)
4. The `doc.validate → doc.commit` flow is the critical path (2 steps: validate first, commit with the hash)
5. Keep client.ts thin — just HTTP calls, no business logic
6. `catalog.list` and `catalog.get` use `snapshot` and `doc` endpoints respectively — no dedicated catalog routes exist yet
7. Do NOT try to install any packages — everything needed is in node_modules already

---

## Testing

Write integration tests in `tests/integration.test.ts`:

```typescript
// Test the full docflow:
// 1. session.create("test-mcp-session")
// 2. doc.validate(content with a simple model) → get validated_doc_hash
// 3. doc.commit(sessionId, validated_doc_hash, content) → verify applied: true
// 4. doc.read() → verify content matches what was committed
// 5. catalog.list() → verify snapshot contains session data
```

Run with: `bun test`

---

## Acceptance Criteria

1. `bun src/index.ts` starts a stdio MCP server without errors
2. All 8 tools are registered and callable
3. Integration test passes: `session.create → doc.edit → doc.dry_run → doc.commit` returns `applied: true`
4. `catalog.list` returns model summary after commit
5. `bun test` passes

---

## When Done

1. Commit everything to `~/clawd-engineer/projects/arche-mcp/`
2. Run the integration tests, capture output
3. Report back with:
   - Test output (pass/fail per test)
   - The exact command to start the MCP server
   - Any routes that didn't exist on the backend (so we know what to add)

---

## Do NOT

- Do NOT start the Phase 2 skill packaging (that's a separate task)
- Do NOT modify `/private/tmp/cfl-main-merge/` unless a route is missing and needs adding
- Do NOT use Node.js — use Bun
