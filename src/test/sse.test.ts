import { describe, it, expect } from 'vitest';
import { extractDeltaContent, splitCompleteSegments } from '../../convex/sse';

describe('extractDeltaContent (#85)', () => {
  it('extracts delta content from data lines', () => {
    expect(extractDeltaContent('data: {"choices":[{"delta":{"content":"Hello "}}]}')).toBe('Hello ');
    expect(extractDeltaContent('data: {"choices":[{"delta":{"content":"world"}}]}')).toBe('world');
  });

  it('ignores DONE, empty, comment, and malformed lines', () => {
    expect(extractDeltaContent('data: [DONE]')).toBeNull();
    expect(extractDeltaContent('')).toBeNull();
    expect(extractDeltaContent(': keep-alive')).toBeNull();
    expect(extractDeltaContent('data: {not json')).toBeNull();
    expect(extractDeltaContent('data: {"choices":[{"delta":{}}]}')).toBeNull();
  });

  it('handles role-only first chunks', () => {
    expect(extractDeltaContent('data: {"choices":[{"delta":{"role":"assistant"}}]}')).toBeNull();
  });
});

describe('splitCompleteSegments (#85)', () => {
  it('splits complete sentences and keeps the remainder', () => {
    const { segments, remainder } = splitCompleteSegments('First sentence. Second par');
    expect(segments).toEqual(['First sentence. ']);
    expect(remainder).toBe('Second par');
  });

  it('splits on newlines too', () => {
    const { segments, remainder } = splitCompleteSegments('- item one\n- item tw');
    expect(segments).toEqual(['- item one\n']);
    expect(remainder).toBe('- item tw');
  });

  it('returns no segments for a partial sentence', () => {
    const { segments, remainder } = splitCompleteSegments('no ending yet');
    expect(segments).toEqual([]);
    expect(remainder).toBe('no ending yet');
  });

  it('handles multiple complete segments', () => {
    const { segments, remainder } = splitCompleteSegments('One. Two! Three? Four');
    expect(segments).toEqual(['One. ', 'Two! ', 'Three? ']);
    expect(remainder).toBe('Four');
  });
});
