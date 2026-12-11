import { internalMutation, query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getCurrentUser, getCurrentUserOrThrow } from "./authz";

export const listByUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("conversations")
      .withIndex("userId", (q) => q.eq("userId", user._id))
      .order("desc")
      .collect();
  },
});

export const getMessages = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) return [];
    return await ctx.db
      .query("messages")
      .withIndex("conversationId", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("asc")
      .collect();
  },
});

export const create = mutation({
  args: { title: v.string() },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const now = Date.now();
    return await ctx.db.insert("conversations", {
      userId: user._id,
      title: args.title,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const addMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    confidence: v.optional(v.number()),
    sources: v.optional(v.array(v.string())),
    citations: v.optional(v.array(v.object({
      n: v.number(),
      label: v.string(),
      excerpt: v.string(),
    }))),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) throw new ConvexError("Conversation not found");
    const now = Date.now();
    await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: args.role,
      content: args.content,
      confidence: args.confidence,
      sources: args.sources,
      citations: args.citations,
      createdAt: now,
    });
    await ctx.db.patch(args.conversationId, { updatedAt: now });
  },
});

export const updateTitle = mutation({
  args: { conversationId: v.id("conversations"), title: v.string() },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) throw new ConvexError("Conversation not found");
    await ctx.db.patch(args.conversationId, {
      title: args.title,
      updatedAt: Date.now(),
    });
  },
});

function generateShareToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ── Shareable read-only links (#83) ──────────────────────────────────────────
// The token is a capability: possession of /s/<token> grants read access to
// this conversation only. Creating again reuses the existing token; revoking
// clears it and immediately invalidates outstanding links.

export const createShareLink = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) throw new ConvexError("Conversation not found");
    if (conv.sharedToken) return conv.sharedToken;
    const token = generateShareToken();
    await ctx.db.patch(args.conversationId, { sharedToken: token });
    return token;
  },
});

export const revokeShareLink = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) throw new ConvexError("Conversation not found");
    await ctx.db.patch(args.conversationId, { sharedToken: undefined });
  },
});

// Public (unauthenticated) by design — gated purely by the unguessable token.
export const getSharedConversation = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) return null;
    const conv = await ctx.db
      .query("conversations")
      .withIndex("sharedToken", (q) => q.eq("sharedToken", args.token))
      .unique();
    if (!conv) return null;
    const messages = await ctx.db
      .query("messages")
      .withIndex("conversationId", (q) => q.eq("conversationId", conv._id))
      .order("asc")
      .collect();
    return {
      title: conv.title,
      createdAt: conv.createdAt,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
        createdAt: m.createdAt,
      })),
    };
  },
});

// ── Streaming placeholders (#85) ─────────────────────────────────────────────
// Internal-only: called from llm.generate's streaming path after the user
// identity + conversation ownership have been established there. The web
// client watches the conversation via getMessages and sees content grow.

export const createAssistantPlaceholder = internalMutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) throw new ConvexError("Conversation not found");
    const now = Date.now();
    const id = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      role: "assistant",
      content: "",
      createdAt: now,
    });
    await ctx.db.patch(args.conversationId, { updatedAt: now });
    return id;
  },
});

export const patchStreamingMessage = internalMutation({
  args: {
    messageId: v.id("messages"),
    content: v.string(),
    citations: v.optional(v.array(v.object({
      n: v.number(),
      label: v.string(),
      excerpt: v.string(),
    }))),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.messageId, {
      content: args.content,
      ...(args.citations ? { citations: args.citations } : {}),
    });
  },
});

export const remove = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const conv = await ctx.db.get(args.conversationId);
    if (!conv || conv.userId !== user._id) throw new ConvexError("Conversation not found");
    const messages = await ctx.db
      .query("messages")
      .withIndex("conversationId", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .collect();
    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }
    await ctx.db.delete(args.conversationId);
  },
});
