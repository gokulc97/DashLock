import {stripFeaturingAndTags} from '@/core/utils/textNormalize';
import {LyricsProviderCandidate, LyricsSearchQuery} from '../models/lyrics';
import {ILyricsProvider} from './ILyricsProvider';

interface LrclibTrackResponse {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string;
  syncedLyrics?: string;
}

/**
 * Real LRCLIB API provider (https://lrclib.net).
 * Returns line-synced LRC or plain lyrics without requiring an API key.
 */
export class LrclibProvider implements ILyricsProvider {
  readonly id = 'lrclib';
  readonly name = 'LRCLIB';
  readonly priority = 20;
  readonly requiresCredentials = false;

  private readonly baseUrl = 'https://lrclib.net/api';

  isConfigured(): boolean {
    return true;
  }

  async search(query: LyricsSearchQuery, signal?: AbortSignal): Promise<LyricsProviderCandidate[]> {
    const headers = {
      'User-Agent': 'DashLock-StandBy/1.0 (https://github.com/dashlock)',
      Accept: 'application/json',
    };

    // 1. Try exact /api/get when duration is known
    if (query.durationMs && query.durationMs > 0) {
      const exactParams = new URLSearchParams({
        track_name: query.title,
        artist_name: query.artist,
        duration: String(Math.round(query.durationMs / 1000)),
      });
      if (query.album) exactParams.set('album_name', query.album);

      try {
        const res = await fetch(`${this.baseUrl}/get?${exactParams.toString()}`, {
          headers,
          signal,
        });
        if (res.ok) {
          const item = (await res.json()) as LrclibTrackResponse;
          return [this.mapItem(item)];
        }
      } catch {
        // Fall through to /search
      }
    }

    // 2. Fallback to /api/search with normalized title
    const cleanTitle = stripFeaturingAndTags(query.title);
    const searchParams = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: query.artist,
    });

    const res = await fetch(`${this.baseUrl}/search?${searchParams.toString()}`, {
      headers,
      signal,
    });
    if (!res.ok) return [];

    const items = (await res.json()) as LrclibTrackResponse[];
    if (!Array.isArray(items)) return [];

    return items.slice(0, 8).map(item => this.mapItem(item));
  }

  private mapItem(item: LrclibTrackResponse): LyricsProviderCandidate {
    const hasSynced = Boolean(item.syncedLyrics && item.syncedLyrics.trim().length > 0);
    return {
      id: `lrclib:${item.id}`,
      title: item.trackName,
      artist: item.artistName,
      album: item.albumName,
      durationMs: Math.round((item.duration ?? 0) * 1000),
      provider: this.id,
      syncLevel: hasSynced ? 'line' : 'plain',
      plainLyrics: item.plainLyrics ?? '',
      syncedLyrics: item.syncedLyrics,
      isInstrumental: Boolean(item.instrumental),
    };
  }
}
