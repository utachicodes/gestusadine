import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { rateLimiter } from "./rateLimiter";

// Minimal MCP (Model Context Protocol) server over HTTP (#90), mirroring
// Qaf's three tools: search / fetch / lookup_catalog. JSON-RPC 2.0 subset:
// initialize, ping, tools/list, tools/call (+ notifications ignored).
//
// Auth: shared bearer key in convex env MCP_API_KEY. Unset => endpoint
// disabled (503). This is a trusted-caller surface: it calls the internal
// RAG variants (no end-user identity) only AFTER the bearer check.
const TOOLS = [
  {
    name: "search",
    description:
      "Search XamSaDine's grounded Islamic corpus (Qur'an, hadith, fiqh excerpts with source labels). Returns ranked passages.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Natural-language query (EN/FR/AR)" },
        category: { type: "string", description: "Optional corpus category filter" },
        topK: { type: "number", description: "Max passages (default 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "fetch",
    description: "Fetch one catalog document by id (ids come from lookup_catalog).",
    inputSchema: {
      type: "object",
      properties: { documentId: { type: "string" } },
      required: ["documentId"],
    },
  },
  {
    name: "lookup_catalog",
    description: "List catalog documents, optionally filtered by category (max 50).",
    inputSchema: {
      type: "object",
      properties: { category: { type: "string" } },
      required: [],
    },
  },
];

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function ok(id: unknown, result: unknown): Response {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, result });
}

function rpcError(id: unknown, code: number, message: string, status = 200): Response {
  return jsonResponse({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);
}

function textResult(id: unknown, value: unknown, structured?: Record<string, unknown>): Response {
  return ok(id, {
    content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
    ...(structured ? { structuredContent: structured } : {}),
  });
}

export const mcpHttpAction = httpAction(async (ctx, req) => {
  const key = process.env.MCP_API_KEY;
  if (!key) {
    return rpcError(null, -32000, "MCP disabled: MCP_API_KEY is not configured on the server.", 503);
  }
  if (req.headers.get("authorization") !== `Bearer ${key}`) {
    return rpcError(null, -32001, "Unauthorized: provide Authorization: Bearer <MCP_API_KEY>.", 401);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error: expected JSON-RPC request body.");
  }
  const { id, method, params } = body ?? {};
  if (!method || typeof method !== "string") {
    return rpcError(id, -32600, "Invalid request: missing method.");
  }
  if (method.startsWith("notifications/")) {
    return new Response(null, { status: 204 });
  }

  try {
    await rateLimiter.limit(ctx, "llmRequests", { key: "mcp", throws: true });
  } catch {
    return rpcError(id, -32000, "Rate limited. Please retry shortly.", 429);
  }

  try {
    switch (method) {
      case "initialize":
        return ok(id, {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "xamsadine-mcp", version: "1.0.0" },
        });
      case "ping":
        return ok(id, {});
      case "tools/list":
        return ok(id, { tools: TOOLS });
      case "tools/call": {
        const name = params?.name;
        const args = params?.arguments ?? {};
        if (name === "search") {
          if (typeof args.query !== "string" || args.query.trim() === "") {
            return rpcError(id, -32602, "search requires a non-empty string 'query'.");
          }
          const results = await ctx.runAction(internal.rag.searchInternal, {
            query: args.query,
            category: typeof args.category === "string" ? args.category : undefined,
            topK: typeof args.topK === "number" ? args.topK : undefined,
          });
          return textResult(id, results, { results });
        }
        if (name === "fetch") {
          if (typeof args.documentId !== "string" || args.documentId === "") {
            return rpcError(id, -32602, "fetch requires a string 'documentId'.");
          }
          const doc = await ctx.runQuery(internal.rag.getDocumentByIdInternal, {
            id: args.documentId as any,
          });
          if (!doc) return rpcError(id, -32602, "Document not found.");
          return textResult(id, doc, { document: doc });
        }
        if (name === "lookup_catalog") {
          const docs = await ctx.runQuery(internal.rag.listDocumentsInternal, {
            category: typeof args.category === "string" ? args.category : undefined,
          });
          const slim = (docs as any[]).map((d) => ({
            id: d._id,
            title: d.title,
            category: d.category,
            source: d.source,
          }));
          return textResult(id, slim, { documents: slim });
        }
        return rpcError(id, -32602, `Unknown tool: ${String(name)}`);
      }
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    console.error("[mcp] tool call failed", err);
    return rpcError(id, -32603, "Internal error while executing tool call.");
  }
});
