import {LyricsFontFamily} from '@/core/types';

export interface LyricsFontOption {
  id: LyricsFontFamily;
  label: string;
  shortLabel: string;
  nativeFontName?: string;
  englishOnly: boolean;
  description: string;
}

export const LYRICS_FONT_OPTIONS: readonly LyricsFontOption[] = [
  {
    id: 'poppins',
    label: 'Poppins (Default)',
    shortLabel: 'Poppins',
    nativeFontName: 'Poppins-Bold',
    englishOnly: true,
    description: 'Clean bold geometric typeface for English lyrics',
  },
  {
    id: 'raybees',
    label: 'Raybees',
    shortLabel: 'Raybees',
    nativeFontName: 'Raybees-Regular',
    englishOnly: true,
    description: 'Stylized display font for English lyrics only',
  },
  {
    id: 'system',
    label: 'System',
    shortLabel: 'System',
    nativeFontName: undefined,
    englishOnly: false,
    description: 'Android system sans-serif fallback',
  },
  {
    id: 'serif',
    label: 'Serif',
    shortLabel: 'Serif',
    nativeFontName: 'serif',
    englishOnly: false,
    description: 'Editorial serif typography',
  },
  {
    id: 'mono',
    label: 'Mono',
    shortLabel: 'Mono',
    nativeFontName: 'monospace',
    englishOnly: false,
    description: 'Fixed-width monospace typography',
  },
];

const ENGLISH_LANG_CODES = new Set(['en', 'eng']);

// Non-Latin scripts: Greek, Cyrillic, Armenian, Hebrew, Arabic, Indic (Devanagari/Tamil/etc.),
// Thai/Lao/Myanmar, Georgian, Ethiopic, Hangul, CJK Kana/Hanzi, etc.
const NON_LATIN_SCRIPT_REGEX =
  /[\u0370-\u1DFF\u2C00-\uD7FF\uF900-\uFAFF\uFB00-\uFDFF\uFE70-\uFEFF]/;
const ASCII_LETTER_REGEX = /[A-Za-z]/;

export function isEnglishLanguageCode(language?: string | null): boolean {
  const normalized = (language ?? '').trim().toLowerCase();
  if (!normalized || normalized === 'und') return true;
  const base = normalized.split(/[-_]/)[0] ?? '';
  return base === '' || base === 'und' || ENGLISH_LANG_CODES.has(base);
}

/**
 * Determines whether a lyric line or word is English text suitable for
 * Latin-subset custom lyrics fonts (Poppins / Raybees).
 * Any non-Latin script (Tamil, Hindi, CJK, Arabic, Cyrillic, etc.),
 * explicit non-English language tag, or non-alphabetic glyph line (e.g. "♪")
 * cleanly falls back to system font rendering.
 */
export function isEnglishLyricsText(
  text?: string | null,
  language?: string | null,
): boolean {
  if (!text) return false;
  if (!isEnglishLanguageCode(language)) return false;
  if (NON_LATIN_SCRIPT_REGEX.test(text)) return false;
  return ASCII_LETTER_REGEX.test(text);
}

export function isCustomBundledLyricsFont(fontFamily?: string | null): boolean {
  return fontFamily === 'Poppins-Bold' || fontFamily === 'Raybees-Regular';
}

/**
 * Resolves the effective React Native & native Android typeface name for a lyric segment.
 * - Default ('poppins') -> 'Poppins-Bold' for English lyrics
 * - 'raybees' -> 'Raybees-Regular' ONLY for English lyrics; falls back to undefined for other languages
 * - 'serif' -> 'serif', 'mono' -> 'monospace', 'system' -> undefined
 */
export function resolveLyricsFontFamily(
  selectedFont: LyricsFontFamily | undefined,
  text?: string | null,
  language?: string | null,
): string | undefined {
  const effective: LyricsFontFamily = selectedFont ?? 'poppins';

  switch (effective) {
    case 'poppins':
      return isEnglishLyricsText(text, language) ? 'Poppins-Bold' : undefined;
    case 'raybees':
      return isEnglishLyricsText(text, language) ? 'Raybees-Regular' : undefined;
    case 'serif':
      return 'serif';
    case 'mono':
      return 'monospace';
    case 'system':
    default:
      return undefined;
  }
}
