import {useLyricsStore} from '@/app/store/useLyricsStore';
import {useMusicStore} from '@/app/store/useMusicStore';
import {useSettingsStore} from '@/app/store/useSettingsStore';
import {lyricsDiscoveryEngine} from '@/features/lyrics/engine/lyricsDiscoveryEngine';
import {DashLockNative} from '@/native/android/DashLockNative';

export function syncProviderCredentialsFromSettings(): void {
  const s = useSettingsStore.getState();
  lyricsDiscoveryEngine.geniusProvider.setApiToken(s.geniusApiToken || null);
  lyricsDiscoveryEngine.customProvider.configure(
    s.customLyricsEndpoint || null,
    s.customLyricsApiKey || null,
  );
}

export async function initializeMusicSessionBridge(): Promise<() => void> {
  syncProviderCredentialsFromSettings();

  const initial = await DashLockNative.getCurrentMusicSession();
  if (initial) {
    useMusicStore.getState().setSession(initial);
    if (initial.title && initial.artist) {
      useLyricsStore.getState().fetchForTrack({
        title: initial.title,
        artist: initial.artist,
        album: initial.album,
        durationMs: initial.durationMs,
      });
    }
  }

  const unsub = DashLockNative.onMusicSessionChanged(session => {
    const prev = useMusicStore.getState().session;
    useMusicStore.getState().setSession(session);

    if (!session || (!session.title && !session.artist)) {
      return;
    }

    const trackChanged =
      !prev ||
      prev.title !== session.title ||
      prev.artist !== session.artist;

    if (trackChanged) {
      useLyricsStore.getState().fetchForTrack({
        title: session.title,
        artist: session.artist,
        album: session.album,
        durationMs: session.durationMs,
      });
    }
  });

  return unsub;
}
