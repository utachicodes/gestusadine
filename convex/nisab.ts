// Zakat nisab thresholds (#81). Pure math so it can be unit-tested; the live
// spot prices are fetched in `convex/llm.ts` and passed in here.
//
// Nisab weights (majority position):
// - Gold:   87.48 g  (20 mithqal)
// - Silver: 612.36 g (200 dirhams)
export const GOLD_NISAB_GRAMS = 87.48;
export const SILVER_NISAB_GRAMS = 612.36;
export const TROY_OUNCE_GRAMS = 31.1034768;

export interface Nisab {
  goldUsd: number;
  silverUsd: number;
  /** XOF equivalents are null when no USD/XOF rate was supplied. */
  goldXof: number | null;
  silverXof: number | null;
}

export function computeNisab(input: {
  goldUsdPerOz: number;
  silverUsdPerOz: number;
  usdXof?: number | null;
}): Nisab {
  const goldPerGram = input.goldUsdPerOz / TROY_OUNCE_GRAMS;
  const silverPerGram = input.silverUsdPerOz / TROY_OUNCE_GRAMS;
  const goldUsd = goldPerGram * GOLD_NISAB_GRAMS;
  const silverUsd = silverPerGram * SILVER_NISAB_GRAMS;
  const rate = input.usdXof ?? null;
  return {
    goldUsd,
    silverUsd,
    goldXof: rate ? goldUsd * rate : null,
    silverXof: rate ? silverUsd * rate : null,
  };
}

export function formatMoney(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
