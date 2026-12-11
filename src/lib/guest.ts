// Guest identity for capped anonymous chat (#79). A random key persisted in
// localStorage — deliberately NOT an account: rotating it (clearing storage)
// only resets the small per-key allowance; the server-side global daily
// budget in convex/rateLimiter.ts is the actual cost control.
const GUEST_KEY = 'xsd-guest-key';

export function getGuestKey(): string {
  try {
    const existing = localStorage.getItem(GUEST_KEY);
    if (existing) return existing;
    const key =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(GUEST_KEY, key);
    return key;
  } catch {
    return 'guest-ephemeral';
  }
}
