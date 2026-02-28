import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ArcheClient } from "../client";
import { success, toolError } from "./shared";

interface SessionHandlers {
  create: (input: { sessionId?: string }) => Promise<{ sessionId: string; created: true }>;
  list: () => Promise<Array<{ id: string; name: string | null; created_at: string | null; doc_size: number | null }>>;
}

export function createSessionHandlers(client: ArcheClient): SessionHandlers {
  return {
    async create(input) {
      const id = input.sessionId ?? crypto.randomUUID();
      const result = await client.createSession({ id });
      return {
        sessionId: result.id ?? id,
        created: true,
      };
    },

    async list() {
      const result = await client.listSessions();
      return (result.sessions ?? []).map((session) => ({
        id: session.id,
        name: typeof session.name === "string" ? session.name : null,
        created_at: session.createdAt ?? session.created_at ?? null,
        doc_size: typeof session.doc_size === "number" ? session.doc_size : null,
      }));
    },
  };
}

export function registerSessionTools(server: McpServer, client: ArcheClient): SessionHandlers {
  const handlers = createSessionHandlers(client);

  server.tool(
    "session.create",
    "Create a CFL session.",
    {
      sessionId: z.string().optional(),
    },
    async ({ sessionId }) => {
      try {
        return success(await handlers.create({ sessionId }));
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.tool("session.list", "List CFL sessions.", {}, async () => {
    try {
      return success(await handlers.list());
    } catch (error) {
      return toolError(error);
    }
  });

  return handlers;
}
