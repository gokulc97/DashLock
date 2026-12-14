export type SyncLevel = 'syllable' | 'word' | 'line' | 'plain';

export interface LyricSyllable {
  text: string;
  startTimeMs: number;
  endTimeMs: number;
  confidence: number;
}

export interface LyricWord {
  text: string;
  startTimeMs: number;
  endTimeMs: number;
  syllables?: LyricSyllable[];
}

export interface LyricLine {
  index: number;
  text: string;
  startTimeMs: number;
  endTimeMs: number;
  isInstrumental?: boolean;
  words?: LyricWord[];
  translation?: string;
  romanized?: string;
}

export interface LyricsDocument {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  provider: string;
  syncLevel: SyncLevel;
  timingSource?: 'original' | 'aligned' | 'estimated';
  language: string;
  confidence: number;
  plainLyrics: string;
  rawSyncedLyrics?: string;
  lines: LyricLine[];
  isInstrumental?: boolean;
  retrievedAt: number;
}

export interface LyricsSearchQuery {
  title: string;
  artist: string;
  album?: string;
  durationMs?: number;
}

export interface LyricsProviderCandidate {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  provider: string;
  syncLevel: SyncLevel;
  language?: string;
  plainLyrics?: string;
  syncedLyrics?: string;
  syllableLines?: LyricLine[];
  isInstrumental?: boolean;
}

export interface ActiveSyncState {
  lineIndex: number;
  wordIndex: number;
  syllableIndex: number;
  lineProgress: number; // 0..1
  wordProgress: number; // 0..1
  syllableProgress: number; // 0..1
}
