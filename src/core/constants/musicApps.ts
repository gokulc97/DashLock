export interface MusicAppInfo {
  packageName: string;
  displayName: string;
  brandColor: string;
}

export const KNOWN_MUSIC_APPS: Record<string, MusicAppInfo> = {
  'com.spotify.music': {
    packageName: 'com.spotify.music',
    displayName: 'Spotify',
    brandColor: '#1DB954',
  },
  'com.apple.android.music': {
    packageName: 'com.apple.android.music',
    displayName: 'Apple Music',
    brandColor: '#FA243C',
  },
  'com.google.android.apps.youtube.music': {
    packageName: 'com.google.android.apps.youtube.music',
    displayName: 'YouTube Music',
    brandColor: '#FF0000',
  },
  'com.amazon.mp3': {
    packageName: 'com.amazon.mp3',
    displayName: 'Amazon Music',
    brandColor: '#00A8E1',
  },
  'com.aspiro.tidal': {
    packageName: 'com.aspiro.tidal',
    displayName: 'TIDAL',
    brandColor: '#00FFFF',
  },
  'deezer.android.app': {
    packageName: 'deezer.android.app',
    displayName: 'Deezer',
    brandColor: '#A238FF',
  },
  'com.soundcloud.android': {
    packageName: 'com.soundcloud.android',
    displayName: 'SoundCloud',
    brandColor: '#FF5500',
  },
};

export function identifyMusicApp(packageName: string, fallbackAppName?: string): MusicAppInfo {
  const known = KNOWN_MUSIC_APPS[packageName];
  if (known) return known;
  return {
    packageName,
    displayName: fallbackAppName || packageName,
    brandColor: '#6C8EEF',
  };
}
