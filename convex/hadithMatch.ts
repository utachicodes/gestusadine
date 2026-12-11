// Deterministic text matching for hadith verification (#80). Pure functions
// so the matching bar can be unit-tested: a user-quoted text verifies only
// when (a) most of the known entry's tokens appear in the query (recall) and
// (b) the token overlap F1 is high enough. Anything else is "Unknown" — the
// matcher must never invent a grade for a text it does not recognize.

export interface HadithEntry {
  textAr: string;
  textEn: string;
  textFr: string;
  source: string;
  grade: string;
  narrator?: string;
}

const STOPWORDS = new Set([
  // English question wrapper words
  "is", "the", "a", "an", "of", "to", "in", "on", "for", "and", "or", "hadith",
  "sunnah", "saying", "prophet", "muhammad", "peace", "be", "upon", "him", "pbuh",
  "saw", "says", "say", "said", "this", "that", "it", "authentic", "authenticity",
  "verify", "verified", "grade", "graded", "sahih", "hasan", "daif", "weak",
  // French wrapper words
  "le", "la", "les", "des", "de", "du", "un", "une", "et", "est", "ce", "cette",
  "hadith", "prophète", "sur", "lui", "paix", "salut", "dit", "authentique",
  "authenticité", "vérifier", "degré", "fiable",
]);

export function tokenizeForMatch(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "") // Arabic harakat + tatweel
    .replace(/[^\p{L}\p{N}\s]/gu, " ");
  return normalized
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

export interface HadithMatch {
  entry: HadithEntry;
  score: number; // F1 of the best-matching language field
  recall: number; // share of entry tokens present in the query
  matchedField: "textAr" | "textEn" | "textFr";
}

const RECALL_THRESHOLD = 0.75;
const F1_THRESHOLD = 0.4;

export function findBestMatch(query: string, entries: HadithEntry[]): HadithMatch | null {
  const qTokens = new Set(tokenizeForMatch(query));
  if (qTokens.size === 0) return null;

  let best: HadithMatch | null = null;
  for (const entry of entries) {
    const fields = ["textAr", "textEn", "textFr"] as const;
    for (const field of fields) {
      const eTokens = new Set(tokenizeForMatch(entry[field]));
      if (eTokens.size === 0) continue;
      let hits = 0;
      for (const t of eTokens) if (qTokens.has(t)) hits++;
      const recall = hits / eTokens.size;
      const precision = hits / qTokens.size;
      const f1 = recall + precision === 0 ? 0 : (2 * precision * recall) / (precision + recall);
      if (recall >= RECALL_THRESHOLD && f1 >= F1_THRESHOLD) {
        if (!best || f1 > best.score) best = { entry, score: f1, recall, matchedField: field };
      }
    }
  }
  return best;
}
