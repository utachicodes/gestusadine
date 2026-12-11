// SSE parsing helpers for Fanar streaming (#85). Pure functions (unit-tested);
// the transport loop lives in convex/llm.ts.

/** Extract delta content from one SSE line (`data: {...}`), or null to skip. */
export function extractDeltaContent(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (payload === "" || payload === "[DONE]") return null;
  try {
    const j: any = JSON.parse(payload);
    const content = j?.choices?.[0]?.delta?.content;
    return typeof content === "string" ? content : null;
  } catch {
    return null;
  }
}

/**
 * Split a growing buffer into complete sentence-ish segments (ending in
 * . ! ? or newline) plus the incomplete remainder. Used to flush streamed
 * text to the placeholder message only at safe boundaries.
 */
export function splitCompleteSegments(buffer: string): { segments: string[]; remainder: string } {
  const segments: string[] = [];
  const re = /(.*?\n|.*?[.!?](?:\s+|$))/gs;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(buffer)) !== null) {
    if (m[0].length === 0) { re.lastIndex++; continue; }
    segments.push(m[0]);
    last = re.lastIndex;
  }
  return { segments, remainder: buffer.slice(last) };
}
