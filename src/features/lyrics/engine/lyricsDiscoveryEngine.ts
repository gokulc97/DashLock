import {lyricsCacheRepository} from '@/database/repositories/LyricsCacheRepository';
import {
  LyricsDocument,
  LyricsProviderCandidate,
  LyricsSearchQuery,
  SyncLevel,
} from '../models/lyrics';
import {CustomProvider} from '../providers/CustomProvider';
import {EmbeddedLyricsProvider} from '../providers/EmbeddedLyricsProvider';
import {GeniusProvider} from '../providers/GeniusProvider';
import {ILyricsProvider} from '../providers/ILyricsProvider';
import {LrclibProvider} from '../providers/LrclibProvider';
import {LyricsOvhProvider} from '../providers/LyricsOvhProvider';
import {parseLrc, parsePlainLyrics} from './lrcParser';
import {scoreLyricsCandidate} from './lyricsMatcher';

const SYNC_PRIORITY: Record<SyncLevel, number> = {
  syllable: 4,
  word: 3,
  line: 2,
  plain: 1,
};

const PROVIDER_TIMEOUT_MS = 6000;

export interface DiscoveryResult {
  document: LyricsDocument | null;
  fromCache: boolean;
  candidatesChecked: number;
  error?: string;
}

export class LyricsDiscoveryEngine {
  readonly embeddedProvider = new EmbeddedLyricsProvider();
  readonly lrclibProvider = new LrclibProvider();
  readonly lyricsOvhProvider = new LyricsOvhProvider();
  readonly geniusProvider = new GeniusProvider();
  readonly customProvider = new CustomProvider();

  private getProviders(): ILyricsProvider[] {
    return [
      this.embeddedProvider,
      this.customProvider,
      this.lrclibProvider,
      this.lyricsOvhProvider,
      this.geniusProvider,
    ]
      .filter(p => p.isConfigured())
      .sort((a, b) => a.priority - b.priority);
  }

  async discover(
    query: LyricsSearchQuery,
    options: {bypassCache?: boolean; signal?: AbortSignal} = {},
  ): Promise<DiscoveryResult> {
    if (!query.title.trim() || !query.artist.trim()) {
      return {document: null, fromCache: false, candidatesChecked: 0};
    }

    if (!options.bypassCache) {
      const cached = lyricsCacheRepository.findBestByTrack(query.artist, query.title);
      if (cached) {
        return {document: cached, fromCache: true, candidatesChecked: 0};
      }
    }

    if (options.signal?.aborted) {
      return {document: null, fromCache: false, candidatesChecked: 0};
    }

    const providers = this.getProviders();
    const acceptedDocs: LyricsDocument[] = [];
    let candidatesChecked = 0;

    // Query all configured providers in parallel with per-provider timeout
    const results = await Promise.allSettled(
      providers.map(provider => this.searchWithTimeout(provider, query, options.signal)),
    );

    if (options.signal?.aborted) {
      return {document: null, fromCache: false, candidatesChecked: 0};
    }

    for (const res of results) {
      if (res.status !== 'fulfilled') continue;
      for (const candidate of res.value) {
        candidatesChecked++;
        const match = scoreLyricsCandidate(query, candidate);
        if (!match.accepted) continue;
        acceptedDocs.push(this.materializeDocument(candidate, match.score, query.durationMs ?? 0));
      }
    }

    if (acceptedDocs.length === 0) {
      return {document: null, fromCache: false, candidatesChecked};
    }

    acceptedDocs.sort((a, b) => {
      const sDiff = SYNC_PRIORITY[b.syncLevel] - SYNC_PRIORITY[a.syncLevel];
      if (sDiff !== 0) return sDiff;
      return b.confidence - a.confidence;
    });

    const best = acceptedDocs[0]!;
    lyricsCacheRepository.save(best);

    return {document: best, fromCache: false, candidatesChecked};
  }

  private async searchWithTimeout(
    provider: ILyricsProvider,
    query: LyricsSearchQuery,
    parentSignal?: AbortSignal,
  ): Promise<LyricsProviderCandidate[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
    const onParentAbort = () => controller.abort();
    parentSignal?.addEventListener('abort', onParentAbort, {once: true});

    try {
      return await provider.search(query, controller.signal);
    } finally {
      clearTimeout(timer);
      parentSignal?.removeEventListener('abort', onParentAbort);
    }
  }

  private materializeDocument(
    candidate: LyricsProviderCandidate,
    confidence: number,
    fallbackDurationMs: number,
  ): LyricsDocument {
    const language = candidate.language ?? 'en';

    if (candidate.syllableLines && candidate.syllableLines.length > 0) {
      return {
        id: candidate.id,
        title: candidate.title,
        artist: candidate.artist,
        album: candidate.album,
        durationMs: candidate.durationMs || fallbackDurationMs,
        provider: candidate.provider,
        syncLevel: 'syllable',
        timingSource: 'original',
        language,
        confidence,
        plainLyrics: candidate.plainLyrics || candidate.syllableLines.map(l => l.text).join('\n'),
        lines: candidate.syllableLines,
        isInstrumental: candidate.isInstrumental,
        retrievedAt: Date.now(),
      };
    }

    if (candidate.syncedLyrics && candidate.syncedLyrics.trim().length > 0) {
      const parsed = parseLrc(candidate.syncedLyrics, candidate.durationMs || fallbackDurationMs, language);
      return {
        id: candidate.id,
        title: candidate.title,
        artist: candidate.artist,
        album: candidate.album,
        durationMs: candidate.durationMs || fallbackDurationMs,
        provider: candidate.provider,
        syncLevel: parsed.syncLevel,
        timingSource: 'original',
        language,
        confidence,
        plainLyrics: candidate.plainLyrics || parsed.plainLyrics,
        rawSyncedLyrics: candidate.syncedLyrics,
        lines: parsed.lines,
        isInstrumental: candidate.isInstrumental,
        retrievedAt: Date.now(),
      };
    }

    const plainText = candidate.plainLyrics ?? '';
    return {
      id: candidate.id,
      title: candidate.title,
      artist: candidate.artist,
      album: candidate.album,
      durationMs: candidate.durationMs || fallbackDurationMs,
      provider: candidate.provider,
      syncLevel: 'plain',
      timingSource: 'original',
      language,
      confidence,
      plainLyrics: plainText,
      lines: parsePlainLyrics(plainText),
      isInstrumental: candidate.isInstrumental,
      retrievedAt: Date.now(),
    };
  }
}

export const lyricsDiscoveryEngine = new LyricsDiscoveryEngine();
