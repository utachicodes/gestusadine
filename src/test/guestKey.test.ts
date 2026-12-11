import { describe, it, expect, beforeEach } from 'vitest';
import { getGuestKey } from '../lib/guest';

// Server validates guest keys with /^[A-Za-z0-9-]{8,64}$/ (convex/llm.ts #79).
describe('getGuestKey (#79)', () => {
  beforeEach(() => {
    try { localStorage.clear(); } catch { /* jsdom env without storage: getGuestKey falls back */ }
  });

  it('returns a key matching the server-side format', () => {
    expect(getGuestKey()).toMatch(/^[A-Za-z0-9-]{8,64}$/);
  });

  it('is stable across calls (same device allowance)', () => {
    expect(getGuestKey()).toBe(getGuestKey());
  });
});
