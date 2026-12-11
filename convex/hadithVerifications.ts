import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireStaff } from "./authz";
import { findBestMatch, type HadithEntry } from "./hadithMatch";
import { HADITH_SEED } from "./hadithSeed";

// Hadith verification backing store (#80). Entries are public religious texts
// with published gradings — the search query is intentionally unauthenticated
// (called from the chat action on behalf of users and guests alike) and
// returns at most one best match, or null ("Unknown").

export const searchVerification = query({
  args: { text: v.string() },
  handler: async (ctx, args) => {
    const entries = (await ctx.db.query("hadithVerifications").collect()) as HadithEntry[];
    const match = findBestMatch(args.text, entries);
    if (!match) return null;
    return {
      entry: match.entry,
      score: match.score,
      matchedField: match.matchedField,
    };
  },
});

// Staff-only seed: inserts the curated entries from hadithSeed.ts.
// Idempotent — running twice does not duplicate rows.
export const seedHadithVerifications = mutation({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx as any);
    const existing = await ctx.db.query("hadithVerifications").collect();
    if (existing.length > 0) {
      return { inserted: 0, skipped: existing.length };
    }
    const now = Date.now();
    for (const e of HADITH_SEED) {
      await ctx.db.insert("hadithVerifications", { ...e, createdAt: now });
    }
    return { inserted: HADITH_SEED.length, skipped: 0 };
  },
});
