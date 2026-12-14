import {lyricsDiscoveryEngine} from '@/features/lyrics/engine/lyricsDiscoveryEngine';
import {ActiveSyncState, LyricsDocument} from '@/features/lyrics/models/lyrics';
import {computeSyncState} from '@/features/lyrics/synchronization/syncEngine';
import {create} from 'zustand';

export type LyricsSearchStatus =
  | 'idle'
  | 'detecting'
  | 'searching'
  | 'synchronizing'
  | 'ready'
  | 'unavailable';

interface LyricsStore {
  document: LyricsDocument | null;
  isLoading: boolean;
  searchStatus: LyricsSearchStatus;
  candidatesChecked: number;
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
  searchStatus: 'idle',
  candidatesChecked: 0,
  fromCache: false,
  error: null,
  syncState: EMPTY_SYNC,
  lastTrackSignature: null,

  fetchForTrack: async ({title, artist, album, durationMs, bypassCache}) => {
    const sig = `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}`;
    if (!bypassCache && sig === get().lastTrackSignature && get().document) {
      return;
    }

    activeAbortController?.abort();
    activeAbortController = new AbortController();

    const isTrackChange = sig !== get().lastTrackSignature;
    set({
      isLoading: true,
      searchStatus: 'searching',
      error: null,
      lastTrackSignature: sig,
      ...(isTrackChange
        ? {document: null, syncState: EMPTY_SYNC, fromCache: false, candidatesChecked: 0}
        : {}),
    });

    try {
      const result = await lyricsDiscoveryEngine.discover(
        {title, artist, album, durationMs},
        {bypassCache, signal: activeAbortController.signal},
      );
      if (activeAbortController.signal.aborted) return;

      set({
        document: result.document,
        fromCache: result.fromCache,
        candidatesChecked: result.candidatesChecked,
        isLoading: false,
        searchStatus: result.document
          ? result.document.syncLevel === 'plain'
            ? 'ready'
            : 'synchronizing'
          : 'unavailable',
        error: result.document ? null : 'Lyrics unavailable for this track',
        syncState: EMPTY_SYNC,
      });
    } catch (e) {
      if ((e as {name?: string})?.name === 'AbortError') return;
      set({
        isLoading: false,
        searchStatus: 'unavailable',
        error: 'Lyrics unavailable',
      });
    }
  },

  updatePosition: positionMs => {
    const doc = get().document;
    const next = computeSyncState(doc, positionMs);
    set({syncState: next});
  },

  setDocument: doc =>
    set({
      document: doc,
      syncState: EMPTY_SYNC,
      searchStatus: doc ? 'ready' : 'idle',
      error: null,
    }),

  clear: () => {
    activeAbortController?.abort();
    set({
      document: null,
      isLoading: false,
      searchStatus: 'idle',
      candidatesChecked: 0,
      fromCache: false,
      error: null,
      syncState: EMPTY_SYNC,
      lastTrackSignature: null,
    });
  },
}));
