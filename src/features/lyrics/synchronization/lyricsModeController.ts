import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {LyricsDisplayMode} from '@/core/types';
import {lyricsPlaybackSynchronizer} from './lyricsPlaybackSynchronizer';

export const SYNC_MODE_CYCLE: readonly LyricsDisplayMode[] = [
  'line',
  'word',
  'syllable',
  'phoneme',
];

export function cycleNextSyncMode(current: LyricsDisplayMode): LyricsDisplayMode {
  const idx = SYNC_MODE_CYCLE.indexOf(current);
  const nextIdx = idx < 0 ? 1 : (idx + 1) % SYNC_MODE_CYCLE.length;
  return SYNC_MODE_CYCLE[nextIdx]!;
}

/**
 * Shared mode switcher used by both Dashboard LyricsWidget and FullScreenLyricsScreen.
 * Persists user preference, reads the latest underlying playback position, and immediately
 * recomputes highlighting without interrupting or resetting audio playback.
 */
export function switchLyricsDisplayMode(nextMode: LyricsDisplayMode): void {
  useSettingsStore.getState().updateSettings({lyricsDisplayMode: nextMode});

  const session = useMusicStore.getState().session;
  const syncOffsetMs = useSettingsStore.getState().lyricsSyncOffsetMs;
  const livePositionMs = session
    ? lyricsPlaybackSynchronizer.computeCurrentPositionMs({
        positionMs: session.positionMs,
        isPlaying: session.isPlaying,
        playbackSpeed: session.playbackSpeed,
        updatedAt: session.updatedAt,
        syncOffsetMs,
      })
    : undefined;

  lyricsPlaybackSynchronizer.reset();
  useLyricsStore.getState().recomputeForMode(nextMode, livePositionMs);
}
