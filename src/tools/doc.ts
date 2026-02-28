import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ArcheClientError, type ArcheClient } from "../client";
import { success, toolError } from "./shared";

interface DocHandlers {
  read: (input: { sessionId: string }) => Promise<string>;
  validate: (input: {
    sessionId: string;
    content: string;
  }) => Promise<{ ok: boolean; validated_doc_hash: string; changes: number; errors: string[] }>;
  commit: (input: {
    sessionId: string;
    validatedDocHash: string;
    content: string;
    message?: string;
  }) => Promise<{ ok: true; applied: boolean; changes: number }>;
}

function countLineChanges(current: string, candidate: string): number {
  const left = current.split("\n");
  const right = candidate.split("\n");
  const max = Math.max(left.length, right.length);

  let changes = 0;
  for (let index = 0; index < max; index += 1) {
    if (left[index] !== right[index]) {
      changes += 1;
    }
  }
  return changes;
}

function getErrorArray(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return ["validation failed"];

  const value = payload as Record<string, unknown>;
  if (Array.isArray(value.errors)) {
    const entries = value.errors.filter((entry): entry is string => typeof entry === "string");
    if (entries.length > 0) return entries;
  }

  if (typeof value.error === "string" && value.error.length > 0) {
    return [value.error];
  }

  return ["validation failed"];
}

function changeCountFromApply(payload: Record<string, unknown>): number {
  const result = payload.result as Record<string, unknown> | undefined;
  if (result && Array.isArray(result.changes)) {
    return result.changes.length;
  }

  if (typeof payload.applied_doc_hash === "string" && payload.applied_doc_hash.length > 0) {
    return 1;
  }

  return 0;
}

export function createDocHandlers(client: ArcheClient): DocHandlers {
  return {
    async read({ sessionId }) {
      const response = await client.readDoc(sessionId);
      return response.cfl;
    },

    async validate({ sessionId, content }) {
      const current = await client.readDoc(sessionId);

      try {
        const validation = await client.validateDoc(sessionId, content);
        if (!validation.ok || !validation.validated_doc_hash) {
          return {
            ok: false,
            validated_doc_hash: "",
            changes: 0,
            errors: getErrorArray(validation),
          };
        }

        return {
          ok: true,
          validated_doc_hash: validation.validated_doc_hash,
          changes: countLineChanges(current.cfl, content),
          errors: [],
        };
      } catch (error) {
        if (error instanceof ArcheClientError) {
          return {
            ok: false,
            validated_doc_hash: "",
            changes: 0,
            errors: getErrorArray(error.body),
          };
        }

        throw error;
      }
    },

    async commit({ sessionId, validatedDocHash, content, message }) {
      const applied = await client.commitDoc(sessionId, {
        validatedDocHash,
        content,
        message,
      });

      if (!applied.ok) {
        throw new Error(typeof applied.error === "string" ? applied.error : "commit failed");
      }

      return {
        ok: true,
        applied: true,
        changes: changeCountFromApply(applied as Record<string, unknown>),
      };
    },
  };
}

export function registerDocTools(server: McpServer, client: ArcheClient): DocHandlers {
  const handlers = createDocHandlers(client);

  server.tool(
    "doc.read",
    "Read current session CFL document.",
    {
      sessionId: z.string(),
    },
    async ({ sessionId }) => {
      try {
        return success(await handlers.read({ sessionId }));
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.tool(
    "doc.validate",
    "Validate candidate CFL and return validated_doc_hash.",
    {
      sessionId: z.string(),
      content: z.string(),
    },
    async ({ sessionId, content }) => {
      try {
        return success(await handlers.validate({ sessionId, content }));
      } catch (error) {
        return toolError(error);
      }
    },
  );

  server.tool(
    "doc.commit",
    "Commit a validated CFL candidate using validated_doc_hash.",
    {
      sessionId: z.string(),
      validatedDocHash: z.string(),
      content: z.string(),
      message: z.string().optional(),
    },
    async ({ sessionId, validatedDocHash, content, message }) => {
      try {
        return success(await handlers.commit({ sessionId, validatedDocHash, content, message }));
      } catch (error) {
        return toolError(error);
      }
    },
  );

  return handlers;
}
