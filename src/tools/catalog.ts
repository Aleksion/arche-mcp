import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ArcheClient } from "../client";
import { success, toolError } from "./shared";

interface CatalogHandlers {
  list: (input: { sessionId: string }) => Promise<{
    models: Array<{ name: string; instances: number; total_cells: number }>;
    instances: number;
    total_cells: number;
  }>;
  get: (input: { sessionId: string }) => Promise<{
    model_name: string | null;
    fields: string[];
    content: string;
  }>;
}

function parseModelName(cfl: string): string | null {
  const match = cfl.match(/model_name\s*:\s*"([^"]+)"/);
  return match ? match[1] : null;
}

function parseFields(cfl: string): string[] {
  const fields: string[] = [];
  const regex = /FIELD\s+\$([A-Za-z0-9_.]+)/g;

  for (;;) {
    const next = regex.exec(cfl);
    if (!next) break;
    fields.push(next[1]);
  }

  return Array.from(new Set(fields));
}

export function createCatalogHandlers(client: ArcheClient): CatalogHandlers {
  return {
    async list({ sessionId }) {
      const snapshot = await client.getSnapshot(sessionId);
      const cells = Array.isArray(snapshot.cells) ? snapshot.cells : [];

      const byModel = new Map<string, number>();
      for (const cell of cells) {
        const model = typeof cell.model_id === "string" && cell.model_id.trim() ? cell.model_id : "unknown";
        byModel.set(model, (byModel.get(model) ?? 0) + 1);
      }

      const models = Array.from(byModel.entries()).map(([name, total_cells]) => ({
        name,
        instances: total_cells > 0 ? 1 : 0,
        total_cells,
      }));

      return {
        models,
        instances: models.length,
        total_cells: cells.length,
      };
    },

    async get({ sessionId }) {
      const doc = await client.readDoc(sessionId);
      return {
        model_name: parseModelName(doc.cfl),
        fields: parseFields(doc.cfl),
        content: doc.cfl,
      };
    },
  };
}

export function registerCatalogTools(server: McpServer, client: ArcheClient): CatalogHandlers {
  const handlers = createCatalogHandlers(client);

  server.tool(
    "catalog.list",
    "List model and instance summary from snapshot.",
    {
      sessionId: z.string(),
    },
    async ({ sessionId }) => {
      try {
        return success(await handlers.list({ sessionId }));
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.tool(
    "catalog.get",
    "Get full document-backed catalog summary.",
    {
      sessionId: z.string(),
    },
    async ({ sessionId }) => {
      try {
        return success(await handlers.get({ sessionId }));
      } catch (error) {
        return toolError(error);
      }
    },
  );

  return handlers;
}
