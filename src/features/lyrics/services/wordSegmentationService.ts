import {CanonicalLine, CanonicalWord, createStableId} from '../canonical/canonicalSchema';

export interface WordGenerationOptions {
  minWordDurationMs?: number;
}

/**
 * Stage 2: Splits a timed line into words with estimated timings proportional
 * to each word's non-whitespace character length.
 * Always marks timingOrigin = 'estimated' and confidence = null.
 */
export function generateEstimatedWordTimings(
  line: CanonicalLine,
  options: WordGenerationOptions = {},
): CanonicalWord[] {
  const rawWords = line.text.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  const lineStart = Math.max(0, Math.round(line.startMs));
  const lineEnd = Math.max(lineStart + rawWords.length * 40, Math.round(line.endMs));
  const totalAvailable = lineEnd - lineStart;

  const weights = rawWords.map(w => Math.max(1, w.replace(/\s+/g, '').length));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const minDur = Math.min(options.minWordDurationMs ?? 80, Math.floor(totalAvailable / rawWords.length));

  const words: CanonicalWord[] = [];
  let cursor = lineStart;

  for (let i = 0; i < rawWords.length; i++) {
    const isLast = i === rawWords.length - 1;
    const rawDur = Math.round((totalAvailable * weights[i]!) / totalWeight);
    const remainingSlots = rawWords.length - 1 - i;
    const maxAllowedEnd = lineEnd - remainingSlots * minDur;
    const endMs = isLast
      ? lineEnd
      : Math.min(maxAllowedEnd, Math.max(cursor + minDur, cursor + rawDur));

    words.push({
      id: createStableId('wrd'),
      sequence: i + 1,
      text: rawWords[i]!,
      startMs: cursor,
      endMs,
      timingOrigin: 'estimated',
      confidence: null,
      syllables: [],
    });
    cursor = endMs;
  }

  return words;
}
