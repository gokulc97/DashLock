import {useMusicStore} from '@/app/store/useMusicStore';
import {lyricsCacheRepository} from '@/database/repositories/LyricsCacheRepository';
import {shouldTriggerStandBy} from '@/features/standby/services/standByActivationService';
import {mockBridge} from '@/native/android/DashLockNative';

describe('musicSession, lyricsCache & standByActivation', () => {
  it('updates music store from mock MediaSession and dispatches transport actions', async () => {
    mockBridge.emitMusicSession({
      sessionId: 's1',
      packageName: 'com.spotify.music',
      appName: 'Spotify',
      title: 'Starlight',
      artist: 'Muse',
      album: 'Black Holes and Revelations',
      artworkUri: null,
      durationMs: 240_000,
      positionMs: 15_000,
      isPlaying: true,
      playbackState: 'playing',
      playbackSpeed: 1,
      canPlay: true,
      canPause: true,
      canSkipNext: true,
      canSkipPrevious: true,
      canSeek: true,
      updatedAt: Date.now(),
    });

    const current = await mockBridge.getCurrentMusicSession();
    useMusicStore.getState().setSession(current);
    expect(useMusicStore.getState().session?.displayAppName).toBe('Spotify');

    await mockBridge.dispatchMediaAction('pause');
    const paused = await mockBridge.getCurrentMusicSession();
    expect(paused?.isPlaying).toBe(false);
  });

  it('caches and retrieves lyrics prioritizing higher sync level', () => {
    lyricsCacheRepository.clearAll();
    lyricsCacheRepository.save({
      id: 'p1',
      title: 'Starlight',
      artist: 'Muse',
      durationMs: 240_000,
      provider: 'lrclib',
      syncLevel: 'line',
      language: 'en',
      confidence: 0.9,
      plainLyrics: 'Far away',
      lines: [{index: 0, text: 'Far away', startTimeMs: 1000, endTimeMs: 4000}],
      retrievedAt: Date.now(),
    });

    const hit = lyricsCacheRepository.findBestByTrack('Muse', 'Starlight');
    expect(hit).not.toBeNull();
    expect(hit?.syncLevel).toBe('line');
    expect(lyricsCacheRepository.count()).toBe(1);
  });

  it('evaluates StandBy activation rules accurately', () => {
    expect(
      shouldTriggerStandBy({
        enabled: true,
        mode: 'charging_and_landscape',
        charging: {
          isCharging: true,
          batteryLevel: 80,
          chargingType: 'ac',
          temperatureCelsius: 30,
          isBatterySaverOn: false,
        },
        orientation: {orientation: 'landscape', rotationDegrees: 90, isFlat: false},
      }),
    ).toBe(true);

    expect(
      shouldTriggerStandBy({
        enabled: true,
        mode: 'charging_and_landscape',
        charging: {
          isCharging: false,
          batteryLevel: 80,
          chargingType: 'none',
          temperatureCelsius: 30,
          isBatterySaverOn: false,
        },
        orientation: {orientation: 'landscape', rotationDegrees: 90, isFlat: false},
      }),
    ).toBe(false);
  });
});
