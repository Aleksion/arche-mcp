import { describe, expect, test } from "bun:test";
import { ArcheClient } from "../src/client";
import { createCatalogHandlers } from "../src/tools/catalog";
import { createDocHandlers } from "../src/tools/doc";
import { createSessionHandlers } from "../src/tools/session";
import { loadConfig } from "../src/config";

const TEST_TIMEOUT_MS = 30_000;

async function ensureBackendReachable(url: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${url}/sessions`, { method: "GET" });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`CFL backend unreachable at ${url}: ${message}`);
  }

  if (!response.ok) {
    throw new Error(`CFL backend responded with ${response.status} from ${url}/sessions`);
  }
}

function randomModelValue(): number {
  return 100 + Math.floor(Math.random() * 800);
}

function buildCfl(modelName: string, price: number): string {
  return `@meta {
  spec_version: "cfl/v3";
  model_name: "${modelName}";
  currency: "USD";
}

@structure {
  FIELD $deal.price : currency REQUIRED;
}

@values {
  INPUT $deal.price = ${price} REASON "integration-test";
}
`;
}

describe("arche-mcp integration", () => {
  const config = loadConfig();
  const client = new ArcheClient(config);
  const sessions = createSessionHandlers(client);
  const docs = createDocHandlers(client);
  const catalog = createCatalogHandlers(client);

  const sessionId = `test-mcp-session-${crypto.randomUUID().slice(0, 8)}`;
  const modelName = `ArcheMcpModel${crypto.randomUUID().slice(0, 8)}`;
  const modelValue = randomModelValue();
  const cfl = buildCfl(modelName, modelValue);

  let validatedDocHash = "";

  test(
    "session.create creates the requested session",
    async () => {
      await ensureBackendReachable(config.url);
      const created = await sessions.create({ sessionId });
      expect(created.created).toBe(true);
      expect(created.sessionId).toBe(sessionId);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "doc.validate returns a validated_doc_hash",
    async () => {
      await ensureBackendReachable(config.url);
      const validated = await docs.validate({ sessionId, content: cfl });
      expect(validated.ok).toBe(true);
      expect(validated.errors).toEqual([]);
      expect(typeof validated.validated_doc_hash).toBe("string");
      expect(validated.validated_doc_hash.length).toBeGreaterThan(0);
      validatedDocHash = validated.validated_doc_hash;
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "doc.commit applies candidate using validated_doc_hash",
    async () => {
      await ensureBackendReachable(config.url);
      const committed = await docs.commit({
        sessionId,
        validatedDocHash,
        content: cfl,
        message: "integration test commit",
      });
      expect(committed.ok).toBe(true);
      expect(committed.applied).toBe(true);
      expect(committed.changes).toBeGreaterThanOrEqual(0);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "doc.read returns committed content",
    async () => {
      await ensureBackendReachable(config.url);
      const content = await docs.read({ sessionId });
      expect(content).toContain(modelName);
      expect(content).toContain(String(modelValue));
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "catalog.list returns snapshot summary",
    async () => {
      await ensureBackendReachable(config.url);
      const summary = await catalog.list({ sessionId });
      expect(summary.total_cells).toBeGreaterThan(0);
      expect(Array.isArray(summary.models)).toBe(true);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "catalog.get returns parsed doc summary",
    async () => {
      await ensureBackendReachable(config.url);
      const details = await catalog.get({ sessionId });
      expect(details.model_name).toBe(modelName);
      expect(details.fields).toContain("deal.price");
      expect(details.content).toContain(modelName);
    },
    TEST_TIMEOUT_MS,
  );

  test(
    "session.list includes created session",
    async () => {
      await ensureBackendReachable(config.url);
      const list = await sessions.list();
      const match = list.find((entry) => entry.id === sessionId);
      expect(match).toBeDefined();
    },
    TEST_TIMEOUT_MS,
  );
});
