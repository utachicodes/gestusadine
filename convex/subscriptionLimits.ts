// Per-tier Council quotas (#75). Pure module (no Convex imports) so it can be
// unit-tested directly; `convex/subscription.ts` enforces these server-side.
//
// - free:    unchanged legacy limits (5/hr, 20/day).
// - student: advertised as "500 Council questions / month" on /pricing.
// - pro:     custom/institutional tier — generous defaults, still metered.
export type SubscriptionTier = "free" | "student" | "pro";

export interface TierLimits {
  hourly: number;
  daily: number;
  monthly: number | null; // null = no monthly cap beyond hourly/daily
}

export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  free: { hourly: 5, daily: 20, monthly: null },
  student: { hourly: 10, daily: 50, monthly: 500 },
  pro: { hourly: 30, daily: 200, monthly: 2000 },
};

export function limitsForTier(tier?: string | null): TierLimits {
  const t: SubscriptionTier = tier === "student" || tier === "pro" ? tier : "free";
  return TIER_LIMITS[t];
}

export function currentMonth(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
