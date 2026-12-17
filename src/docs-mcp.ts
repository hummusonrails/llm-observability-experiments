import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Tool } from "@earendil-works/pi-ai";

// Langfuse's public docs MCP server: no auth, read-only tools.
const DOCS_MCP_URL = new URL("https://langfuse.com/api/mcp");
const MAX_RESULT_CHARS = 20_000;

// The two read-only tools the agent may call. searchLangfuseDocs is semantic search
// (the retrieval step); getLangfuseDocsPage fetches one page as Markdown.
export const RETRIEVAL_TOOL = "searchLangfuseDocs";
export const DOCS_TOOLS = new Set([RETRIEVAL_TOOL, "getLangfuseDocsPage"]);

export interface DocsClient {
  readonly tools: Tool[];
  call(name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }>;
  close(): Promise<void>;
}

export async function connectDocs(): Promise<DocsClient> {
  const client = new Client({ name: "llm-observability-experiments", version: "0.1.0" });
  await client.connect(new StreamableHTTPClientTransport(DOCS_MCP_URL));
  const { tools } = await client.listTools();
  return {
    tools: tools
      .filter((tool) => DOCS_TOOLS.has(tool.name))
      .map((tool) => ({ name: tool.name, description: tool.description ?? "", parameters: tool.inputSchema })),
    async call(name, args) {
      if (!DOCS_TOOLS.has(name)) return { text: `Unknown tool: ${name}`, isError: true };
      const result = await client.callTool({ name, arguments: args });
      const content = Array.isArray(result.content) ? result.content : [];
      const text = content
        .filter((block): block is { type: "text"; text: string } => block.type === "text")
        .map((block) => block.text)
        .join("\n")
        .slice(0, MAX_RESULT_CHARS);
      return { text, isError: result.isError === true };
    },
    close: () => client.close(),
  };
}
