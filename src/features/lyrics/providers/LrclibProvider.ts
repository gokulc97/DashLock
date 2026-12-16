import {extractPrimaryArtist, stripFeaturingAndTags} from '@/core/utils/textNormalize';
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

function buildQuery(params: Record<string, string>): string {
  return Object.entries(params)
    .filter(([, v]) => v.trim().length > 0)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

/**
 * Real LRCLIB API provider (https://lrclib.net).
 * Uses Hermes-safe URL encoding and multi-stage search (/get -> /search -> /search?q=).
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
      'User-Agent': 'DashLock-StandBy/1.0 (https://github.com/gokulc97/DashLock)',
      Accept: 'application/json',
    };

    const cleanTitle = stripFeaturingAndTags(query.title);
    const primaryArtist = extractPrimaryArtist(query.artist);

    // 1. Try exact /api/get when duration is known
    if (query.durationMs && query.durationMs > 0) {
      const qs = buildQuery({
        track_name: cleanTitle || query.title,
        artist_name: primaryArtist || query.artist,
        duration: String(Math.round(query.durationMs / 1000)),
        ...(query.album ? {album_name: query.album} : {}),
      });

      try {
        const res = await fetch(`${this.baseUrl}/get?${qs}`, {headers, signal});
        if (res.ok) {
          const item = (await res.json()) as LrclibTrackResponse;
          if (item && item.trackName) {
            return [this.mapItem(item)];
          }
        }
      } catch {
        // Fall through to /search
      }
    }

    // 2. Structured /api/search with cleaned title + primary artist
    try {
      const qs = buildQuery({
        track_name: cleanTitle || query.title,
        artist_name: primaryArtist || query.artist,
      });
      const res = await fetch(`${this.baseUrl}/search?${qs}`, {headers, signal});
      if (res.ok) {
        const items = (await res.json()) as LrclibTrackResponse[];
        if (Array.isArray(items) && items.length > 0) {
          return items.slice(0, 10).map(item => this.mapItem(item));
        }
      }
    } catch {
      // Fall through to free-text search
    }

    // 3. Free-text /api/search?q= fallback for Apple Music / featuring variations
    try {
      const qs = buildQuery({q: `${primaryArtist} ${cleanTitle}`});
      const res = await fetch(`${this.baseUrl}/search?${qs}`, {headers, signal});
      if (!res.ok) return [];
      const items = (await res.json()) as LrclibTrackResponse[];
      if (!Array.isArray(items)) return [];
      return items.slice(0, 10).map(item => this.mapItem(item));
    } catch {
      return [];
    }
  }

  private mapItem(item: LrclibTrackResponse): LyricsProviderCandidate {
    const hasSynced = Boolean(item.syncedLyrics && item.syncedLyrics.trim().length > 0);
    return {
      id: `lrclib:${item.id}`,
      sourceTrackId: String(item.id),
      sourceUrl: `https://lrclib.net/api/get/${item.id}`,
      originalFormat: hasSynced ? 'LRC' : 'Plain Text',
      title: item.trackName,
      artist: item.artistName,
      album: item.albumName,
      durationMs: Math.round((item.duration ?? 0) * 1000),
      provider: this.id,
      syncLevel: hasSynced ? 'line' : 'plain',
      timingSource: hasSynced ? 'native' : 'none',
      plainLyrics: item.plainLyrics ?? '',
      syncedLyrics: item.syncedLyrics,
      isInstrumental: Boolean(item.instrumental),
    };
  }
}
