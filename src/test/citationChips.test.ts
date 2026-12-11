import { describe, it, expect } from 'vitest';
import { parseSources } from '../components/chat/ChatInterface';

const SAMPLE = [
  'Prayer is obligatory [CITE:1] and its times are fixed [CITE:2].',
  '',
  '---',
  '**Sources:**',
  '[CITE:1] Sahih al-Bukhari 8 | Acts of worship text excerpt here',
  '[CITE:2] Quran 11:114 | Establish prayer at the two ends of the day',
].join('\n');

describe('parseSources (#82)', () => {
  it('splits body from the Sources block', () => {
    const { body } = parseSources(SAMPLE);
    expect(body).toBe('Prayer is obligatory [CITE:1] and its times are fixed [CITE:2].\n');
    expect(body).not.toContain('Sources');
  });

  it('parses label and excerpt per citation', () => {
    const { sources } = parseSources(SAMPLE);
    expect(sources.get(1)).toEqual({
      n: 1,
      label: 'Sahih al-Bukhari 8',
      excerpt: 'Acts of worship text excerpt here',
    });
    expect(sources.get(2)?.label).toBe('Quran 11:114');
  });

  it('handles legacy lines without excerpt delimiter', () => {
    const { sources } = parseSources('Text [CITE:1]\n\n---\n**Sources:**\n[CITE:1] Some Source');
    expect(sources.get(1)).toEqual({ n: 1, label: 'Some Source', excerpt: '' });
  });

  it('returns empty map when there is no Sources block', () => {
    const { body, sources } = parseSources('Just text [CITE:9]');
    expect(body).toBe('Just text [CITE:9]');
    // Unresolved tokens stay plain text — chips must never fake a citation.
    expect(sources.size).toBe(0);
  });
});
