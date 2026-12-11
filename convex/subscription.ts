import { query, internalMutation, internalQuery } from "./_generated/server";
import { ConvexError } from "convex/values";
import { getCurrentUser, getCurrentUserOrThrow } from "./authz";
import { limitsForTier, currentMonth } from "./subscriptionLimits";

function currentHour(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}`;
}

function currentDay(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function usageForPeriod(ctx: any, userId: any, period: string): Promise<number> {
  const rec = await ctx.db
    .query("subscriptionUsage")
    .withIndex("userId", (q: any) => q.eq("userId", userId))
    .filter((q: any) => q.eq(q.field("period"), period))
    .unique();
  return rec?.queriesUsed ?? 0;
}

// checkCouncilQuota / getMySubscription share this so the enforced limit and
// the limit shown in the UI can never drift apart (#75).
async function quotaSnapshot(ctx: any, user: any) {
  const limits = limitsForTier(user.subscriptionTier);
  const hourlyUsed = await usageForPeriod(ctx, user._id, `hour:${currentHour()}`);
  const dailyUsed = await usageForPeriod(ctx, user._id, `day:${currentDay()}`);
  const monthlyUsed =
    limits.monthly === null ? 0 : await usageForPeriod(ctx, user._id, `month:${currentMonth()}`);

  return {
    tier: user.subscriptionTier ?? "free",
    hourlyUsed,
    hourlyLimit: limits.hourly,
    hourlyRemaining: Math.max(0, limits.hourly - hourlyUsed),
    dailyUsed,
    dailyLimit: limits.daily,
    dailyRemaining: Math.max(0, limits.daily - dailyUsed),
    monthlyUsed,
    monthlyLimit: limits.monthly,
    monthlyRemaining: limits.monthly === null ? null : Math.max(0, limits.monthly - monthlyUsed),
    canAskCouncil:
      hourlyUsed < limits.hourly &&
      dailyUsed < limits.daily &&
      (limits.monthly === null || monthlyUsed < limits.monthly),
  };
}

export const getMySubscription = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return quotaSnapshot(ctx, user);
  },
});

export const checkCouncilQuota = internalQuery({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);
    const q = await quotaSnapshot(ctx, user);

    if (q.hourlyUsed >= q.hourlyLimit) {
      throw new ConvexError(`You've reached the hourly limit of ${q.hourlyLimit} questions. Please wait a moment.`);
    }
    if (q.dailyUsed >= q.dailyLimit) {
      throw new ConvexError(`You've reached the daily limit of ${q.dailyLimit} questions. Come back tomorrow, in sha Allah.`);
    }
    if (q.monthlyLimit !== null && q.monthlyUsed >= q.monthlyLimit) {
      throw new ConvexError(`You've reached the monthly limit of ${q.monthlyLimit} questions for your plan.`);
    }
  },
});

async function incrementPeriod(ctx: any, userId: any, period: string) {
  const rec = await ctx.db
    .query("subscriptionUsage")
    .withIndex("userId", (q: any) => q.eq("userId", userId))
    .filter((q: any) => q.eq(q.field("period"), period))
    .unique();

  if (rec) {
    await ctx.db.patch(rec._id, { queriesUsed: rec.queriesUsed + 1 });
  } else {
    await ctx.db.insert("subscriptionUsage", { userId, period, queriesUsed: 1 });
  }
}

export const incrementCouncilUsage = internalMutation({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);
    const limits = limitsForTier(user.subscriptionTier);

    await incrementPeriod(ctx, user._id, `hour:${currentHour()}`);
    await incrementPeriod(ctx, user._id, `day:${currentDay()}`);
    if (limits.monthly !== null) {
      await incrementPeriod(ctx, user._id, `month:${currentMonth()}`);
    }
  },
});
