import { describe, it, expect } from 'vitest';
import { computeNisab, GOLD_NISAB_GRAMS, SILVER_NISAB_GRAMS } from '../../convex/nisab';
import { computePrayerTimesForChat, aladhanMethodToAdhan } from '../../convex/prayerInline';
import { formatNisabReply, formatPrayerTimesReply } from '../../convex/tools';

describe('computeNisab (#81)', () => {
  it('gold nisab = 87.48g at spot price', () => {
    const n = computeNisab({ goldUsdPerOz: 3714.25, silverUsdPerOz: 43.27, usdXof: 607 });
    expect(GOLD_NISAB_GRAMS).toBe(87.48);
    expect(n.goldUsd).toBeGreaterThan(10_000);
    expect(n.goldUsd).toBeLessThan(11_000);
    expect(n.silverUsd).toBeGreaterThan(800);
    expect(n.silverUsd).toBeLessThan(900);
    expect(SILVER_NISAB_GRAMS).toBe(612.36);
  });

  it('converts to XOF when a rate is supplied, null otherwise', () => {
    const withRate = computeNisab({ goldUsdPerOz: 3103.4768, silverUsdPerOz: 31.1034768, usdXof: 600 });
    // $100/g gold, $1/g silver at these spot prices.
    expect(withRate.goldXof).toBeCloseTo(withRate.goldUsd * 600, 6);
    expect(withRate.silverXof).toBeCloseTo(612.36 * 600, 0);
    const without = computeNisab({ goldUsdPerOz: 3103.4768, silverUsdPerOz: 31.1034768 });
    expect(without.goldXof).toBeNull();
    expect(without.silverXof).toBeNull();
  });
});

describe('computePrayerTimesForChat (#81)', () => {
  const times = computePrayerTimesForChat({
    lat: 14.4228, // Dakar
    lng: -16.9646,
    method: 2, // Muslim World League
    timezone: 'Africa/Dakar',
    date: new Date('2026-12-11T12:00:00Z'),
  });

  it('returns all six prayers in order', () => {
    expect(times.map((t) => t.name)).toEqual(['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
    for (const t of times) expect(t.time).toMatch(/^\d{2}:\d{2}$/);
    const seq = times.map((t) => t.time);
    expect([...seq].sort()).toEqual(seq);
  });

  it('unknown method ids fall back without throwing', () => {
    expect(() => aladhanMethodToAdhan(999)).not.toThrow();
    expect(() => aladhanMethodToAdhan(undefined)).not.toThrow();
  });
});

describe('inline reply formatting (#81)', () => {
  it('nisab reply includes thresholds and calculator link (EN/FR)', () => {
    const nisab = computeNisab({ goldUsdPerOz: 3714.25, silverUsdPerOz: 43.27, usdXof: 607 });
    expect(formatNisabReply('en', nisab)).toContain('87.48');
    expect(formatNisabReply('en', nisab)).toContain('XOF');
    expect(formatNisabReply('fr', nisab)).toContain('Nisab en or');
  });

  it('nisab reply falls back to calculator text when spot fetch failed', () => {
    expect(formatNisabReply('en', null)).toContain('Zakat Calculator');
  });

  it('prayer reply lists computed times (FR)', () => {
    const times = computePrayerTimesForChat({
      lat: 14.4228, lng: -16.9646, timezone: 'Africa/Dakar', date: new Date('2026-12-11T12:00:00Z'),
    });
    const fr = formatPrayerTimesReply('fr', times);
    expect(fr).toContain('Fajr');
    expect(fr).toContain(times[0].time);
    expect(fr).toContain('/prayer-times');
  });
});
