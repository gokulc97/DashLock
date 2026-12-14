import {identifyMusicApp} from '@/core/constants/musicApps';
import {DashLockNative} from '@/native/android/DashLockNative';
import {MediaTransportAction, NativeMusicSession} from '@/native/android/types';
import {create} from 'zustand';

export interface MusicSession extends NativeMusicSession {
  brandColor: string;
  displayAppName: string;
}

interface MusicStore {
  session: MusicSession | null;
  interpolatedPositionMs: number;
  setSession: (raw: NativeMusicSession | null) => void;
  tickPosition: () => void;
  sendAction: (action: MediaTransportAction, seekPositionMs?: number) => Promise<boolean>;
}

export const useMusicStore = create<MusicStore>((set, get) => ({
  session: null,
  interpolatedPositionMs: 0,

  setSession: raw => {
    if (!raw || (!raw.title && !raw.artist)) {
      set({session: null, interpolatedPositionMs: 0});
      return;
    }
    const appInfo = identifyMusicApp(raw.packageName, raw.appName);
    set({
      session: {
        ...raw,
        brandColor: appInfo.brandColor,
        displayAppName: appInfo.displayName,
      },
      interpolatedPositionMs: raw.positionMs,
    });
  },

  tickPosition: () => {
    const s = get().session;
    if (!s || !s.isPlaying) return;
    const elapsed = Math.max(0, Date.now() - s.updatedAt);
    const nextPos = s.positionMs + elapsed * (s.playbackSpeed || 1);
    const clamped = s.durationMs > 0 ? Math.min(s.durationMs, nextPos) : nextPos;
    set({interpolatedPositionMs: clamped});
  },

  sendAction: async (action, seekPositionMs = 0) => {
    return DashLockNative.dispatchMediaAction(action, seekPositionMs);
  },
}));
