import {LyricsDisplayMode} from '@/core/types';
import {
  ActiveSyncState,
  LyricLine,
  LyricsDocument,
  LyricWord,
} from '../models/lyrics';

export type ChatBubbleKind = 'rich_card' | 'incoming' | 'outgoing';

export interface ChatSessionSeparator {
  kind: 'time' | 'new_chat';
  offsetMs: number;
  subLabel?: string;
}

export interface ChatBubbleDescriptor {
  lineIndex: number;
  line: LyricLine;
  kind: ChatBubbleKind;
  side: 'left' | 'right';
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  gapFromPrevMs: number;
  timestampLabel: string;
  mapVariant: number;
  sessionSeparator?: ChatSessionSeparator;
}

/**
 * Lightweight deterministic FNV-1a string hash so random-looking left/right placement
 * and Rich Map Card selection stay consistent across re-renders and seeking.
 */
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Formats millisecond playback time into compact M:SS timestamps for
 * message headers, rich cards, and iMessage delivery receipts.
 */
export function formatPlaybackMmSs(ms: number): string {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Formats a clean iMessage-style day/time banner ("Today 9:28 AM").
 */
export function formatChatDayTimeStamp(epochMs: number = Date.now()): string {
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) {
    return 'Today';
  }
  const rawHours = d.getHours();
  const suffix = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const mins = d.getMinutes().toString().padStart(2, '0');
  return `Today ${hours12}:${mins} ${suffix}`;
}

/**
 * Resolves a human-friendly source app label from Android package name or provider ID.
 */
export function formatMusicSourceLabel(
  packageName?: string | null,
  provider?: string | null,
): string {
  const pkg = (packageName ?? '').toLowerCase();
  if (pkg.includes('apple.android.music')) return 'Apple Music';
  if (pkg.includes('spotify')) return 'Spotify';
  if (pkg.includes('youtube.music')) return 'YouTube Music';
  if (pkg.includes('amazon.mp3')) return 'Amazon Music';
  if (pkg.includes('soundcloud')) return 'SoundCloud';
  if (pkg.includes('tidal')) return 'TIDAL';
  if (provider) {
    const cleaned = provider.trim();
    if (cleaned.toLowerCase() === 'lrclib') return 'LRCLIB';
    if (cleaned.toLowerCase() === 'musixmatch') return 'Musixmatch';
    if (cleaned.toLowerCase() === 'apple_music') return 'Apple Music';
    if (cleaned.length > 0) return cleaned;
  }
  return 'DashLock Live';
}

/**
 * Groups lyric lines into pseudo-random alternating left/right iMessage turns and
 * alternating left/right Rich Map Cards distributed throughout the entire song.
 */
export function buildChatConversation(doc: LyricsDocument): ChatBubbleDescriptor[] {
  const lines = doc.lines ?? [];
  if (lines.length === 0) return [];

  const seedBase = `${doc.id || doc.title || 'track'}:${doc.artist || ''}`;
  const result: ChatBubbleDescriptor[] = [];

  let currentSide: 'left' | 'right' = 'left';
  let currentRunCount = 0;
  let bubblesSinceRichCard = 0;
  let bubblesSinceSeparator = 0;
  let nextCardInterval = 3 + (hashSeed(`${seedBase}:init`) % 3); // 3..5 lines
  let nextSeparatorInterval = 6 + (hashSeed(`${seedBase}:sep`) % 4); // 6..9 lines
  let lastRichCardSide: 'left' | 'right' = 'right';
  let cardCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const prev = i > 0 ? lines[i - 1] : undefined;
    const gapFromPrevMs = prev ? Math.max(0, line.startTimeMs - prev.endTimeMs) : 0;
    const lineHash = hashSeed(`${seedBase}:${i}:${line.text}`);

    // Insert clean iMessage "Today HH:MM" / "New Chat" dividers on interludes or pseudo-randomly between verses
    let sessionSeparator: ChatSessionSeparator | undefined;
    if (i > 0) {
      if (gapFromPrevMs >= 1300 && bubblesSinceSeparator >= 3) {
        sessionSeparator = {
          kind: 'new_chat',
          offsetMs: line.startTimeMs,
          subLabel: 'New Chat',
        };
      } else if (bubblesSinceSeparator >= nextSeparatorInterval) {
        sessionSeparator = {
          kind: (lineHash & 4) === 0 ? 'new_chat' : 'time',
          offsetMs: line.startTimeMs,
          subLabel: (lineHash & 4) === 0 ? 'New Chat' : undefined,
        };
      }
    }

    if (sessionSeparator) {
      bubblesSinceSeparator = 0;
      nextSeparatorInterval = 6 + ((lineHash >>> 7) % 4); // 6..9 lines until next divider
    } else {
      bubblesSinceSeparator += 1;
    }

    // Distribute Rich Map Cards both on opening, natural musical breaks, and organically every 3–5 bubbles
    const shouldPromoteToRichCard =
      i === 0 ||
      (gapFromPrevMs >= 950 && bubblesSinceRichCard >= 2) ||
      bubblesSinceRichCard >= nextCardInterval;

    if (shouldPromoteToRichCard) {
      let cardSide: 'left' | 'right';
      if (i === 0) {
        cardSide = (lineHash & 1) === 0 ? 'left' : 'right';
      } else {
        // Vary left/right organically while avoiding trapping all map cards on one side
        const randomSide: 'left' | 'right' = (lineHash & 1) === 0 ? 'left' : 'right';
        cardSide =
          randomSide === lastRichCardSide && (cardCount % 2 === 1 || (lineHash & 2) === 0)
            ? lastRichCardSide === 'left'
              ? 'right'
              : 'left'
            : randomSide;
      }

      result.push({
        lineIndex: i,
        line,
        kind: 'rich_card',
        side: cardSide,
        isFirstInGroup: true,
        isLastInGroup: true,
        gapFromPrevMs,
        timestampLabel: formatPlaybackMmSs(line.startTimeMs),
        mapVariant: (cardCount + (lineHash % 3)) % 3,
        sessionSeparator,
      });

      lastRichCardSide = cardSide;
      cardCount += 1;
      currentSide = cardSide === 'left' ? 'right' : 'left';
      currentRunCount = 0;
      bubblesSinceRichCard = 0;
      nextCardInterval = 3 + ((lineHash >>> 3) % 3); // next map card after 3..5 bubbles
      continue;
    }

    const trimmed = line.text.trim();
    const prevTrimmed = prev?.text.trim() ?? '';
    const isParentheticalTurn =
      trimmed.startsWith('(') && !prevTrimmed.startsWith('(');
    const maxRunOnSide = 1 + ((lineHash >>> 5) % 2); // 1 or 2 bubbles per turn

    if (bubblesSinceRichCard === 0 || sessionSeparator) {
      // First normal bubble after a map card or chat separator starts cleanly on varied side
      currentSide = (lineHash & 1) === 0 ? 'left' : 'right';
      currentRunCount = 1;
    } else if (
      isParentheticalTurn ||
      gapFromPrevMs >= 420 ||
      currentRunCount >= maxRunOnSide
    ) {
      currentSide = currentSide === 'left' ? 'right' : 'left';
      currentRunCount = 1;
    } else {
      currentRunCount += 1;
    }

    bubblesSinceRichCard += 1;
    result.push({
      lineIndex: i,
      line,
      kind: currentSide === 'left' ? 'incoming' : 'outgoing',
      side: currentSide,
      isFirstInGroup: true,
      isLastInGroup: true,
      gapFromPrevMs,
      timestampLabel: formatPlaybackMmSs(line.startTimeMs),
      mapVariant: 0,
      sessionSeparator,
    });
  }

  // Compute consecutive group boundaries so only the trailing bubble before a switch/separator draws a curved iOS tail
  for (let i = 0; i < result.length; i += 1) {
    const curr = result[i]!;
    if (curr.kind === 'rich_card') continue;
    const prev = i > 0 ? result[i - 1] : undefined;
    const next = i < result.length - 1 ? result[i + 1] : undefined;

    curr.isFirstInGroup =
      !prev ||
      prev.kind === 'rich_card' ||
      prev.side !== curr.side ||
      Boolean(curr.sessionSeparator);
    curr.isLastInGroup =
      !next ||
      next.kind === 'rich_card' ||
      next.side !== curr.side ||
      Boolean(next.sessionSeparator);
  }

  return result;
}

/**
 * Splits a line safely into displayable words, falling back cleanly if timing words
 * are not populated on the line model.
 */
export function resolveBubbleWords(line: LyricLine): LyricWord[] {
  if (line.words && line.words.length > 0) {
    return line.words;
  }
  const tokens = line.text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const lineDur = Math.max(200, line.endTimeMs - line.startTimeMs);
  const perWord = lineDur / tokens.length;
  return tokens.map((text, idx) => ({
    id: `${line.id ?? line.index}-fw-${idx}`,
    text,
    startTimeMs: Math.round(line.startTimeMs + idx * perWord),
    endTimeMs: Math.round(line.startTimeMs + (idx + 1) * perWord),
  }));
}

/**
 * Determines how many words inside a bubble are currently revealed at `posMs`.
 * Completed lines reveal all words; active lines reveal progressively at word start times.
 */
export function getRevealedWordCount(
  words: LyricWord[],
  posMs: number,
  displayMode: LyricsDisplayMode,
  isPast: boolean,
  isPlain: boolean,
): number {
  if (words.length === 0) return 0;
  if (isPast || isPlain || displayMode === 'line') {
    return words.length;
  }

  let revealed = 0;
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i]!;
    if (posMs >= w.startTimeMs) {
      revealed = i + 1;
    } else {
      break;
    }
  }
  // Never leave an active bubble empty at its line entry timestamp
  return Math.max(1, revealed);
}

/**
 * Determines how many syllables inside an active word are currently revealed at `posMs`
 * when in `syllable` mode so syllables enter smoothly one by one like live typing.
 */
export function getRevealedSyllableCount(
  word: LyricWord,
  posMs: number,
  displayMode: LyricsDisplayMode,
  isPast: boolean,
  isPlain: boolean,
): number {
  const syls = word.syllables ?? [];
  if (syls.length <= 1) return syls.length;
  if (
    isPast ||
    isPlain ||
    displayMode !== 'syllable' ||
    posMs >= word.endTimeMs
  ) {
    return syls.length;
  }

  let revealed = 0;
  for (let i = 0; i < syls.length; i += 1) {
    if (posMs >= syls[i]!.startTimeMs) {
      revealed = i + 1;
    } else {
      break;
    }
  }
  return Math.max(1, revealed);
}

/**
 * Finds the next exact timeline event (line, word, syllable, phoneme, or typing gap onset)
 * so ChatLyricsView updates cleanly on exact musical boundaries without wasteful polling.
 */
export function findNextChatBoundaryMs(
  doc: LyricsDocument,
  posMs: number,
  syncState: ActiveSyncState,
  displayMode: LyricsDisplayMode,
): number | null {
  let candidate: number | null = null;
  const pick = (ms: number | undefined) => {
    if (ms === undefined || ms <= posMs) return;
    if (candidate === null || ms < candidate) {
      candidate = ms;
    }
  };

  if (syncState.lineIndex >= 0 && syncState.lineIndex < doc.lines.length) {
    const activeLine = doc.lines[syncState.lineIndex]!;
    pick(activeLine.endTimeMs);

    if (displayMode !== 'line') {
      const words = resolveBubbleWords(activeLine);
      for (const word of words) {
        pick(word.startTimeMs);
        pick(word.endTimeMs);

        if (displayMode === 'syllable' && word.syllables) {
          for (const syl of word.syllables) {
            pick(syl.startTimeMs);
            pick(syl.endTimeMs);
          }
        }
        if (displayMode === 'phoneme' && word.syllables) {
          for (const syl of word.syllables) {
            if (syl.phonemes) {
              for (const ph of syl.phonemes) {
                pick(ph.startTimeMs);
                pick(ph.endTimeMs);
              }
            }
          }
        }
      }
    }

    const nextLine = doc.lines[syncState.lineIndex + 1];
    if (nextLine) {
      pick(nextLine.startTimeMs);
      if (
        posMs >= activeLine.endTimeMs &&
        nextLine.startTimeMs - activeLine.endTimeMs > 300
      ) {
        pick(activeLine.endTimeMs + 40);
      }
    }
  } else {
    const firstUpcoming = doc.lines.find(l => l.startTimeMs > posMs);
    if (firstUpcoming) {
      pick(firstUpcoming.startTimeMs);
    }
  }

  return candidate;
}
