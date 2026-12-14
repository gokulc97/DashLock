import {LyricLine, LyricsDocument} from '../models/lyrics';

export interface ForcedAlignmentRequest {
  audioUri: string; // Must be user-provided or legitimately owned local audio
  plainLyrics: string;
  language: string;
  backendUrl: string;
  apiKey?: string;
}

/**
 * Optional backend pipeline for forced-alignment (e.g., WhisperX + phoneme/syllable aligner).
 * Never extracts protected audio from streaming apps; only operates on user-supplied audio.
 */
export async function requestForcedAlignment(
  req: ForcedAlignmentRequest,
  signal?: AbortSignal,
): Promise<{lines: LyricLine[]; syncLevel: 'syllable' | 'word'} | null> {
  if (!req.backendUrl || !req.audioUri || !req.plainLyrics) return null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (req.apiKey) headers.Authorization = `Bearer ${req.apiKey}`;

  const res = await fetch(`${req.backendUrl.replace(/\/+$/, '')}/align`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      audioUri: req.audioUri,
      lyrics: req.plainLyrics,
      language: req.language,
    }),
    signal,
  });

  if (!res.ok) return null;
  const payload = (await res.json()) as {
    syncLevel?: 'syllable' | 'word';
    lines?: LyricLine[];
  };
  if (!payload.lines || payload.lines.length === 0) return null;

  return {
    syncLevel: payload.syncLevel ?? 'word',
    lines: payload.lines,
  };
}

export function hasRealSyllableTiming(doc: LyricsDocument | null): boolean {
  if (!doc || doc.syncLevel !== 'syllable') return false;
  return doc.lines.some(line => line.words?.some(w => (w.syllables?.length ?? 0) > 0));
}
