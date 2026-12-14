/**
 * Language-aware syllabification utility for English and Latin-script words.
 * Used for structural syllable representation and alignment preparation.
 * Note: Never fabricates syllable timestamps; timestamps must come from a real
 * syllable-timed provider or forced-alignment pipeline.
 */

const VOWELS = /[aeiouy]/i;
const VOWEL_GROUP_REGEX = /[aeiouy]+/gi;

const EXCEPTIONS: Record<string, string[]> = {
  really: ['real', 'ly'],
  music: ['mu', 'sic'],
  every: ['ev', 'ery'],
  different: ['dif', 'fer', 'ent'],
  beautiful: ['beau', 'ti', 'ful'],
  fire: ['fire'],
  love: ['love'],
  this: ['this'],
  i: ['I'],
};

export function syllabifyWord(word: string, language = 'en'): string[] {
  const clean = word.trim();
  if (!clean) return [];

  const leading = clean.match(/^[^\p{L}\p{N}']+/u)?.[0] ?? '';
  const trailing = clean.match(/[^\p{L}\p{N}']+$/u)?.[0] ?? '';
  const core = clean.slice(leading.length, clean.length - trailing.length);

  if (!core) return [clean];
  const lower = core.toLowerCase();

  if (language.startsWith('en') && EXCEPTIONS[lower]) {
    const mapped = EXCEPTIONS[lower]!.map((part, idx) => {
      if (idx === 0 && core[0] === core[0]?.toUpperCase()) {
        return part.charAt(0).toUpperCase() + part.slice(1);
      }
      return part;
    });
    if (leading) mapped[0] = leading + mapped[0];
    if (trailing) mapped[mapped.length - 1] = mapped[mapped.length - 1] + trailing;
    return mapped;
  }

  // Non-Latin scripts: split by grapheme clusters if CJK/Hangul/Kana
  if (/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(core)) {
    const chars = Array.from(core);
    if (leading && chars[0]) chars[0] = leading + chars[0];
    if (trailing && chars.length > 0) chars[chars.length - 1] += trailing;
    return chars;
  }

  if (core.length <= 3 || !VOWELS.test(core)) {
    return [clean];
  }

  // Maximal Onset / Vowel-cluster heuristic for Latin-script words
  const matches = [...core.matchAll(VOWEL_GROUP_REGEX)];
  if (matches.length <= 1) {
    return [clean];
  }

  // Ignore silent trailing 'e' as a separate syllable if there are prior vowel groups
  let effectiveMatches = matches;
  const lastMatch = matches[matches.length - 1];
  if (
    language.startsWith('en') &&
    lastMatch &&
    lastMatch[0].toLowerCase() === 'e' &&
    lastMatch.index !== undefined &&
    lastMatch.index + 1 === core.length &&
    matches.length > 1 &&
    !/[bcdfghjklmnpqrstvwxz]le$/i.test(core)
  ) {
    effectiveMatches = matches.slice(0, -1);
  }

  if (effectiveMatches.length <= 1) {
    return [clean];
  }

  const syllables: string[] = [];
  let cursor = 0;

  for (let i = 0; i < effectiveMatches.length - 1; i++) {
    const curr = effectiveMatches[i]!;
    const next = effectiveMatches[i + 1]!;
    const currEnd = (curr.index ?? 0) + curr[0].length;
    const nextStart = next.index ?? currEnd;
    const consonantSpan = nextStart - currEnd;

    let splitAt: number;
    if (consonantSpan <= 1) {
      splitAt = currEnd;
    } else {
      splitAt = currEnd + Math.floor(consonantSpan / 2);
    }

    syllables.push(core.slice(cursor, splitAt));
    cursor = splitAt;
  }

  syllables.push(core.slice(cursor));
  const filtered = syllables.filter(Boolean);
  if (filtered.length === 0) return [clean];
  if (leading) filtered[0] = leading + filtered[0];
  if (trailing) filtered[filtered.length - 1] = filtered[filtered.length - 1] + trailing;
  return filtered;
}
