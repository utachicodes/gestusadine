import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { getCurrentUserOrThrow } from "./authz";

// Persist a user report that an assistant answer is wrong (#76).
// Excerpt is truncated server-side; full review happens via Convex dashboard/admin.
export const reportError = mutation({
  args: {
    conversationId: v.optional(v.id("conversations")),
    excerpt: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    return await ctx.db.insert("messageReports", {
      userId: user._id,
      conversationId: args.conversationId,
      excerpt: args.excerpt.slice(0, 280),
      createdAt: Date.now(),
    });
  },
});
