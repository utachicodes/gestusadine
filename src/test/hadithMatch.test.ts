import { describe, it, expect } from 'vitest';
import { findBestMatch, tokenizeForMatch } from '../../convex/hadithMatch';
import { HADITH_SEED } from '../../convex/hadithSeed';
import { formatVerifyReply } from '../../convex/tools';

describe('tokenizeForMatch', () => {
  it('strips Arabic diacritics and question wrappers', () => {
    const toks = tokenizeForMatch('Is this hadith authentic? إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ');
    expect(toks).toContain('الأعمال');
    expect(toks).not.toContain('hadith');
    expect(toks).not.toContain('authentic');
  });
});

describe('findBestMatch (#80)', () => {
  it('verifies the intentions hadith from an English quote', () => {
    const m = findBestMatch(
      "Verify this hadith please: 'Actions are but by intentions'",
      HADITH_SEED,
    );
    expect(m?.entry.source).toContain('Bukhari 1');
    expect(m?.entry.grade).toContain('Sahih');
  });

  it('verifies from the Arabic text without diacritics', () => {
    const m = findBestMatch('ما صحة حديث إنما الأعمال بالنيات؟', HADITH_SEED);
    expect(m?.entry.source).toContain('Bukhari 1');
  });

  it('flags the weak hadith with its daif grade', () => {
    const m = findBestMatch('Is seeking knowledge obligatory upon every Muslim an authentic hadith?', HADITH_SEED);
    expect(m?.entry.grade).toContain("Da'if");
  });

  it('returns Unknown (null) for fabricated text', () => {
    const m = findBestMatch(
      'Verify this hadith: whoever rides a camel on Tuesday will surely enter Paradise',
      HADITH_SEED,
    );
    expect(m).toBeNull();
  });

  it('returns null for empty/gibberish queries', () => {
    expect(findBestMatch('', HADITH_SEED)).toBeNull();
    expect(findBestMatch('??? !!!', HADITH_SEED)).toBeNull();
  });
});

describe('formatVerifyReply (#80)', () => {
  const entry = HADITH_SEED[0];

  it('renders grade/source/narrator in English', () => {
    const out = formatVerifyReply('en', entry);
    expect(out).toContain('Verified');
    expect(out).toContain('Bukhari 1');
    expect(out).toContain('Umar ibn al-Khattab');
  });

  it('renders Unknown honestly when there is no match', () => {
    const out = formatVerifyReply('en', null);
    expect(out).toContain("couldn’t verify");
    expect(out).not.toContain('Sahih');
  });

  it('localizes FR', () => {
    expect(formatVerifyReply('fr', entry)).toContain('Vérifié');
    expect(formatVerifyReply('fr', null)).toContain('collection contrôlée');
  });
});
