import {lyricsDiscoveryEngine} from '@/features/lyrics/engine/lyricsDiscoveryEngine';
import {ActiveSyncState, LyricsDocument} from '@/features/lyrics/models/lyrics';
import {computeSyncState} from '@/features/lyrics/synchronization/syncEngine';
import {create} from 'zustand';

interface LyricsStore {
  document: LyricsDocument | null;
  isLoading: boolean;
  fromCache: boolean;
  error: string | null;
  syncState: ActiveSyncState;
  lastTrackSignature: string | null;
  fetchForTrack: (params: {
    title: string;
    artist: string;
    album?: string;
    durationMs?: number;
    bypassCache?: boolean;
  }) => Promise<void>;
  updatePosition: (positionMs: number) => void;
  setDocument: (doc: LyricsDocument | null) => void;
  clear: () => void;
}

const EMPTY_SYNC: ActiveSyncState = {
  lineIndex: -1,
  wordIndex: -1,
  syllableIndex: -1,
  lineProgress: 0,
  wordProgress: 0,
  syllableProgress: 0,
};

let activeAbortController: AbortController | null = null;

export const useLyricsStore = create<LyricsStore>((set, get) => ({
  document: null,
  isLoading: false,
  fromCache: false,
  error: null,
  syncState: EMPTY_SYNC,
  lastTrackSignature: null,

  fetchForTrack: async ({title, artist, album, durationMs, bypassCache}) => {
    const sig = `${artist}::${title}::${durationMs ?? 0}`;
    if (!bypassCache && sig === get().lastTrackSignature && get().document) {
      return;
    }

    activeAbortController?.abort();
    activeAbortController = new AbortController();

    // Clear stale lyrics from the previous track immediately when track changes
    const isTrackChange = sig !== get().lastTrackSignature;
    set({
      isLoading: true,
      error: null,
      lastTrackSignature: sig,
      ...(isTrackChange ? {document: null, syncState: EMPTY_SYNC, fromCache: false} : {}),
    });
    try {
      const result = await lyricsDiscoveryEngine.discover(
        {title, artist, album, durationMs},
        {bypassCache, signal: activeAbortController.signal},
      );
      set({
        document: result.document,
        fromCache: result.fromCache,
        isLoading: false,
        error: result.document ? null : 'No matching lyrics found',
        syncState: EMPTY_SYNC,
      });
    } catch (e) {
      if ((e as {name?: string})?.name === 'AbortError') return;
      set({
        isLoading: false,
        error: 'Failed to retrieve lyrics',
      });
    }
  },

  updatePosition: positionMs => {
    const doc = get().document;
    const next = computeSyncState(doc, positionMs);
    set({syncState: next});
  },

  setDocument: doc => set({document: doc, syncState: EMPTY_SYNC, error: null}),

  clear: () => {
    activeAbortController?.abort();
    set({
      document: null,
      isLoading: false,
      fromCache: false,
      error: null,
      syncState: EMPTY_SYNC,
      lastTrackSignature: null,
    });
  },
}));
