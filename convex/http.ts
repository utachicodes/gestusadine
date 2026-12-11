import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { mcpHttpAction } from "./mcp";
import { whatsappHttpAction } from "./whatsapp";

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(JSON.stringify({ status: "ok" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// MCP server (#90): bearer-key gated (MCP_API_KEY in convex env).
http.route({
  path: "/mcp",
  method: "POST",
  handler: mcpHttpAction,
});

// WhatsApp/Twilio webhook (#92): signature-verified, retrieval-only answers.
http.route({
  path: "/whatsapp",
  method: "POST",
  handler: whatsappHttpAction,
});

export default http;
