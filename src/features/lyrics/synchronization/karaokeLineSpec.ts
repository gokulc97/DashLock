import {LyricLine} from '../models/lyrics';

export interface SyllableRangeSpec {
  id: string;
  text: string;
  startChar: number;
  endChar: number;
  startMs: number;
  endMs: number;
  isEstimated: boolean;
}

export interface KaraokeLineSpec {
  fullText: string;
  ranges: SyllableRangeSpec[];
}

export interface SyllableHighlightFrame {
  state: 'active' | 'completed' | 'upcoming';
  /** Progress 0..1 across the active syllable (or 1 when completed, 0 when upcoming). */
  progress: number;
  /** Soft fade 1 -> 0 over 380ms after a syllable completes so transitions never snap abruptly. */
  completedWarmth: number;
}

const COMPLETED_FADE_MS = 380;

/**
 * Reconstructs natural unbroken line text (zero hyphens, punctuation & spaces intact)
 * and maps every syllable to its exact character offset slice inside `fullText`.
 */
export function buildKaraokeLineSpec(line: LyricLine): KaraokeLineSpec {
  if (!line.words || line.words.length === 0) {
    return {
      fullText: line.text,
      ranges: [],
    };
  }

  let fullText = '';
  const ranges: SyllableRangeSpec[] = [];
  const lineKey = line.id ?? `l_${line.index}`;

  line.words.forEach((word, wIdx) => {
    if (wIdx > 0) {
      fullText += ' ';
    }

    if (word.syllables && word.syllables.length > 0) {
      word.syllables.forEach((syl, sIdx) => {
        const startChar = fullText.length;
        fullText += syl.text;
        const endChar = fullText.length;
        ranges.push({
          id: syl.id ?? `${lineKey}_s_${wIdx}_${sIdx}`,
          text: syl.text,
          startChar,
          endChar,
          startMs: syl.startTimeMs,
          endMs: syl.endTimeMs,
          isEstimated:
            syl.source === 'estimated' || syl.timingOrigin === 'estimated',
        });
      });
    } else {
      const startChar = fullText.length;
      fullText += word.text;
      const endChar = fullText.length;
      ranges.push({
        id: word.id ?? `${lineKey}_w_${wIdx}`,
        text: word.text,
        startChar,
        endChar,
        startMs: word.startTimeMs,
        endMs: word.endTimeMs,
        isEstimated: word.timingOrigin === 'estimated',
      });
    }
  });

  return {fullText, ranges};
}

export function computeSyllableHighlightFrame(
  range: Pick<SyllableRangeSpec, 'startMs' | 'endMs'>,
  positionMs: number,
): SyllableHighlightFrame {
  if (positionMs < range.startMs) {
    return {state: 'upcoming', progress: 0, completedWarmth: 0};
  }

  if (positionMs >= range.endMs) {
    const elapsed = positionMs - range.endMs;
    const rawWarmth = Math.max(0, 1 - elapsed / COMPLETED_FADE_MS);
    const completedWarmth = rawWarmth * rawWarmth * (3 - 2 * rawWarmth);
    return {state: 'completed', progress: 1, completedWarmth};
  }

  const dur = Math.max(1, range.endMs - range.startMs);
  const progress = Math.max(0, Math.min(1, (positionMs - range.startMs) / dur));
  return {state: 'active', progress, completedWarmth: 1};
}
