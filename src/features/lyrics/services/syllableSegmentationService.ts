import {syllabifyWord} from '@/core/utils/syllabifier';
import {CanonicalSyllable, CanonicalWord, createStableId} from '../canonical/canonicalSchema';

/**
 * Stage 4: Language-aware syllable segmentation + proportional weight estimation
 * within the parent word's [startMs, endMs] window.
 * Never claims character-weighted boundaries are acoustically verified.
 */
export function generateEstimatedSyllableTimings(
  word: CanonicalWord,
  language: string,
): CanonicalSyllable[] {
  const parts = syllabifyWord(word.text, language);
  const effectiveParts = parts.length > 0 ? parts : [word.text];

  const wordStart = Math.max(0, Math.round(word.startMs));
  const wordEnd = Math.max(wordStart + effectiveParts.length * 20, Math.round(word.endMs));
  const totalDur = wordEnd - wordStart;

  const weights = effectiveParts.map(p => Math.max(1, p.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const minDur = Math.min(40, Math.floor(totalDur / effectiveParts.length));

  const syllables: CanonicalSyllable[] = [];
  let cursor = wordStart;

  for (let i = 0; i < effectiveParts.length; i++) {
    const isLast = i === effectiveParts.length - 1;
    const estDur = Math.round((totalDur * weights[i]!) / totalWeight);
    const remaining = effectiveParts.length - 1 - i;
    const maxEnd = wordEnd - remaining * minDur;
    const endMs = isLast
      ? wordEnd
      : Math.min(maxEnd, Math.max(cursor + minDur, cursor + estDur));

    syllables.push({
      id: createStableId('syl'),
      sequence: i + 1,
      text: effectiveParts[i]!,
      startMs: cursor,
      endMs,
      stress: i === 0 ? 'primary' : 'unstressed',
      timingOrigin: 'estimated',
      confidence: null,
      phonemes: [],
    });
    cursor = endMs;
  }

  return syllables;
}

export function resequenceSyllables(syllables: CanonicalSyllable[]): CanonicalSyllable[] {
  return syllables.map((s, idx) => ({...s, sequence: idx + 1}));
}

export function mergeTwoSyllables(
  syllables: CanonicalSyllable[],
  firstIndex: number,
): CanonicalSyllable[] {
  if (firstIndex < 0 || firstIndex >= syllables.length - 1) return syllables;
  const a = syllables[firstIndex]!;
  const b = syllables[firstIndex + 1]!;
  const merged: CanonicalSyllable = {
    ...a,
    text: `${a.text}${b.text}`,
    startMs: Math.min(a.startMs, b.startMs),
    endMs: Math.max(a.endMs, b.endMs),
    timingOrigin: 'manually_verified',
  };
  const next = [...syllables.slice(0, firstIndex), merged, ...syllables.slice(firstIndex + 2)];
  return resequenceSyllables(next);
}

export function splitSyllableAtMidpoint(
  syllables: CanonicalSyllable[],
  index: number,
): CanonicalSyllable[] {
  const target = syllables[index];
  if (!target || target.text.length < 2 || target.endMs - target.startMs < 2) return syllables;
  const charMid = Math.max(1, Math.floor(target.text.length / 2));
  const timeMid = Math.round((target.startMs + target.endMs) / 2);

  const left: CanonicalSyllable = {
    id: createStableId('syl'),
    sequence: index + 1,
    text: target.text.slice(0, charMid),
    startMs: target.startMs,
    endMs: timeMid,
    stress: target.stress,
    timingOrigin: 'manually_verified',
    confidence: null,
    phonemes: [],
  };
  const right: CanonicalSyllable = {
    id: createStableId('syl'),
    sequence: index + 2,
    text: target.text.slice(charMid),
    startMs: timeMid,
    endMs: target.endMs,
    stress: 'unstressed',
    timingOrigin: 'manually_verified',
    confidence: null,
    phonemes: [],
  };

  const next = [...syllables.slice(0, index), left, right, ...syllables.slice(index + 1)];
  return resequenceSyllables(next);
}
