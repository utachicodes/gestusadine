import { describe, it, expect } from 'vitest';
import en from '../i18n/translations/en';
import fr from '../i18n/translations/fr';
import ar from '../i18n/translations/ar';
import wo from '../i18n/translations/wo';

const keys = (d: Record<string, string>) => Object.keys(d).sort();

describe('locale parity (#87)', () => {
  it('ar has exactly the same keys as en (no missing/extra)', () => {
    expect(keys(ar)).toEqual(keys(en));
  });

  it('fr still matches en', () => {
    expect(keys(fr)).toEqual(keys(en));
  });

  it('wo has exactly the same keys as en (#91)', () => {
    expect(keys(wo)).toEqual(keys(en));
    for (const [k, v] of Object.entries(wo)) {
      expect(v.trim().length, k).toBeGreaterThan(0);
    }
    expect(wo['nav.home']).toBe('Kër');
  });

  it('no Arabic value is empty or left in English where it differs', () => {
    for (const [k, v] of Object.entries(ar)) {
      expect(v.trim().length, k).toBeGreaterThan(0);
    }
    // Brand name intentionally stays Latin.
    expect(ar['brand.name']).toBe('XamSaDine');
    expect(ar['dashboard.hadith_text']).toMatch(/[؀-ۿ]/);
  });
});
