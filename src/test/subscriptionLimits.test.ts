import { describe, it, expect } from 'vitest';
import { limitsForTier, TIER_LIMITS, currentMonth } from '../../convex/subscriptionLimits';

describe('limitsForTier (#75)', () => {
  it('free keeps legacy 5/hour, 20/day, no monthly cap', () => {
    expect(limitsForTier('free')).toEqual({ hourly: 5, daily: 20, monthly: null });
    expect(limitsForTier(undefined)).toEqual(TIER_LIMITS.free);
    expect(limitsForTier(null)).toEqual(TIER_LIMITS.free);
  });

  it('student matches the advertised 500/month on /pricing', () => {
    expect(limitsForTier('student').monthly).toBe(500);
  });

  it('tiers strictly increase', () => {
    expect(TIER_LIMITS.student.hourly).toBeGreaterThan(TIER_LIMITS.free.hourly);
    expect(TIER_LIMITS.pro.daily).toBeGreaterThan(TIER_LIMITS.student.daily);
    expect(TIER_LIMITS.pro.monthly!).toBeGreaterThan(TIER_LIMITS.student.monthly!);
  });

  it('unknown tier strings fall back to free', () => {
    expect(limitsForTier('enterprise')).toEqual(TIER_LIMITS.free);
    expect(limitsForTier('')).toEqual(TIER_LIMITS.free);
  });

  it('currentMonth is YYYY-MM', () => {
    expect(currentMonth(new Date(2026, 11, 11))).toBe('2026-12');
  });
});
