import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ArcheClient } from "./client";
import { loadConfig } from "./config";
import { registerDocTools } from "./tools/doc";
import { registerCatalogTools } from "./tools/catalog";
import { registerSessionTools } from "./tools/session";

export function createArcheMcpServer() {
  const config = loadConfig();
  const client = new ArcheClient(config);

  const server = new McpServer({
    name: "arche-mcp",
    version: "0.1.0",
  });

  registerDocTools(server, client);
  registerCatalogTools(server, client);
  registerSessionTools(server, client);

  return server;
}

async function main(): Promise<void> {
  const server = createArcheMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to start arche-mcp: ${message}`);
  process.exit(1);
});
