# Arche MCP Server

Bun/TypeScript stdio MCP server that exposes Arche/CFL operations as MCP tools.

## Tools

- `doc.read`
- `doc.validate`
- `doc.commit`
- `catalog.list`
- `catalog.get`
- `session.create`
- `session.list`

## Config

Environment variables:

- `ARCHE_MODE=local|managed` (default: `local`)
- `ARCHE_URL=http://localhost:7080` (default for local mode)
- `ARCHE_API_KEY=` (required in managed mode)

## Start MCP Server

```bash
bun run src/index.ts
```

This starts a stdio MCP server.

## Test

```bash
bun test
```

## Backend Route Notes

This implementation targets the demo backend routes in `/private/tmp/cfl-main-merge/demo-collab/server.ts`:

- `GET /sessions`
- `POST /sessions`
- `GET /sessions/:sessionId/doc`
- `POST /sessions/:sessionId/doc/validate`
- `POST /sessions/:sessionId/doc/apply`
- `GET /sessions/:sessionId/snapshot`

Request body compatibility:

- `doc.validate` sends both `{ candidate, cfl }`.
- `doc.commit` sends both `{ candidate, cfl, validated_doc_hash }`.

This keeps the MCP server aligned with TASK expectations while remaining compatible with the current backend parser.
